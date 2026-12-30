// Plans as shown to buyers. Prices are charged by Stripe (see PRICE_MAP in
// base44/functions/createCheckoutSession), so a price change means both places.

export const PLANS = [
  {
    id: 'individual',
    name: 'Individual',
    price: 49,
    stickers: 1,
    addonPrice: null,
    fleet: false,
    summary: 'One sticker, one driver',
    features: ['1 sticker, shipped free', 'Email alert for every rating', 'Map and history of ratings', 'Daily or weekly summary if you prefer'],
  },
  {
    id: 'family',
    name: 'Family',
    price: 99,
    stickers: 3,
    addonPrice: 39,
    fleet: false,
    summary: 'Three stickers, one login',
    features: ['3 stickers, shipped free', 'Email alert for every rating', 'All drivers in one dashboard', 'Add a vehicle any time'],
  },
  {
    id: 'starter_fleet',
    name: 'Starter Fleet',
    price: 999,
    stickers: 10,
    addonPrice: 89,
    fleet: true,
    summary: 'Ten vehicles',
    features: ['10 stickers, shipped free', 'Fleet dashboard', 'Driver leaderboard', 'Safety incident log', 'Email support'],
  },
  {
    id: 'professional_fleet',
    name: 'Professional Fleet',
    price: 1999,
    stickers: 25,
    addonPrice: 79,
    fleet: true,
    summary: 'Twenty-five vehicles',
    features: ['25 stickers, shipped free', 'Everything in Starter Fleet', 'Corrective action tracking', 'PDF safety reports for your broker', 'Custom sticker branding', 'Priority email support'],
  },
];

export const getPlan = (id) => PLANS.find((p) => p.id === id) || null;

// Accepts both the id (starter_fleet) and the URL form (starter-fleet).
export const planFromParam = (value) => getPlan(String(value || '').replace(/-/g, '_'));

export const planToParam = (id) => id.replace(/_/g, '-');

export const formatPrice = (amount) => `$${amount.toLocaleString('en-US')}`;
