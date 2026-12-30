import React, { useState } from 'react';
import { startCheckout } from '@/lib/checkout';
import { captureAttribution } from '@/lib/attribution';
import { DESIGNS } from '@/lib/designs';
import { formatPrice, PLANS } from '@/lib/plans';
import StickerArt from './StickerArt';

// Design, plan and payment in one place. The design travels through Stripe, so
// it is already chosen when the buyer confirms shipping.
export default function OrderBox({ content, designId, onDesign }) {
  const plans = PLANS.filter((p) => p.fleet === Boolean(content.fleet));
  const [planId, setPlanId] = useState(content.defaultPlan || plans[0].id);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const canceled = new URLSearchParams(window.location.search).get('checkout') === 'canceled';
  const { discount } = captureAttribution();

  const own = DESIGNS.filter((d) => d.audience === content.audience || (!content.audience && ['tell_my_mom', 'student_driver', 'still_got_it', 'rate_this_driver', 'tell_my_dad', 'tell_my_kids'].includes(d.id)));
  const visible = showAll ? DESIGNS : own.some((d) => d.id === designId) ? own : [DESIGNS.find((d) => d.id === designId), ...own];
  const plan = plans.find((p) => p.id === planId);

  const pay = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setError(await startCheckout(plan.id, { designId }));
    setLoading(false);
  };

  return (
    <section className="jmd-order" id="order" aria-labelledby="order-title">
      <form className="jmd-wrap" onSubmit={pay}>
        <div className="jmd-section-head">
          <h2 id="order-title">{content.orderTitle}</h2>
          {canceled && <p role="status" className="jmd-notice">You left checkout, so nothing was charged. Your picks are still here.</p>}
        </div>
        <div className="jmd-order-grid">
          <fieldset className="jmd-designs">
            <legend>Pick a design</legend>
            <div className="jmd-designs-grid">
              {visible.map((d) => (
                <label key={d.id} className="jmd-design">
                  <input type="radio" name="design" value={d.id} checked={designId === d.id} onChange={() => onDesign(d.id)} />
                  <StickerArt designId={d.id} />
                </label>
              ))}
            </div>
            {!showAll && (
              <button type="button" className="jmd-link" onClick={() => setShowAll(true)}>See all {DESIGNS.length} designs</button>
            )}
            <p className="jmd-fine">
              {plan.stickers > 1 ? 'You can pick a different design for each sticker after you pay.' : 'You can change your mind until it prints.'}
            </p>
          </fieldset>

          <div className="jmd-summary">
            <StickerArt designId={designId} />
            <fieldset className="jmd-plans">
              <legend>Pick a plan</legend>
              {plans.map((p) => (
                <label key={p.id} className="jmd-plan">
                  <input type="radio" name="plan" value={p.id} checked={planId === p.id} onChange={() => setPlanId(p.id)} />
                  <span className="jmd-plan-name">{p.name}<small>{p.summary}</small></span>
                  <span className="jmd-plan-price">{formatPrice(p.price)}<small>a year</small></span>
                </label>
              ))}
            </fieldset>
            <ul className="jmd-ticks">
              {plan.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
            <button type="submit" className="jmd-button jmd-button-wide" disabled={loading}>
              {loading ? 'Opening secure checkout' : `Order for ${formatPrice(plan.price)}`}
            </button>
            {error && <p role="alert" className="jmd-error">{error}</p>}
            <p className="jmd-fine">
              Shipping included. Full refund within 30 days. Renews yearly at {formatPrice(plan.price)} until you cancel. Payment by Stripe.
              {discount ? ` Code ${discount} is checked at payment.` : ' Have a code? Add it on the next page.'}
            </p>
          </div>
        </div>
      </form>
    </section>
  );
}
