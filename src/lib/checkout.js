import { base44 } from '@/api/base44Client';
import { checkoutAttribution } from '@/lib/attribution';
import { getPlan } from '@/lib/plans';
import { isInIframe } from '@/lib/utils';

const GENERIC_ERROR = 'Checkout did not open. Check your connection and try again.';

export function track(event, params, options) {
  try {
    window.fbq?.('track', event, params, options);
  } catch (err) {
    console.error('Tracking failed:', err);
  }
}

// The one way into Stripe for a new plan, signed in or not. Resolves only on
// failure, with a message to show. On success the browser leaves the page.
export async function startCheckout(planId, { designId } = {}) {
  const plan = getPlan(planId);
  if (!plan) return 'Pick a plan first.';
  if (isInIframe()) return 'Checkout only works on app.judgemydriving.com. Open the page in its own tab.';

  try {
    const signedIn = await base44.auth.isAuthenticated();
    const payload = {
      plan_tier: plan.id,
      cancel_path: window.location.pathname,
      ...checkoutAttribution(),
      ...(designId ? { design_id: designId } : {}),
    };
    const { data } = signedIn
      ? await base44.functions.invoke('createCheckoutSession', { ...payload, mode: 'subscription' })
      : await base44.functions.invoke('createGuestCheckoutSession', payload);
    if (!data?.url) return data?.error || GENERIC_ERROR;

    track('InitiateCheckout', {
      currency: 'USD',
      value: plan.price,
      content_name: plan.id,
      content_category: plan.fleet ? 'B2B' : 'B2C',
    }, data.session_id ? { eventID: data.session_id } : undefined);
    window.gtag?.('event', 'begin_checkout', {
      currency: 'USD',
      value: plan.price,
      items: [{ item_id: plan.id, item_name: plan.name, price: plan.price, quantity: 1 }],
    });
    window.location.assign(data.url);
    return new Promise(() => {});
  } catch (err) {
    console.error('Checkout failed:', err);
    return err?.response?.data?.error || GENERIC_ERROR;
  }
}

// Purchase is also sent server-side by the Stripe webhook with the same event
// id, so Meta counts it once. The storage guard covers page refreshes.
export function trackPurchase(sessionId, { amount, planName }) {
  const key = `meta_purchase_${sessionId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    // Storage blocked: event_id still prevents double counting.
  }
  track('Purchase', { value: amount, currency: 'USD', content_name: planName }, { eventID: sessionId });
  window.gtag?.('event', 'purchase', {
    transaction_id: sessionId,
    value: amount,
    currency: 'USD',
    items: [{ item_name: planName, price: amount, quantity: 1 }],
  });
}
