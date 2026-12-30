import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/checkout';

const SIZES = ['1-9 vehicles', '10-24 vehicles', '25-49 vehicles', '50+ vehicles'];
const EMPTY = { name: '', email: '', company: '', fleetSize: '', phone: '' };

export default function FleetLeadForm() {
  const [form, setForm] = useState(EMPTY);
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);
  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setState('sending');
    const [firstName, ...rest] = form.name.trim().split(/\s+/);
    try {
      const { data } = await base44.functions.invoke('submitEnterpriseLead', {
        firstName,
        lastName: rest.join(' '),
        email: form.email.trim(),
        company: form.company.trim(),
        fleetSize: form.fleetSize,
        phone: form.phone.trim(),
        inquiryType: 'demo',
        planContext: 'Fleet Landing Page',
      });
      if (!data?.success) throw new Error(data?.error);
      track('Lead', { content_category: 'B2B' });
      setState('sent');
    } catch (err) {
      console.error('Lead form failed:', err);
      setState('idle');
      setError(err?.response?.data?.error || 'That did not send. Try again, or email hello@judgemydriving.com.');
    }
  };

  if (state === 'sent') {
    return (
      <div role="status" className="jmd-lead">
        <h3>Got it, {form.name.trim().split(/\s+/)[0]}.</h3>
        <p>We will reply to {form.email} within one business day.</p>
      </div>
    );
  }

  return (
    <form className="jmd-lead" onSubmit={submit}>
      <label>Your name<input required autoComplete="name" value={form.name} onChange={set('name')} /></label>
      <label>Work email<input required type="email" autoComplete="email" value={form.email} onChange={set('email')} /></label>
      <label>Company<input required autoComplete="organization" value={form.company} onChange={set('company')} /></label>
      <label>Vehicles
        <select required value={form.fleetSize} onChange={set('fleetSize')}>
          <option value="">Pick a range</option>
          {SIZES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>Phone (optional)<input type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} /></label>
      <button type="submit" className="jmd-button" disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : 'Request a walkthrough'}</button>
      {error && <p role="alert" className="jmd-error">{error}</p>}
    </form>
  );
}
