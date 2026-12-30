import React, { useEffect, useState } from 'react';
import { LOGO_ON_LIGHT } from '@/components/BrandPage';
import useSEO from '@/hooks/useSEO';
import useStructuredData from '@/hooks/useStructuredData';
import { captureAttribution } from '@/lib/attribution';
import { track } from '@/lib/checkout';
import { getDesign } from '@/lib/designs';
import { formatPrice, PLANS } from '@/lib/plans';
import BumperScene from './BumperScene';
import { HOW_IT_WORKS } from './content';
import FleetLeadForm from './FleetLeadForm';
import OrderBox from './OrderBox';
import RatingDemo from './RatingDemo';
import './landing.css';

const APP = 'https://app.judgemydriving.com';
const DESIGN_KEY = 'jmd_design';

function initialDesign(fallback) {
  const fromUrl = getDesign(new URLSearchParams(window.location.search).get('design'));
  if (fromUrl) return fromUrl.id;
  try {
    return getDesign(sessionStorage.getItem(DESIGN_KEY))?.id || fallback;
  } catch {
    return fallback;
  }
}

export default function LandingPage({ content }) {
  const [designId, setDesignId] = useState(() => initialDesign(content.defaultDesign));
  const plans = PLANS.filter((p) => p.fleet === Boolean(content.fleet));

  useSEO({ ...content.seo, canonical: `${APP}${content.path}` });
  useStructuredData({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: 'Judge My Driving QR bumper sticker',
        description: content.seo.description,
        image: getDesign(content.defaultDesign).url,
        brand: { '@type': 'Brand', name: 'Judge My Driving' },
        offers: plans.map((p) => ({
          '@type': 'Offer',
          name: p.name,
          price: String(p.price),
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: `${APP}${content.path}#order`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: content.faq.map(({ q, a }) => ({
          '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  });

  useEffect(() => {
    captureAttribution();
    track('ViewContent', { content_name: content.path, content_category: content.fleet ? 'B2B' : 'B2C' });
    // The page renders after the browser has already looked for the anchor.
    const target = window.location.hash === '#pricing' ? '#order' : window.location.hash;
    if (/^#[\w-]+$/.test(target)) document.querySelector(target)?.scrollIntoView();
  }, [content]);

  const pickDesign = (id) => {
    setDesignId(id);
    try { sessionStorage.setItem(DESIGN_KEY, id); } catch { /* storage blocked */ }
  };

  return (
    <div className="jmd">
      <a href="#order" className="jmd-skip">Skip to order</a>
      <header className="jmd-nav">
        <div className="jmd-wrap">
          <a href="/get-started"><img src={LOGO_ON_LIGHT} alt="Judge My Driving home" width="158" height="55" /></a>
          <nav aria-label="Main">
            <a href="#how" className="jmd-nav-wide">How it works</a>
            <a href="#faq" className="jmd-nav-wide">Questions</a>
            <a href="/login">Sign in</a>
            <a href="#order" className="jmd-button jmd-button-dark jmd-button-small">Order</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="jmd-hero">
          <div className="jmd-wrap jmd-hero-grid">
            <div>
              <h1>{content.hero.title}</h1>
              <p className="jmd-hero-body">{content.hero.body}</p>
              <div className="jmd-actions">
                <a href="#order" className="jmd-button jmd-button-dark">{content.hero.cta}</a>
                <a href="#try" className="jmd-link">Try a rating first</a>
              </div>
              <p className="jmd-hero-terms">From {formatPrice(plans[0].price)} a year, shipping included. Full refund within 30 days.</p>
            </div>
            <BumperScene designId={designId} vehicle={content.vehicle} />
          </div>
        </section>

        <RatingDemo demo={content.demo} />

        <section className="jmd-how" id="how" aria-labelledby="how-title">
          <div className="jmd-wrap">
            <h2 id="how-title" className="jmd-visually-hidden">How it works</h2>
            <ol>
              {HOW_IT_WORKS.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.body}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="jmd-why" aria-labelledby="why-title">
          <div className="jmd-wrap jmd-why-grid">
            <h2 id="why-title">{content.why.title}</h2>
            <div>
              {content.why.paragraphs.map((p) => <p key={p}>{p}</p>)}
              {content.why.source && (
                <p className="jmd-fine">Source: <a href={content.why.source.href} target="_blank" rel="noopener noreferrer">{content.why.source.label}</a></p>
              )}
              {content.why.links && (
                <ul className="jmd-why-links">
                  {content.why.links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
                </ul>
              )}
            </div>
          </div>
        </section>

        <OrderBox content={content} designId={designId} onDesign={pickDesign} />

        {content.fleet && (
          <section className="jmd-why" id="demo" aria-labelledby="lead-title">
            <div className="jmd-wrap jmd-why-grid">
              <div>
                <h2 id="lead-title">Want to see the dashboard first?</h2>
                <p>Tell us how many vehicles you run. We will walk you through the dashboard and the PDF report on a short call.</p>
              </div>
              <FleetLeadForm />
            </div>
          </section>
        )}

        {content.founder && (
          <section className="jmd-founder">
            <figure className="jmd-wrap">
              <blockquote><p>{content.founder}</p></blockquote>
              <figcaption>Aaron Truax, founder</figcaption>
            </figure>
          </section>
        )}

        <section className="jmd-faq" id="faq" aria-labelledby="faq-title">
          <div className="jmd-wrap jmd-why-grid">
            <div>
              <h2 id="faq-title">Fair questions</h2>
              <p>Something else? Email <a href="mailto:hello@judgemydriving.com">hello@judgemydriving.com</a>.</p>
            </div>
            <div>
              {content.faq.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
      </main>

      <footer className="jmd-footer">
        <div className="jmd-wrap">
          <nav aria-label="Footer">
            <a href="/student-drivers">New drivers</a>
            <a href="/senior-drivers">Older drivers</a>
            <a href="/fleet-drivers">Fleets</a>
            <a href="/partner-signup">Partners</a>
            <a href="/liability">Safety</a>
            <a href="/terms-of-service">Terms and refunds</a>
            <a href="/privacy">Privacy</a>
          </nav>
          <p>&copy; {new Date().getFullYear()} Judge My Driving</p>
        </div>
      </footer>
    </div>
  );
}
