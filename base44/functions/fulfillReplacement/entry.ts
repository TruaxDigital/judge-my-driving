import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import Stripe from 'npm:stripe@14.21.0';

// Prints and ships a paid replacement sticker with the same QR code.
//
// Called by stripeWebhook. Nothing in the request is trusted except the Stripe
// Checkout Session id: payment, sticker and address all come from Stripe. The
// Printful external_id is derived from the session, so one payment can only
// ever produce one print, however many times this runs.

const STICKER_VARIANT_ID = 16362;
const PRINTFUL_API = 'https://api.printful.com';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));

async function printful(method, path, body) {
  const res = await fetch(`${PRINTFUL_API}${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${Deno.env.get('PRINTFUL_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (res.status === 404) return null;
  if (data.code >= 400) throw new Error(`Printful error: ${data.error?.message || res.status}`);
  return data.result;
}

async function externalId(sessionId) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sessionId));
  const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `r-${hex.slice(0, 30)}`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { session_id } = await req.json();
    if (!session_id) return Response.json({ error: 'session_id required' }, { status: 400 });

    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.payment_status !== 'paid' || session.metadata?.type !== 'replacement_sticker') {
      return Response.json({ error: 'Not a paid replacement order' }, { status: 400 });
    }

    const id = await externalId(session.id);
    let order = await printful('GET', `/orders/@${id}`);
    if (order && order.status !== 'draft') {
      return Response.json({ success: true, already_fulfilled: true });
    }

    if (!order) {
      const [sticker] = await base44.asServiceRole.entities.Sticker.filter({ id: session.metadata.sticker_id });
      if (!sticker) throw new Error('Replacement sticker record not found');
      if (!sticker.composed_image_url) throw new Error('Replacement sticker has no artwork');

      const details = session.shipping_details || session.collected_information?.shipping_details;
      if (!details?.address?.line1) throw new Error('Replacement order has no shipping address');

      order = await printful('POST', '/orders', {
        external_id: id,
        recipient: {
          name: details.name,
          address1: details.address.line1,
          address2: details.address.line2 || '',
          city: details.address.city,
          state_code: details.address.state,
          country_code: details.address.country || 'US',
          zip: details.address.postal_code,
          email: session.customer_details?.email || session.metadata.user_email,
        },
        items: [{
          variant_id: STICKER_VARIANT_ID,
          quantity: 1,
          files: [{ type: 'default', url: sticker.composed_image_url }],
        }],
        retail_costs: { currency: 'USD' },
      });
      if (!order) throw new Error('Printful did not create the order');
    }

    await printful('POST', `/orders/${order.id}/confirm`);
    return Response.json({ success: true, already_fulfilled: false });
  } catch (err) {
    console.error('fulfillReplacement error:', err);
    return Response.json({ error: 'Could not send the replacement to print.' }, { status: 500 });
  }
});
