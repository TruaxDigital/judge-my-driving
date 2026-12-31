import React from 'react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';

// Discount shown to people who just rated someone. Set `code` to a promotion
// code only once it is live in Stripe, or the page promises money off that
// checkout will not give. For example: { code: 'DRIVE20', label: '20% off' }
const SCAN_OFFER = { code: null, label: null };

export default function SalesBox({ rating, sticker }) {
  const discountCode = SCAN_OFFER.code;
  const params = new URLSearchParams({ utm_source: 'sticker', utm_medium: 'scan', utm_campaign: 'thank_you' });
  if (discountCode) params.set('discount', discountCode);
  const href = `/get-started?${params}`;

  const handleClick = () => {
    // Track CTA click with full sticker context for conversion analysis
    base44.analytics.track({
      eventName: 'post_feedback_purchase_click',
      properties: {
        discount_code: discountCode || null,
        rating: rating || null,
        sticker_id: sticker?.id || null,
        sticker_code: sticker?.unique_code || null,
        design_id: sticker?.design_id || null,
      },
    });

    // Also write a ScanEvent record for server-side K-factor / conversion tracking
    if (sticker?.id) {
      base44.functions.invoke('recordStickerScan', {
        event_type: 'cta_click',
        sticker_id: sticker.id,
        sticker_code: sticker.unique_code,
        design_id: sticker.design_id || null,
        rating_given: rating || null,
        discount_code: discountCode || null,
      }).catch(() => {});
    }
  };

  return (
    <div className="bg-zinc-800/60 border border-zinc-700 rounded-2xl p-6 space-y-4">
      <p className="text-white font-semibold text-lg">Who do you wonder about on the road?</p>
      <p className="text-zinc-300 text-sm">
        Put a sticker on their car and get an email like the one you just sent.
        {discountCode && <> Thanks for rating: take <strong className="text-primary">{SCAN_OFFER.label}</strong> your first year.</>}
      </p>
      <a href={href} onClick={handleClick} className="block mt-6">
        <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl h-12">
          See the stickers, from $49 a year
        </Button>
      </a>
    </div>
  );
}