import React from 'react';
import StickerArt from './StickerArt';

// Back of a car or van, drawn in the same flat style as the sticker art.
const Van = () => (
  <>
    <rect x="58" y="14" width="524" height="346" rx="30" fill="#fff" stroke="#2b2b2b" strokeWidth="8" />
    <rect x="96" y="44" width="208" height="92" rx="12" fill="#2b2b2b" />
    <rect x="336" y="44" width="208" height="92" rx="12" fill="#2b2b2b" />
    <path d="M150 44h50l-34 92h-50Z M390 44h50l-34 92h-50Z" fill="#4a4a4a" />
    <path d="M320 18v284" stroke="#2b2b2b" strokeWidth="6" />
    <path d="M62 300h516v30c0 16-12 30-28 30H90c-16 0-28-14-28-30Z" fill="#2b2b2b" />
    <rect x="70" y="160" width="36" height="70" rx="10" fill="#e5342b" stroke="#2b2b2b" strokeWidth="6" />
    <rect x="534" y="160" width="36" height="70" rx="10" fill="#e5342b" stroke="#2b2b2b" strokeWidth="6" />
  </>
);

const Car = () => (
  <>
    <path d="M150 24h340c18 0 30 10 36 26l34 92H80l34-92c6-16 18-26 36-26Z" fill="#fff" stroke="#2b2b2b" strokeWidth="8" />
    <path d="M168 46h304c10 0 17 5 20 14l24 72H124l24-72c3-9 10-14 20-14Z" fill="#2b2b2b" />
    <path d="M200 46h64l-36 86h-66Z" fill="#4a4a4a" />
    <rect x="40" y="138" width="560" height="222" rx="38" fill="#fff" stroke="#2b2b2b" strokeWidth="8" />
    <path d="M44 306h552v18c0 20-16 36-36 36H80c-20 0-36-16-36-36Z" fill="#2b2b2b" />
    <rect x="56" y="160" width="62" height="44" rx="12" fill="#e5342b" stroke="#2b2b2b" strokeWidth="6" />
    <rect x="522" y="160" width="62" height="44" rx="12" fill="#e5342b" stroke="#2b2b2b" strokeWidth="6" />
  </>
);

export default function BumperScene({ designId, vehicle }) {
  return (
    <div className="jmd-bumper">
      <svg viewBox="0 0 640 430" aria-hidden="true" focusable="false">
        <ellipse cx="320" cy="408" rx="290" ry="16" fill="#2b2b2b" opacity=".18" />
        <rect x="70" y="330" width="86" height="76" rx="16" fill="#2b2b2b" />
        <rect x="484" y="330" width="86" height="76" rx="16" fill="#2b2b2b" />
        {vehicle === 'van' ? <Van /> : <Car />}
        <rect x="262" y="318" width="116" height="30" rx="5" fill="#fff" />
        <text x="320" y="340" textAnchor="middle" fontFamily="Roboto Slab, serif" fontWeight="700" fontSize="20" fill="#2b2b2b">HOWS MY</text>
      </svg>
      <div className="jmd-bumper-sticker"><StickerArt designId={designId} priority /></div>
    </div>
  );
}
