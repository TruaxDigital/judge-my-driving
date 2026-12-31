import { beforeEach, describe, expect, it, vi } from 'vitest';
import { load, reset, world } from './fakes.js';

beforeEach(() => { reset(); vi.spyOn(console, 'log').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {}); });

const claimPurchase = await load('claimPurchase');
const guestCheckout = await load('createGuestCheckoutSession');
const submitFeedback = await load('submitFeedback');
const claimSticker = await load('claimSticker');
const createOrUpdateSale = await load('createOrUpdateSale');
const getPublicProfile = await load('getPublicProfile');

const buyer = { id: 'u1', email: 'buyer@example.com', full_name: 'Pat Buyer', role: 'user' };

function paidSession(tier, extra = {}) {
  const now = Math.floor(Date.now() / 1000);
  world.sessions.cs_1 = {
    id: 'cs_1', status: 'complete', subscription: 'sub_1', customer: 'cus_1', amount_total: 4900,
    customer_details: { email: 'other@example.com' },
    shipping_details: { name: 'Pat Buyer', address: { line1: '1 Main St', city: 'Albany', state: 'NY', postal_code: '12207', country: 'US' } },
    metadata: { type: 'guest_subscription', plan_tier: tier, design_id: 'still_got_it', ...extra },
  };
  world.subscriptions.sub_1 = { status: 'active', current_period_start: now, current_period_end: now + 31536000 };
}

function signIn(user = buyer) {
  world.user = { ...user };
  world.records.User = [{ ...user }];
}

describe('claimPurchase', () => {
  it.each([['individual', 1], ['family', 3], ['starter_fleet', 10], ['professional_fleet', 25]])(
    'gives a %s buyer %i stickers, even with no webhook and a different login email', async (tier, count) => {
      signIn(); paidSession(tier);
      const res = await claimPurchase({ session_id: 'cs_1' });
      expect(res.body).toEqual({ claimed: true, plan_tier: tier });
      expect(world.records.Sticker).toHaveLength(count);
      expect(world.records.Sticker[0]).toMatchObject({ owner_id: 'u1', design_id: 'still_got_it', status: 'pending' });
      expect(JSON.parse(world.records.User[0].shipping_address).state_code).toBe('NY');
    });

  it('does not hand out more stickers when claimed twice', async () => {
    signIn(); paidSession('family');
    await claimPurchase({ session_id: 'cs_1' });
    const again = await claimPurchase({ session_id: 'cs_1' });
    expect(again.body.claimed).toBe(true);
    expect(world.records.Sticker).toHaveLength(3);
  });

  it('refuses an order that belongs to someone else', async () => {
    signIn(); paidSession('individual');
    await claimPurchase({ session_id: 'cs_1' });
    signIn({ ...buyer, id: 'u2', email: 'other@example.com' });
    expect((await claimPurchase({ session_id: 'cs_1' })).body).toEqual({ claimed: false, reason: 'claimed_by_other' });
    expect(world.records.Sticker).toHaveLength(1);
  });

  it('refuses an unpaid session', async () => {
    signIn(); paidSession('individual'); world.sessions.cs_1.status = 'open';
    expect((await claimPurchase({ session_id: 'cs_1' })).body.claimed).toBe(false);
  });

  it('keeps an admin an admin, and credits the partner', async () => {
    signIn({ ...buyer, role: 'admin' }); paidSession('starter_fleet', { ref_code: 'PARTNER1' });
    world.records.ReferralPartner = [{ id: 'p1', ref_code: 'PARTNER1' }];
    await claimPurchase({ session_id: 'cs_1' });
    expect(world.records.User[0].role).toBe('admin');
    expect(world.records.ReferralConversion).toHaveLength(1);
  });
});

