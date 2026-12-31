import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import Stripe from 'npm:stripe@14.21.0';

// Only other backend functions may call this one. The key is derived from a
// secret both sides already hold, so there is nothing extra to configure.
async function internalKey() {
  const bytes = new TextEncoder().encode(`jmd-internal:${Deno.env.get('STRIPE_SECRET_KEY')}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Attaches a guest purchase to the signed-in account and provisions the plan.
//
// Two ways to match a purchase:
//   1. session_id: the Stripe Checkout Session id from the success URL or the
//      receipt email. Works even when the login email differs from the email
//      used to pay, and even when the webhook is late.
//   2. email: any unclaimed purchase paid with this account's email.
//
// PendingPurchase.status goes pending -> claiming -> claimed. Stickers carry
// the session id, so a claim that dies halfway can resume without duplicates.

const PLANS = {
  individual:         { stickers: 1,  plan: 'personal', amount: 49 },
  family:             { stickers: 3,  plan: 'personal', amount: 99 },
  starter_fleet:      { stickers: 10, plan: 'fleet',    amount: 999 },
  professional_fleet: { stickers: 25, plan: 'fleet',    amount: 1999 },
};

const STALE_CLAIM_MS = 60 * 1000;

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));

function generateCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

async function uniqueCode(db) {
  for (;;) {
    const code = generateCode();
    const existing = await db.Sticker.filter({ unique_code: code });
    if (existing.length === 0) return code;
  }
}

const toDate = (unixSeconds) => new Date(unixSeconds * 1000).toISOString();

function shippingFromSession(session) {
  const details = session?.shipping_details || session?.collected_information?.shipping_details;
  if (!details?.address?.line1) return null;
  return {
    name: details.name || '',
    address1: details.address.line1,
    address2: details.address.line2 || '',
    city: details.address.city || '',
    state_code: details.address.state || '',
    zip: details.address.postal_code || '',
    country_code: details.address.country || 'US',
  };
}

async function findPurchases(db, user, sessionId) {
  if (sessionId) {
    const bySession = await db.PendingPurchase.filter({ stripe_session_id: sessionId });
    if (bySession.length > 0) return [bySession[0]];

    // Webhook has not landed yet. Stripe is the source of truth, so ask it.
    let session = null;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (err) {
      console.error('Session lookup failed:', err.message);
    }
    const meta = session?.metadata || {};
    if (session?.status === 'complete' && meta.type === 'guest_subscription' && PLANS[meta.plan_tier]) {
      return [await db.PendingPurchase.create({
        stripe_session_id: session.id,
        stripe_customer_id: session.customer || '',
        stripe_subscription_id: session.subscription || '',
        buyer_email: session.customer_details?.email || user.email,
        plan_tier: meta.plan_tier,
        status: 'pending',
      })];
    }
  }

  const email = user.email?.toLowerCase();
  const open = [
    ...await db.PendingPurchase.filter({ status: 'pending' }),
    ...await db.PendingPurchase.filter({ status: 'claiming' }),
  ];
  return open.filter((p) => p.buyer_email?.toLowerCase() === email);
}

async function recordReferral(db, purchase, session, user) {
  const refCode = session?.metadata?.ref_code;
  if (!refCode) return;
  const partners = await db.ReferralPartner.filter({ ref_code: refCode });
  if (partners.length === 0) return;
  const already = await db.ReferralConversion.filter({ stripe_subscription_id: purchase.stripe_subscription_id });
  if (already.length > 0) return;
  await db.ReferralConversion.create({
    ref_code: refCode,
    partner_id: partners[0].id,
    customer_name: user.full_name || '',
    customer_email: user.email,
    subscription_type: purchase.plan_tier.includes('fleet') ? 'fleet' : 'individual',
    commission_amount: 10,
    commission_status: 'pending',
    stripe_subscription_id: purchase.stripe_subscription_id,
    conversion_date: new Date().toISOString().split('T')[0],
  });
}

async function provision(base44, db, purchase, user) {
  const tier = purchase.plan_tier;
  const plan = PLANS[tier];
  if (!plan) throw new Error(`Unknown plan tier: ${tier}`);

  let subscription = null;
  if (purchase.stripe_subscription_id) {
    subscription = await stripe.subscriptions.retrieve(purchase.stripe_subscription_id);
    if (!['active', 'trialing', 'past_due'].includes(subscription.status)) {
      return { ok: false, reason: 'subscription_inactive' };
    }
  }

  let session = null;
  try {
    session = await stripe.checkout.sessions.retrieve(purchase.stripe_session_id);
  } catch (err) {
    console.error('Session details unavailable (continuing):', err.message);
  }

  const shipping = shippingFromSession(session);
  // Never demote an admin or partner who buys a personal plan.
  const role = plan.plan === 'fleet' && user.role !== 'admin' ? 'fleet_admin' : (user.role || 'user');

  await db.User.update(user.id, {
    plan_tier: tier,
    plan: plan.plan,
    role,
    stripe_subscription_id: purchase.stripe_subscription_id,
    stripe_customer_id: purchase.stripe_customer_id,
    subscription_status: subscription?.status || 'active',
    ...(shipping ? { shipping_address: JSON.stringify(shipping) } : {}),
    ...(subscription ? {
      subscription_start_date: toDate(subscription.current_period_start),
      subscription_end_date: toDate(subscription.current_period_end),
    } : {}),
  });

  const existing = await db.Sticker.filter({ purchase_session_id: purchase.stripe_session_id });
  const designId = session?.metadata?.design_id;
  for (let i = existing.length; i < plan.stickers; i++) {
    const code = await uniqueCode(db);
    await db.Sticker.create({
      unique_code: code,
      owner_id: user.id,
      owner_email: user.email,
      status: 'pending',
      is_registered: false,
      qr_url: `https://app.judgemydriving.com/scan/${code}`,
      feedback_count: 0,
      average_rating: 0,
      purchase_session_id: purchase.stripe_session_id,
      ...(designId ? { design_id: designId } : {}),
    });
  }

  // Bookkeeping. None of this may block the customer from getting stickers.
  const today = new Date().toISOString().split('T')[0];
  const amount = session?.amount_total != null ? session.amount_total / 100 : plan.amount;
  const jobs = {
    sale: async () => base44.asServiceRole.functions.invoke('createOrUpdateSale', { internal_key: await internalKey(),
      user_id: user.id,
      email: user.email,
      full_name: user.full_name || '',
      plan_tier: tier,
      subscription_amount: amount,
      stripe_subscription_id: purchase.stripe_subscription_id || '',
      stripe_customer_id: purchase.stripe_customer_id || '',
      subscription_start_date: subscription ? toDate(subscription.current_period_start).split('T')[0] : today,
      subscription_end_date: subscription ? toDate(subscription.current_period_end).split('T')[0] : '',
    }),
    hubspot: async () => base44.asServiceRole.functions.invoke('syncToHubSpot', { internal_key: await internalKey(),
      email: user.email,
      full_name: user.full_name || '',
      plan_tier: tier,
      last_purchase_date: today,
      total_stickers: plan.stickers,
    }),
    referral: () => recordReferral(db, purchase, session, user),
  };
  for (const [name, job] of Object.entries(jobs)) {
    try {
      await job();
    } catch (err) {
      console.error(`claimPurchase ${name} failed (non-fatal):`, err.message);
    }
  }
  return { ok: true };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { session_id } = await req.json().catch(() => ({}));
    const db = base44.asServiceRole.entities;
    const purchases = await findPurchases(db, user, session_id);

    let claimed = false;
    let planTier = null;
    let reason = 'not_found';

    for (const purchase of purchases) {
      const mine = purchase.claimed_by_user_id === user.id;

      if (purchase.status === 'claimed') {
        if (mine) { claimed = true; planTier = purchase.plan_tier; } else { reason = 'claimed_by_other'; }
        continue;
      }
      if (purchase.status === 'claiming') {
        const age = Date.now() - new Date(purchase.updated_date || 0).getTime();
        if (!mine) { reason = 'claimed_by_other'; continue; }
        if (age < STALE_CLAIM_MS) { claimed = true; planTier = purchase.plan_tier; continue; }
      }

      await db.PendingPurchase.update(purchase.id, { status: 'claiming', claimed_by_user_id: user.id });
      let result;
      try {
        result = await provision(base44, db, purchase, user);
      } catch (err) {
        // Put it back so the next attempt can pick it up. Stickers already made
        // are counted by session id, so a retry only fills the gap.
        await db.PendingPurchase.update(purchase.id, { status: 'pending', claimed_by_user_id: '' });
        throw err;
      }
      if (!result.ok) {
        await db.PendingPurchase.update(purchase.id, { status: 'pending', claimed_by_user_id: '' });
        reason = result.reason;
        continue;
      }
      await db.PendingPurchase.update(purchase.id, { status: 'claimed', claimed_by_user_id: user.id });
      claimed = true;
      planTier = purchase.plan_tier;
      console.log(`Claimed purchase ${purchase.id} for user ${user.id}, plan: ${planTier}`);
    }

    return Response.json(claimed ? { claimed: true, plan_tier: planTier } : { claimed: false, reason });
  } catch (err) {
    console.error('claimPurchase error:', err);
    return Response.json({ error: 'Could not activate your plan. Please try again.' }, { status: 500 });
  }
});
