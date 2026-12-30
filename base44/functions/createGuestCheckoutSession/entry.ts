import Stripe from 'npm:stripe@14.21.0';

// Guest checkout: no account needed before paying. The buyer creates a login
// afterwards on /claim, which provisions the plan (see claimPurchase).

const PRICE_MAP = {
  individual:         'price_1TEytxPRtZZpxDXapf6My9d1',
  family:             'price_1TEytwPRtZZpxDXaABsJ4zGy',
  starter_fleet:      'price_1TEytwPRtZZpxDXavnYLui15',
  professional_fleet: 'price_1TEytvPRtZZpxDXaUKUtslV0',
};

// Stripe metadata values are capped at 500 characters.
const METADATA_KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'ref', 'ref_code', 'design_id', 'fbp', 'fbc',
];

// Where a buyer lands if they back out of Stripe. Anything else is ignored.
const CANCEL_PATHS = ['/get-started', '/student-drivers', '/senior-drivers', '/fleet-drivers'];

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));

async function sendMetaInitiateCheckout(session, metadata, userAgent) {
  try {
    const pixelId = Deno.env.get('META_PIXEL_ID');
    const token = Deno.env.get('META_CAPI_TOKEN');
    if (!pixelId || !token) return;
    const res = await fetch(`https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [{
          event_name: 'InitiateCheckout',
          event_time: Math.floor(Date.now() / 1000),
          action_source: 'website',
          event_id: session.id,
          user_data: {
            ...(metadata.fbp ? { fbp: metadata.fbp } : {}),
            ...(metadata.fbc ? { fbc: metadata.fbc } : {}),
            ...(userAgent ? { client_user_agent: userAgent } : {}),
          },
          custom_data: {
            currency: (session.currency || 'usd').toUpperCase(),
            value: (session.amount_total || 0) / 100,
            content_name: metadata.plan_tier,
          },
        }],
      }),
    });
    if (!res.ok) console.error('META_CAPI InitiateCheckout rejected:', await res.text());
  } catch (err) {
    console.error('META_CAPI InitiateCheckout failed (non-fatal):', err.message);
  }
}

// Returns the Stripe promotion code id, or null when the code is not live.
async function findPromotionCode(code) {
  if (!code) return null;
  try {
    const found = await stripe.promotionCodes.list({ code: String(code), active: true, limit: 1 });
    return found.data[0]?.id || null;
  } catch (err) {
    console.error('Promotion code lookup failed (continuing without it):', err.message);
    return null;
  }
}

Deno.serve(async (req) => {
  try {
    const body = await req.json();
    const { plan_tier, discount_code } = body;

    if (!plan_tier || !PRICE_MAP[plan_tier]) {
      return Response.json({ error: 'Invalid plan_tier.' }, { status: 400 });
    }

    const origin = req.headers.get('origin') || 'https://app.judgemydriving.com';
    const userAgent = req.headers.get('user-agent') || '';

    const metadata = {
      base44_app_id: Deno.env.get('BASE44_APP_ID'),
      type: 'guest_subscription',
      plan_tier,
    };
    for (const key of METADATA_KEYS) {
      if (body[key]) metadata[key] = String(body[key]).slice(0, 500);
    }
    if (userAgent) metadata.client_ua = userAgent.slice(0, 500);

    const cancelPath = CANCEL_PATHS.includes(body.cancel_path) ? body.cancel_path : '/get-started';
    const promotionCode = await findPromotionCode(discount_code);

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: PRICE_MAP[plan_tier], quantity: 1 }],
      success_url: `${origin}/claim?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${cancelPath}?checkout=canceled#order`,
      // Stripe rejects a session that sets both of these, so it is one or the other.
      ...(promotionCode
        ? { discounts: [{ promotion_code: promotionCode }] }
        : { allow_promotion_codes: true }),
      // The product is a physical sticker. Asking here saves the buyer from
      // typing the address again after they create a login.
      shipping_address_collection: { allowed_countries: ['US'] },
      metadata,
      subscription_data: { metadata: { plan_tier, type: 'guest_subscription' } },
      ...(body.ref ? { client_reference_id: String(body.ref).replace(/[^\w-]/g, '_').slice(0, 200) } : {}),
    });

    await sendMetaInitiateCheckout(session, metadata, userAgent);
    return Response.json({
      url: session.url,
      session_id: session.id,
      discount_applied: Boolean(promotionCode),
    });
  } catch (err) {
    console.error('createGuestCheckoutSession error:', err);
    return Response.json({ error: 'Could not start checkout. Please try again.' }, { status: 500 });
  }
});
