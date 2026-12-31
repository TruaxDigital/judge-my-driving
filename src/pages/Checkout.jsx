import React, { useEffect, useRef, useState } from 'react';
import BrandPage, { Busy } from '@/components/BrandPage';
import { startCheckout } from '@/lib/checkout';
import { captureAttribution } from '@/lib/attribution';
import { getDesign } from '@/lib/designs';
import { planFromParam } from '@/lib/plans';

// Deep link used by judgemydriving.com, emails and ads:
// /checkout?plan=family&design=tell_my_mom&ref=pricing&discount=CODE
export default function Checkout() {
  const [error, setError] = useState(null);
  const started = useRef(false);

  const run = async () => {
    setError(null);
    const params = new URLSearchParams(window.location.search);
    const plan = planFromParam(params.get('plan'));
    if (!plan) {
      window.location.replace('/get-started#order');
      return;
    }
    captureAttribution();
    setError(await startCheckout(plan.id, { designId: getDesign(params.get('design'))?.id }));
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
  }, []);

  return (
    <BrandPage>
      {error ? (
        <>
          <h1>Checkout did not open</h1>
          <p role="alert">{error}</p>
          <button type="button" className="jmd-button" onClick={run}>Try again</button>
          <p className="jmd-fine"><a href="/get-started#order">Back to plans</a></p>
        </>
      ) : (
        <Busy>Opening secure checkout</Busy>
      )}
    </BrandPage>
  );
}
