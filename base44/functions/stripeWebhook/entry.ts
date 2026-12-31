import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import Stripe from 'npm:stripe@14.21.0';

// Only other backend functions may call this one. The key is derived from a
// secret both sides already hold, so there is nothing extra to configure.
async function internalKey() {
  const bytes = new TextEncoder().encode(`jmd-internal:${Deno.env.get('STRIPE_SECRET_KEY')}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashEmail(email) {
  const normalized = email.trim().toLowerCase();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function sendMetaPurchase(email, session) {
  try {
    const pixelId = Deno.env.get('META_PIXEL_ID');
    const token = Deno.env.get('META_CAPI_TOKEN');
    if (!pixelId || !token) { console.warn('META_CAPI: missing env vars, skipping'); return; }
    const em = email ? await hashEmail(email) : undefined;

    // Build user_data with all available fields
    const userData = {};
    if (em) userData.em = em;

    // Browser identifiers captured when checkout started. The webhook request
    // itself comes from Stripe, so its IP and user agent are not the buyer's.
    const meta = session.metadata || {};
    if (meta.fbp) userData.fbp = meta.fbp;
    if (meta.fbc) userData.fbc = meta.fbc;
    if (meta.client_ua) userData.client_user_agent = meta.client_ua;

    const payload = {
      data: [{
        event_name: 'Purchase',
        event_time: Math.floor(new Date(session.created * 1000).getTime() / 1000),
        event_id: session.id,
        action_source: 'website',
        event_source_url: 'https://app.judgemydriving.com/claim',
        user_data: userData,
        custom_data: {
          currency: (session.currency || 'usd').toUpperCase(),
          value: (session.amount_total || 0) / 100,
        },
      }],
    };
    const res = await fetch(`https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    console.log('META_CAPI Purchase:', JSON.stringify(json));
  } catch (err) {
    console.error('META_CAPI Purchase failed (non-fatal):', err.message);
  }
}

// Guests have no account yet, and Base44's SendEmail only reaches registered
// users, so this goes through Resend (same account the partner emails use).
async function sendClaimEmail(email, session) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) { console.error('RESEND_API_KEY missing: claim email not sent'); return; }
  const link = `https://app.judgemydriving.com/claim?session_id=${encodeURIComponent(session.id)}`;
  const many = (PLAN_STICKER_COUNT[session.metadata?.plan_tier] || 1) > 1;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `claim-${session.id}`,
      },
      body: JSON.stringify({
        from: 'Judge My Driving <hello@mail.judgemydriving.com>',
        reply_to: 'hello@judgemydriving.com',
        to: email,
        subject: many ? 'One step left to ship your stickers' : 'One step left to ship your sticker',
        html: `<div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #2b2b2b; line-height: 1.6;">
          <h1 style="font-size: 24px; line-height: 1.25; margin: 0 0 16px;">Your payment went through.</h1>
          <p style="margin: 0 0 16px;">We print your sticker${many ? 's' : ''} once you confirm the design and address. It takes about two minutes. You will create a login first, so your ratings have somewhere to land.</p>
          <p style="margin: 24px 0;"><a href="${link}" style="background: #ffd500; color: #2b2b2b; font-weight: bold; padding: 14px 28px; border-radius: 6px; text-decoration: none; display: inline-block;">Confirm and ship my sticker${many ? 's' : ''}</a></p>
          <p style="margin: 0 0 16px;">This link is tied to your order. Keep it private. You can sign up with any email address.</p>
          <p style="margin: 0; color: #6b7280; font-size: 14px;">Questions, or want your money back in the first 30 days? Reply to this email.</p>
        </div>`,
      }),
    });
    if (!res.ok) console.error('Claim email rejected:', await res.text());
  } catch (err) {
    console.error('Claim email failed (non-fatal):', err.message);
  }
}

// Shipping address Stripe collected, in the shape the sticker order form uses.
function shippingFromSession(session) {
  const details = session.shipping_details || session.collected_information?.shipping_details;
  if (!details?.address?.line1) return null;
  return JSON.stringify({
    name: details.name || '',
    address1: details.address.line1,
    address2: details.address.line2 || '',
    city: details.address.city || '',
    state_code: details.address.state || '',
    zip: details.address.postal_code || '',
    country_code: details.address.country || 'US',
  });
}

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));

// How many stickers each plan gets on signup
const PLAN_STICKER_COUNT = {
  individual:         1,
  family:             3,
  starter_fleet:      10,
  professional_fleet: 25,
};

