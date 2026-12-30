import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getDesign } from '@/lib/designs';
import './sticker.css';

// Scanning the sticker on screen opens the live demo.
const DEMO_URL = 'https://app.judgemydriving.com/get-started#try';

// The real sticker artwork with a working QR code in its white box.
export default function StickerArt({ designId, priority = false, decorative = false }) {
  const design = getDesign(designId);
  if (!design) return null;
  return (
    <span className="jmd-sticker">
      <img
        src={design.url}
        alt={decorative ? '' : `${design.label} bumper sticker with a QR code`}
        width="720"
        height="216"
        {...(priority ? { fetchpriority: 'high' } : { loading: 'lazy' })}
      />
      <span className="jmd-sticker-qr" style={{ left: `${design.qrLeft}%` }} aria-hidden="true">
        <QRCodeSVG value={DEMO_URL} size={128} level="M" bgColor="#ffffff" fgColor="#000000" />
      </span>
    </span>
  );
}
