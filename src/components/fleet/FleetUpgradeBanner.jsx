import React from 'react';
import { CheckCircle, Truck } from 'lucide-react';

const FEATURES = [
  'Group vehicles by route, team, or department',
  'Assign a named driver to each sticker',
  'Watch safety concerns across every vehicle',
  'Turn vehicles on or off in bulk',
  'Reports for each group',
];

// Shown to accounts without a fleet plan.
export default function FleetUpgradeBanner() {
  return (
    <div className="max-w-lg mx-auto py-16 space-y-8 text-center">
      <Truck className="w-12 h-12 text-primary mx-auto" aria-hidden="true" />
      <div className="space-y-3">
        <h1 className="text-3xl font-bold text-foreground">Fleet tools</h1>
        <p className="text-muted-foreground">Run every vehicle, driver, and rating from one place. Included with fleet plans.</p>
      </div>
      <ul className="bg-card border border-border rounded-2xl p-6 text-left space-y-3">
        {FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm text-foreground">
            <CheckCircle className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            {f}
          </li>
        ))}
      </ul>
      <a href="/fleet-drivers#order" className="flex w-full h-12 items-center justify-center rounded-xl font-semibold bg-primary text-primary-foreground hover:bg-primary/90">See fleet plans</a>
    </div>
  );
}