const PLAN_TYPE = {
  individual:         'personal',
  family:             'personal',
  starter_fleet:      'fleet',
  professional_fleet: 'fleet',
};

function generateCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// Creates stickers up to `count` for one checkout session. Stripe can deliver
// the same event twice, so stickers already made for the session are counted.
async function createStickers(base44, userId, userEmail, count, sessionId, designId) {
  const made = sessionId
    ? await base44.asServiceRole.entities.Sticker.filter({ purchase_session_id: sessionId })
    : [];
  for (let i = made.length; i < count; i++) {
    let code;
    let unique = false;
    while (!unique) {
      code = generateCode();
      const existing = await base44.asServiceRole.entities.Sticker.filter({ unique_code: code });
      if (existing.length === 0) unique = true;
    }
    const qrUrl = `https://app.judgemydriving.com/scan/${code}`;
    await base44.asServiceRole.entities.Sticker.create({
      unique_code: code,
      owner_id: userId,
      owner_email: userEmail,
      status: 'pending',
      is_registered: false,
      qr_url: qrUrl,
      feedback_count: 0,
      average_rating: 0,
      ...(sessionId ? { purchase_session_id: sessionId } : {}),
      ...(designId ? { design_id: designId } : {}),
    });
  }
}

Deno.serve(async (req) => {
  const sig = req.headers.get('stripe-signature');
  const body = await req.text();

  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, Deno.env.get('STRIPE_WEBHOOK_SECRET'));
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return new Response('Invalid signature', { status: 400 });
  }

  const base44 = createClientFromRequest(req);

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const meta = session.metadata || {};

      // --- GUEST SUBSCRIPTION BRANCH ---
      if (meta.type === 'guest_subscription') {
        const buyerEmail = session.customer_details?.email;
        const planTier = meta.plan_tier;

        if (!buyerEmail || !planTier) {
          console.error('guest_subscription: missing buyer email or plan_tier', session.id);
          return Response.json({ received: true });
        }

        // The buyer can reach /claim before this event does, in which case
        // claimPurchase has already made the record. The email is still useful
        // until the purchase is claimed. Meta drops repeats by event_id.
        const [existing] = await base44.asServiceRole.entities.PendingPurchase.filter({ stripe_session_id: session.id });
        if (!existing) {
          await base44.asServiceRole.entities.PendingPurchase.create({
            stripe_session_id: session.id,
            stripe_customer_id: session.customer || '',
            stripe_subscription_id: session.subscription || '',
            buyer_email: buyerEmail,
            plan_tier: planTier,
            status: 'pending',
          });
        }
        if (!existing || existing.status === 'pending') await sendClaimEmail(buyerEmail, session);
        await sendMetaPurchase(buyerEmail, session);
        return Response.json({ received: true });
      }
      // --- END GUEST SUBSCRIPTION BRANCH ---

      const userId = meta.user_id;
      const userEmail = meta.user_email;

      if (!userId) {
        console.error('No user_id in metadata');
        return Response.json({ received: true });
      }

      // Fetch user early to avoid undefined references
      const users = await base44.asServiceRole.entities.User.filter({ id: userId });
      const user = users.length > 0 ? users[0] : null;

      if (meta.type === 'new_subscription') {
        const planTier = meta.plan_tier;
        const subId = session.subscription;
        const subscription = await stripe.subscriptions.retrieve(subId);
        const count = PLAN_STICKER_COUNT[planTier] || 1;

        const shipping = shippingFromSession(session);

        const isFleetPlan = ['starter_fleet', 'professional_fleet', 'enterprise_fleet'].includes(planTier);
        await base44.asServiceRole.entities.User.update(userId, {
          plan_tier: planTier,
          plan: PLAN_TYPE[planTier] || 'personal',
          // Never demote an admin or partner who buys a personal plan.
          role: isFleetPlan && user?.role !== 'admin' ? 'fleet_admin' : (user?.role || 'user'),
          stripe_subscription_id: subId,
          stripe_customer_id: session.customer,
          ...(shipping ? { shipping_address: shipping } : {}),
          subscription_status: 'active',
          subscription_start_date: new Date(subscription.current_period_start * 1000).toISOString(),
          subscription_end_date: new Date(subscription.current_period_end * 1000).toISOString(),
        });

        await createStickers(base44, userId, userEmail, count, session.id, meta.design_id);

        // Create or update sale record
        await base44.asServiceRole.functions.invoke('createOrUpdateSale', { internal_key: await internalKey(),
          user_id: userId,
          email: userEmail,
          full_name: user?.full_name || '',
          plan_tier: planTier,
          subscription_amount: session.amount_total ? session.amount_total / 100 : 0,
          stripe_subscription_id: subId,
          stripe_customer_id: session.customer,
          subscription_start_date: new Date().toISOString().split('T')[0],
          subscription_end_date: new Date(subscription.current_period_end * 1000).toISOString().split('T')[0],
        });

        // Create referral conversion if ref_code provided
        if (meta.ref_code) {
          try {
            const partners = await base44.asServiceRole.entities.ReferralPartner.filter({ ref_code: meta.ref_code });
            const already = await base44.asServiceRole.entities.ReferralConversion.filter({ stripe_subscription_id: subId });
            if (already.length > 0) {
              console.log('Referral conversion already recorded');
            } else if (partners.length > 0) {
              const partner = partners[0];
              const subscription_type = planTier.includes('fleet') ? 'fleet' : 'individual';
              await base44.asServiceRole.entities.ReferralConversion.create({
                ref_code: meta.ref_code,
                partner_id: partner.id,
                customer_name: user?.full_name || '',
                customer_email: userEmail,
                subscription_type,
                commission_amount: 10,
                commission_status: 'pending',
                stripe_subscription_id: subId,
                conversion_date: new Date().toISOString().split('T')[0],
              });
              console.log(`Created referral conversion for partner ${partner.id}, customer ${userEmail}`);
            } else {
              console.warn(`Referral partner not found for ref_code: ${meta.ref_code}`);
            }
          } catch (refErr) {
            console.error('Failed to create referral conversion:', refErr.message);
          }
        }

        // Sync to HubSpot
        try {
          const stickers = await base44.asServiceRole.entities.Sticker.filter({ owner_id: userId });
          await base44.asServiceRole.functions.invoke('syncToHubSpot', { internal_key: await internalKey(),
            email: userEmail,
            full_name: user?.full_name || '',
            plan_tier: planTier,
            last_purchase_date: new Date().toISOString().split('T')[0],
            total_stickers: stickers.length,
          });
        } catch (hsErr) {
          console.error('HubSpot sync failed (new_subscription):', hsErr.message);
        }

        // Welcome email
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: userEmail,
          subject: 'Welcome to Judge My Driving! Your sticker(s) are ready',
          body: `<div style="font-family: Inter, sans-serif; max-width: 500px; margin: 0 auto;">
            <h2 style="color: #FACC15;">Welcome to Judge My Driving!</h2>
            <p>Your <strong>${planTier.replace(/_/g, ' ')}</strong> plan is now active.</p>
            <p>Your sticker${count > 1 ? 's are' : ' is'} ready! Visit your Stickers page to choose a design and enter your shipping address, we'll print and ship ${count > 1 ? 'them' : 'it'} to you right away.</p>
            <p style="text-align: center; margin: 24px 0;">
              <a href="https://app.judgemydriving.com/Stickers" style="background: #FACC15; color: #111; font-weight: bold; padding: 12px 28px; border-radius: 8px; text-decoration: none;">
                Get Your Sticker${count > 1 ? 's' : ''} →
              </a>
            </p>
            <h3>After your sticker arrives:</h3>
            <ol>
              <li>Peel and stick it on your vehicle</li>
              <li>Scan the QR code to activate it</li>
              <li>Check your dashboard for feedback</li>
            </ol>
          </div>`,
        });
        await sendMetaPurchase(userEmail, session);
        console.log(`New subscription for user ${userId}, plan: ${planTier}, ${count} stickers created`);
      }

      if (meta.type === 'addon_sticker') {
        const already = await base44.asServiceRole.entities.Sticker.filter({ purchase_session_id: session.id });
        if (already.length > 0) return Response.json({ received: true });
        // The sticker record is the entitlement. Granting a credit as well would
        // let the buyer claim a second one.
        await createStickers(base44, userId, userEmail, 1, session.id);

        // Update sale record with additional stickers
        const sales = await base44.asServiceRole.entities.Sale.filter({ user_id: userId });
        if (sales.length > 0) {
          const sale = sales[0];
          const newTotal = (sale.total_revenue || 0) + (session.amount_total ? session.amount_total / 100 : 0);
          await base44.asServiceRole.entities.Sale.update(sale.id, {
            additional_stickers_sold: (sale.additional_stickers_sold || 0) + 1,
            total_revenue: newTotal,
          });
          // Sync updated sale to HubSpot
          await base44.asServiceRole.functions.invoke('syncSaleToHubSpot', { internal_key: await internalKey(), sale_id: sale.id });
        }
        console.log(`Add-on sticker created for user ${userId}`);

        // Sync to HubSpot
        try {
          const stickers = await base44.asServiceRole.entities.Sticker.filter({ owner_id: userId });
          await base44.asServiceRole.functions.invoke('syncToHubSpot', { internal_key: await internalKey(),
            email: userEmail,
            full_name: user?.full_name || '',
            plan_tier: user?.plan_tier,
            last_purchase_date: new Date().toISOString().split('T')[0],
            total_stickers: stickers.length,
          });
        } catch (hsErr) {
          console.error('HubSpot sync failed (addon_sticker):', hsErr.message);
        }
      }

      if (meta.type === 'replacement_sticker') {
        // Same QR code, new print. fulfillReplacement checks the payment with
        // Stripe and is safe to call twice.
        const fulfilled = await base44.asServiceRole.functions.invoke('fulfillReplacement', { session_id: session.id });
        if (fulfilled?.data?.already_fulfilled) return Response.json({ received: true });

        // Update sale record with replacement sticker count
        const sales = await base44.asServiceRole.entities.Sale.filter({ user_id: userId });
        if (sales.length > 0) {
          const sale = sales[0];
          const newTotal = (sale.total_revenue || 0) + (session.amount_total ? session.amount_total / 100 : 0);
          await base44.asServiceRole.entities.Sale.update(sale.id, {
            replacement_stickers_sold: (sale.replacement_stickers_sold || 0) + 1,
            total_revenue: newTotal,
          });
          // Sync updated sale to HubSpot
          await base44.asServiceRole.functions.invoke('syncSaleToHubSpot', { internal_key: await internalKey(), sale_id: sale.id });
        }
        console.log(`Replacement sticker purchased for user ${userId}, sticker_id: ${meta.sticker_id}`);
      }
    }

    if (event.type === 'customer.subscription.updated') {
      const sub = event.data.object;
      const meta = sub.metadata || {};
      // Only handle upgrades we triggered
      if (meta.type === 'upgrade' && meta.upgrade_to === 'family' && meta.user_id) {
        const userId = meta.user_id;
        const userEmail = meta.user_email;
        const users = await base44.asServiceRole.entities.User.filter({ id: userId });
        const user = users[0];
        const currentTier = user?.plan_tier;

        if (currentTier !== 'family') {
          // Family = 3 stickers total. Individual already had 1. Provision 2 more.
          await base44.asServiceRole.entities.User.update(userId, {
            plan_tier: 'family',
            plan: 'personal',
          });
          await createStickers(base44, userId, userEmail, 2);
          console.log(`Upgraded user ${userId} to family, provisioned 2 additional stickers`);

          await base44.asServiceRole.integrations.Core.SendEmail({
            to: userEmail,
            subject: 'You\'ve upgraded to the Family plan!',
            body: `<div style="font-family: Inter, sans-serif; max-width: 500px; margin: 0 auto;">
              <h2 style="color: #FACC15;">Welcome to the Family Plan!</h2>
              <p>Your plan has been upgraded successfully. We've added 2 more sticker slots to your account (3 total).</p>
              <p style="text-align: center; margin: 24px 0;">
                <a href="https://app.judgemydriving.com/Stickers" style="background: #FACC15; color: #111; font-weight: bold; padding: 12px 28px; border-radius: 8px; text-decoration: none;">
                  View Your Stickers →
                </a>
              </p>
            </div>`,
          });

          try {
            const stickers = await base44.asServiceRole.entities.Sticker.filter({ owner_id: userId });
            await base44.asServiceRole.functions.invoke('syncToHubSpot', { internal_key: await internalKey(),
              email: userEmail,
              full_name: user?.full_name || '',
              plan_tier: 'family',
              last_purchase_date: new Date().toISOString().split('T')[0],
              total_stickers: stickers.length,
            });
          } catch (hsErr) {
            console.error('HubSpot sync failed (upgrade):', hsErr.message);
          }
        }
      }
    }

    if (event.type === 'invoice.payment_succeeded') {
      const invoice = event.data.object;
      const subscriptionId = invoice.subscription || invoice.parent?.subscription_details?.subscription;
      if (subscriptionId) {
        const sub = await stripe.subscriptions.retrieve(subscriptionId);
        const users = await base44.asServiceRole.entities.User.filter({ stripe_customer_id: invoice.customer });
        if (users.length > 0) {
          await base44.asServiceRole.entities.User.update(users[0].id, {
            subscription_status: 'active',
            subscription_end_date: new Date(sub.current_period_end * 1000).toISOString(),
          });
          // Bring back only what a failed payment switched off. Stickers the
          // owner turned off by hand stay off.
          const paused = await base44.asServiceRole.entities.Sticker.filter({ owner_id: users[0].id, paused_by_billing: true });
          for (const s of paused) {
            await base44.asServiceRole.entities.Sticker.update(s.id, { status: 'active', paused_by_billing: false });
          }
          console.log(`Subscription renewed for user ${users[0].id}, ${paused.length} stickers reactivated`);
          try {
            const stickers = await base44.asServiceRole.entities.Sticker.filter({ owner_id: users[0].id });
            await base44.asServiceRole.functions.invoke('syncToHubSpot', { internal_key: await internalKey(),
              email: users[0].email,
              full_name: users[0].full_name || '',
              plan_tier: users[0].plan_tier,
              last_purchase_date: new Date().toISOString().split('T')[0],
              total_stickers: stickers.length,
            });
          } catch (hsErr) {
            console.error('HubSpot sync failed (renewal):', hsErr.message);
          }
        }
      }
    }

    if (event.type === 'invoice.payment_failed') {
      const invoice = event.data.object;
      const subscriptionId = invoice.subscription || invoice.parent?.subscription_details?.subscription;
      const users = await base44.asServiceRole.entities.User.filter({ stripe_customer_id: invoice.customer });
      if (users.length > 0) {
        const userId = users[0].id;
        await base44.asServiceRole.entities.User.update(userId, { subscription_status: 'past_due' });
        
        // Mark conversions as canceled for this subscription
        if (subscriptionId) {
          const conversions = await base44.asServiceRole.entities.ReferralConversion.filter({ stripe_subscription_id: subscriptionId });
          for (const c of conversions) {
            if (c.commission_status === 'pending') {
              await base44.asServiceRole.entities.ReferralConversion.update(c.id, { commission_status: 'canceled' });
            }
          }
          console.log(`Marked ${conversions.length} referral conversions as canceled for subscription ${subscriptionId}`);
        }
        
        // Deactivate stickers
        const stickers = await base44.asServiceRole.entities.Sticker.filter({ owner_id: userId });
        for (const s of stickers) {
          if (s.status === 'active') {
            await base44.asServiceRole.entities.Sticker.update(s.id, { status: 'deactivated', paused_by_billing: true });
          }
        }
        
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: users[0].email,
          subject: 'Action needed: payment failed for Judge My Driving',
          body: `<div style="font-family: Inter, sans-serif; max-width: 500px; margin: 0 auto;">
            <h2 style="color: #ef4444;">Payment Failed</h2>
            <p>We couldn't process your annual subscription payment for Judge My Driving.</p>
            <p>Please update your payment method to keep your stickers active.</p>
            <p><a href="https://app.judgemydriving.com/Settings" style="color: #FACC15;">Update payment method →</a></p>
          </div>`,
        });
        console.log(`Payment failed for user ${userId}, set to past_due, ${stickers.length} stickers deactivated`);
      }
    }

    if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const users = await base44.asServiceRole.entities.User.filter({ stripe_customer_id: sub.customer });
      if (users.length > 0) {
        const userId = users[0].id;
        await base44.asServiceRole.entities.User.update(userId, { subscription_status: 'canceled' });
        
        // Mark conversions as canceled
        const conversions = await base44.asServiceRole.entities.ReferralConversion.filter({ stripe_subscription_id: sub.id });
        for (const c of conversions) {
          if (c.commission_status === 'pending') {
            await base44.asServiceRole.entities.ReferralConversion.update(c.id, { commission_status: 'canceled' });
          }
        }
        
        // Deactivate stickers
        const stickers = await base44.asServiceRole.entities.Sticker.filter({ owner_id: userId });
        for (const s of stickers) {
          if (s.status === 'active') {
            await base44.asServiceRole.entities.Sticker.update(s.id, { status: 'deactivated', paused_by_billing: true });
          }
        }
        console.log(`Subscription canceled for user ${userId}, ${conversions.length} conversions marked canceled, ${stickers.length} stickers deactivated`);
      }
    }
  } catch (err) {
    console.error('Webhook handler error:', err);
    // A paid order that failed to provision must be retried. Stripe resends the
    // event when it gets a 5xx, and the checkout handlers are safe to repeat.
    if (event.type === 'checkout.session.completed') {
      return Response.json({ error: 'Handler failed' }, { status: 500 });
    }
  }

  return Response.json({ received: true });
});