describe('createGuestCheckoutSession', () => {
  it('carries the design and referral through, and only returns to known pages', async () => {
    await guestCheckout({ plan_tier: 'individual', design_id: 'student_driver', ref_code: 'P1', cancel_path: 'https://evil.test' }, { origin: 'https://app.test' });
    const [params] = world.created;
    expect(params.metadata).toMatchObject({ design_id: 'student_driver', ref_code: 'P1', plan_tier: 'individual' });
    expect(params.cancel_url).toBe('https://app.test/get-started?checkout=canceled#order');
    expect(params.success_url).toContain('/claim?session_id={CHECKOUT_SESSION_ID}');
    expect(params.allow_promotion_codes).toBe(true);
  });

  it('applies a live code and ignores a dead one', async () => {
    world.promotionCodes.REAL = 'promo_1';
    expect((await guestCheckout({ plan_tier: 'family', discount_code: 'REAL' })).body.discount_applied).toBe(true);
    expect(world.created[0].allow_promotion_codes).toBeUndefined();
    expect((await guestCheckout({ plan_tier: 'family', discount_code: 'DEAD' })).body.discount_applied).toBe(false);
  });

  it('rejects an unknown plan', async () => {
    expect((await guestCheckout({ plan_tier: 'free' })).status).toBe(400);
  });
});

describe('submitFeedback', () => {
  const rate = (extra) => submitFeedback({ sticker_id: 's1', rating: 5, ...extra }, { 'x-forwarded-for': '1.2.3.4' });
  beforeEach(() => {
    world.records.Sticker = [{ id: 's1', unique_code: 'ABCD2345', owner_id: 'u1', owner_email: buyer.email, driver_label: 'Civic', status: 'active' }];
    world.records.User = [{ ...buyer }];
  });

  it('saves the rating for the owner and emails them', async () => {
    expect((await rate({ comment: 'Let me <b>merge</b>' })).status).toBe(200);
    expect(world.records.Feedback[0]).toMatchObject({ owner_id: 'u1', rating: 5 });
    expect(world.records.Sticker[0]).toMatchObject({ feedback_count: 1, average_rating: 5 });
    expect(world.emails[0].body).toContain('&lt;b&gt;merge');
  });

  it('lets someone reword a blocked comment, then makes them wait', async () => {
    world.moderation = () => ({ severity: 'block' });
    expect((await rate({ comment: 'slur' })).status).toBe(422);
    world.moderation = () => ({ severity: 'ok' });
    expect((await rate({ comment: 'fine' })).status).toBe(200);
    expect((await rate()).status).toBe(429);
  });

  it('holds the comment back when it could not be checked', async () => {
    world.moderation = () => { throw new Error('down'); };
    await rate({ comment: 'something nasty' });
    expect(world.emails).toHaveLength(1);
    expect(world.emails[0].body).not.toContain('something nasty');
  });

  it('refuses switched-off stickers and bad ratings', async () => {
    expect((await rate({ rating: 9 })).status).toBe(400);
    world.records.Sticker[0].status = 'deactivated';
    expect((await rate()).status).toBe(404);
  });

  it('holds routine ratings for the digest but sends safety concerns now', async () => {
    world.records.User[0].notification_pref = 'daily';
    await rate();
    expect(world.emails).toHaveLength(0);
    await submitFeedback({ sticker_id: 's1', rating: 1, safety_flag: true }, { 'x-forwarded-for': '5.6.7.8' });
    expect(world.emails).toHaveLength(1);
  });
});

describe('access', () => {
  it('will not hand over a sticker that has an owner', async () => {
    world.user = { ...buyer, id: 'stranger', plan_tier: 'individual' };
    world.records.Sticker = [{ id: 's1', unique_code: 'ABCD2345', owner_id: 'u1' }];
    await claimSticker({ sticker_id: 's1', driver_label: 'Mine' });
    expect(world.records.Sticker[0].owner_id).toBe('u1');
  });

  it('only lets other functions write sales', async () => {
    const sale = { user_id: 'u1', email: buyer.email, plan_tier: 'family' };
    expect((await createOrUpdateSale(sale)).status).toBe(403);
    signIn(); paidSession('family');
    await claimPurchase({ session_id: 'cs_1' });
    const call = world.invoked.find((i) => i.name === 'createOrUpdateSale');
    expect((await createOrUpdateSale(call.args)).status).toBe(200);
  });

  it('shows a public profile only when it is switched on, without private fields', async () => {
    world.records.Sticker = [{ id: 's1', unique_code: 'ABCD2345', owner_id: 'u1', owner_email: buyer.email, public_scorecard: false }];
    expect((await getPublicProfile({ code: 'abcd2345' })).body.sticker).toBeNull();
    world.records.Sticker[0].public_scorecard = true;
    expect(JSON.stringify((await getPublicProfile({ code: 'abcd2345' })).body)).not.toContain(buyer.email);
  });
});
