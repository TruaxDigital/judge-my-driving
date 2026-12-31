import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getDesign } from '@/lib/designs';
import { addressProblem, parseAddress, US_STATES } from '@/lib/shipping';
import StickerArt from '@/components/landing/StickerArt';
import StickerDesignPicker from './StickerDesignPicker';

const plural = (n) => `${n} sticker${n === 1 ? '' : 's'}`;

async function orderSticker(item, address) {
  await base44.entities.Sticker.update(item.id, {
    driver_label: item.label.trim() || 'My vehicle',
    design_id: item.design,
    status: 'active',
  });
  try {
    const { data } = await base44.functions.invoke('sendToPrintful', { sticker_id: item.id, shipping_address: address });
    if (!data?.success) throw new Error(data?.error || 'The printer did not accept the order.');
  } catch (err) {
    // 409: this sticker was already ordered, so there is nothing left to do.
    if (err?.response?.status !== 409) throw err;
  }
}

// Turns paid-for stickers into a print order: design and name for each one,
// one address for all of them. Mount it fresh each time it opens.
export default function StickerSetupDialog({ stickers, user, onClose, onOrdered }) {
  const [step, setStep] = useState('stickers');
  const [items, setItems] = useState(() => stickers.map((s) => ({
    id: s.id,
    code: s.unique_code,
    label: s.driver_label || '',
    design: getDesign(s.design_id)?.id || null,
    included: true,
    ordered: false,
    error: null,
  })));
  const [picking, setPicking] = useState(() => (getDesign(stickers[0]?.design_id) ? null : stickers[0]?.id));
  const [address, setAddress] = useState(() => parseAddress(user?.shipping_address));
  const [problem, setProblem] = useState(null);
  const [ordering, setOrdering] = useState(false);

  const patch = (id, change) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...change } : i)));
  const setField = (field) => (e) => setAddress((prev) => ({ ...prev, [field]: e.target.value }));
  const chosen = items.filter((i) => i.included && !i.ordered);
  const done = items.some((i) => i.ordered) && chosen.length === 0;

  const pickDesign = (id, design) => {
    patch(id, { design });
    setPicking(null);
    setProblem(null);
  };

  const toShipping = () => {
    if (chosen.length === 0) return setProblem('Select at least one sticker to ship.');
    const missing = chosen.find((i) => !i.design);
    if (missing) {
      setPicking(missing.id);
      return setProblem('Pick a design for every sticker you want shipped now.');
    }
    setProblem(null);
    setStep('shipping');
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    const bad = addressProblem(address);
    if (bad) return setProblem(bad);
    setProblem(null);
    setOrdering(true);
    const clean = { ...address, zip: address.zip.trim() };
    base44.auth.updateMe({ shipping_address: JSON.stringify(clean) }).catch(() => {});

    let failed = 0;
    for (const item of chosen) {
      try {
        await orderSticker(item, clean);
        patch(item.id, { ordered: true, error: null });
      } catch (err) {
        failed += 1;
        console.error('Sticker order failed:', err);
        patch(item.id, { error: err?.response?.data?.error || err.message });
      }
    }
    if (failed > 0) {
      setProblem(`${plural(failed)} did not go through. Check the address, then order again. You won't be charged or sent duplicates.`);
    }
    setOrdering(false);
    onOrdered();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !ordering) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        {done ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" aria-hidden="true" />
            <DialogTitle className="text-2xl">{plural(items.filter((i) => i.ordered).length)} on the way to print</DialogTitle>
            <DialogDescription className="text-base max-w-md mx-auto">
              Printing and shipping usually takes 3 to 5 business days. When it arrives, stick it on the back of the car, then scan it once to see what other drivers see.
            </DialogDescription>
            <Button onClick={onClose} className="rounded-xl">Done</Button>
          </div>
        ) : step === 'stickers' ? (
          <>
            <DialogHeader>
              <DialogTitle>{items.length > 1 ? 'Set up your stickers' : 'Set up your sticker'}</DialogTitle>
              <DialogDescription>Pick a design and say who drives the car. The name shows on your alerts.</DialogDescription>
            </DialogHeader>
            <ul className="space-y-4">
              {items.filter((i) => !i.ordered).map((item, index) => {
                const design = getDesign(item.design);
                return (
                  <li key={item.id} className="border border-border rounded-xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row gap-4">
                      <div className="sm:w-56 shrink-0">
                        {design
                          ? <StickerArt designId={design.id} />
                          : <div className="aspect-[10/3] rounded border-2 border-dashed border-border flex items-center justify-center text-sm text-muted-foreground">No design yet</div>}
                        <Button type="button" variant="link" size="sm" className="px-0 text-foreground underline" onClick={() => setPicking(picking === item.id ? null : item.id)}>
                          {picking === item.id ? 'Close designs' : design ? 'Change design' : 'Choose a design'}
                        </Button>
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <Label htmlFor={`label-${item.id}`}>Who drives it?</Label>
                        <Input
                          id={`label-${item.id}`}
                          placeholder={index === 0 ? "For example: Maya's Civic" : 'Driver or vehicle'}
                          value={item.label}
                          onChange={(e) => patch(item.id, { label: e.target.value })}
                        />
                        {items.length > 1 && (
                          <label className="flex items-center gap-2 text-sm text-muted-foreground pt-1">
                            <input type="checkbox" checked={item.included} onChange={(e) => patch(item.id, { included: e.target.checked })} />
                            Ship this one now
                          </label>
                        )}
                      </div>
                    </div>
                    {picking === item.id && <StickerDesignPicker value={item.design} onChange={(id) => pickDesign(item.id, id)} />}
                    {index === 0 && design && items.length > 1 && items.some((i) => i.design !== item.design) && (
                      <Button type="button" variant="outline" size="sm" onClick={() => setItems((prev) => prev.map((i) => ({ ...i, design: item.design })))}>
                        Use this design on all {items.length}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
            {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
            <DialogFooter>
              <Button onClick={toShipping} className="rounded-xl">Continue to shipping</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={placeOrder} noValidate className="space-y-4">
            <DialogHeader>
              <DialogTitle>Where should we send {chosen.length === 1 ? 'it' : 'them'}?</DialogTitle>
              <DialogDescription>Shipping is included. We ship inside the United States.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-6 gap-3">
              <div className="col-span-6 space-y-1.5">
                <Label htmlFor="ship-name">Full name</Label>
                <Input id="ship-name" autoComplete="shipping name" value={address.name} onChange={setField('name')} />
              </div>
              <div className="col-span-6 space-y-1.5">
                <Label htmlFor="ship-line1">Street address</Label>
                <Input id="ship-line1" autoComplete="shipping address-line1" value={address.address1} onChange={setField('address1')} />
              </div>
              <div className="col-span-6 space-y-1.5">
                <Label htmlFor="ship-line2">Apartment or suite (optional)</Label>
                <Input id="ship-line2" autoComplete="shipping address-line2" value={address.address2} onChange={setField('address2')} />
              </div>
              <div className="col-span-6 sm:col-span-3 space-y-1.5">
                <Label htmlFor="ship-city">City</Label>
                <Input id="ship-city" autoComplete="shipping address-level2" value={address.city} onChange={setField('city')} />
              </div>
              <div className="col-span-3 sm:col-span-1 space-y-1.5">
                <Label htmlFor="ship-state">State</Label>
                <select
                  id="ship-state"
                  autoComplete="shipping address-level1"
                  value={address.state_code}
                  onChange={setField('state_code')}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="">Pick</option>
                  {US_STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="col-span-3 sm:col-span-2 space-y-1.5">
                <Label htmlFor="ship-zip">ZIP code</Label>
                <Input id="ship-zip" autoComplete="shipping postal-code" inputMode="numeric" value={address.zip} onChange={setField('zip')} />
              </div>
            </div>
            {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={ordering} onClick={() => setStep('stickers')}>Back</Button>
              <Button type="submit" disabled={ordering} className="rounded-xl">
                {ordering && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                {ordering ? 'Sending to print' : `Print and ship ${plural(chosen.length)}`}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
