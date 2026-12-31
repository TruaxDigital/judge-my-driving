import React, { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import BrandPage, { Busy } from '@/components/BrandPage';
import useSEO from '@/hooks/useSEO';
import { authLink } from '@/lib/authReturnTo';
import { trackPurchase } from '@/lib/checkout';
import { getPlan } from '@/lib/plans';

// Stripe sends every buyer here, on /claim or /welcome:
//   guest:     create a login, then claimPurchase attaches the plan to it
//   signed in: the webhook provisions the plan, so wait for it to land
//
// session_id stays in the URL through sign-up, so the login email does not
// have to match the email used to pay.

const SESSION_KEY = 'jmd_checkout_session';
const STICKERS_URL = '/Stickers?setup=1';
const SUPPORT = 'hello@judgemydriving.com';

function currentSessionId() {
  const fromUrl = new URLSearchParams(window.location.search).get('session_id');
  try {
    if (fromUrl) localStorage.setItem(SESSION_KEY, fromUrl);
    return fromUrl || localStorage.getItem(SESSION_KEY);
  } catch {
    return fromUrl;
  }
}

const forgetSession = () => {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* storage blocked */ }
};

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function waitForPlan(planTier) {
  for (let i = 0; i < 10; i++) {
    const user = await base44.auth.me();
    if (user?.plan_tier === planTier) return true;
    await wait(1500);
  }
  return false;
}

export default function Claim() {
  useSEO({ title: 'Your order | Judge My Driving', description: 'Finish setting up your Judge My Driving sticker.', robots: 'noindex' });

  const [status, setStatus] = useState('loading');
  const [order, setOrder] = useState(null);
  const [email, setEmail] = useState('');
  const started = useRef(false);

  const run = useCallback(async () => {
    setStatus('loading');
    const sessionId = currentSessionId();

    let session = null;
    if (sessionId) {
      try {
        session = (await base44.functions.invoke('getStripeSession', { session_id: sessionId })).data;
      } catch (err) {
        console.error('Order lookup failed:', err);
      }
      if (session?.status === 'complete') {
        setOrder(session);
        trackPurchase(sessionId, { amount: (session.amount_total || 0) / 100, planName: session.plan_name });
      }
    }

    if (!await base44.auth.isAuthenticated()) {
      setStatus(session?.status === 'complete' || !sessionId ? 'signed_out' : 'not_found');
      return;
    }

    setStatus('claiming');
    try {
      const user = await base44.auth.me();
      setEmail(user?.email || '');
      if (session?.status === 'complete' && !session.is_guest_purchase) {
        const ready = await waitForPlan(session.plan_tier);
        forgetSession();
        if (ready) window.location.assign(STICKERS_URL);
        else setStatus('slow');
        return;
      }
      const { data } = await base44.functions.invoke('claimPurchase', { session_id: sessionId || undefined });
      if (data?.claimed) {
        forgetSession();
        window.location.assign(STICKERS_URL);
      } else {
        setStatus(data?.reason === 'claimed_by_other' ? 'taken' : 'not_found');
      }
    } catch (err) {
      console.error('Claim failed:', err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
  }, [run]);

  const many = (getPlan(order?.plan_tier)?.stickers || 1) > 1;
  const sessionId = currentSessionId();
  const returnTo = sessionId ? `/claim?session_id=${encodeURIComponent(sessionId)}` : '/claim';

  return (
    <BrandPage>
      {status === 'loading' && <Busy>Checking your order</Busy>}
      {status === 'claiming' && <Busy>Setting up your account</Busy>}

      {status === 'signed_out' && (
        <>
          <h1>{order ? 'Paid. Now tell us where to send the ratings.' : 'Sign in to finish your order'}</h1>
          <p>
            {order
              ? `Create a login and your ${order.plan_name} plan is ready. Next you confirm the design and address, and we print your sticker${many ? 's' : ''}.`
              : 'Use the email you paid with, or open the link in the email we sent after you paid.'}
          </p>
          <a className="jmd-button" href={authLink('/register', returnTo)}>Create my login</a>
          <p className="jmd-fine">Already have one? <a href={authLink('/login', returnTo)}>Sign in</a></p>
          {order && <p className="jmd-fine">In a hurry? We also emailed this link to {order.customer_email}, so you can finish later.</p>}
        </>
      )}

      {status === 'slow' && (
        <>
          <h1>Your payment went through</h1>
          <p>Your plan is taking longer than usual to switch on. Give it a minute, then check again.</p>
          <button type="button" className="jmd-button" onClick={run}>Check again</button>
          <p className="jmd-fine">Still stuck? Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.</p>
        </>
      )}

      {status === 'not_found' && (
        <>
          <h1>We can't find that order</h1>
          <p>
            {email ? `Nothing unclaimed was paid for with ${email}. ` : ''}
            Open the link in the email we sent after you paid. It works with any login.
          </p>
          <button type="button" className="jmd-button" onClick={run}>Check again</button>
          <p className="jmd-fine">No email? Write to <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a> and we will sort it out.</p>
        </>
      )}

      {status === 'taken' && (
        <>
          <h1>This order is already set up</h1>
          <p>It belongs to a different login than {email}. Sign in with that one to see your stickers.</p>
          <button type="button" className="jmd-button" onClick={() => base44.auth.logout(authLink('/login', '/Stickers'))}>Switch login</button>
          <p className="jmd-fine">Not you? Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.</p>
        </>
      )}

      {status === 'error' && (
        <>
          <h1>Your payment is safe, but setup did not finish</h1>
          <p>Try again. If it fails twice, email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a> and we will finish it for you.</p>
          <button type="button" className="jmd-button" onClick={run}>Try again</button>
        </>
      )}
    </BrandPage>
  );
}
