import React from 'react';
import '@/components/landing/landing.css';

export const LOGO_ON_LIGHT = 'https://cdn.jsdelivr.net/gh/TruaxDigital/judge-my-driving@d29729a262739c008d997bd793d1f8f2d5f1d08d/judge-my-driving-horizontal-logo-white.svg';

// Plain branded shell for the short pages around payment: checkout and claim.
export default function BrandPage({ children }) {
  return (
    <div className="jmd jmd-shell">
      <a href="/get-started" className="jmd-shell-logo">
        <img src={LOGO_ON_LIGHT} alt="Judge My Driving home" width="190" height="66" />
      </a>
      <main className="jmd-shell-card">{children}</main>
    </div>
  );
}

export function Busy({ children }) {
  return (
    <div role="status" className="jmd-busy">
      <span className="jmd-spinner" aria-hidden="true" />
      {children}
    </div>
  );
}
