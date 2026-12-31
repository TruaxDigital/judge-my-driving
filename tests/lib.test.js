import { describe, expect, it } from 'vitest';
import { authLink, safeReturnTo } from '@/lib/authReturnTo';
import { DESIGNS, getDesign } from '@/lib/designs';
import { formatPrice, planFromParam } from '@/lib/plans';
import { addressProblem, parseAddress } from '@/lib/shipping';
import { LANDING } from '@/components/landing/content';

const origin = 'https://app.judgemydriving.com';
const back = (value) => safeReturnTo(`?returnTo=${encodeURIComponent(value)}`, origin);

describe('safeReturnTo', () => {
  it('keeps the order through sign-up', () => {
    const link = authLink('/register', '/claim?session_id=cs_1');
    expect(safeReturnTo(link.slice(link.indexOf('?')), origin)).toBe('/claim?session_id=cs_1');
  });
  it.each(['https://evil.test', '//evil.test', '/.//evil.test', '/\\evil.test', 'javascript:alert(1)'])('refuses %s', (value) => {
    expect(back(value)).toBe('/');
  });
  it('drops params that could replace the login token', () => {
    expect(back('/claim?access_token=x&session_id=1')).toBe('/claim?session_id=1');
  });
});

describe('shipping', () => {
  const good = { name: 'Pat', address1: '1 Main St', city: 'Albany', state_code: 'NY', zip: '12207' };
  it('accepts a full address and names what is missing', () => {
    expect(addressProblem(parseAddress(JSON.stringify(good)))).toBeNull();
    expect(addressProblem(parseAddress({ ...good, zip: '122' }))).toMatch(/ZIP/);
    expect(addressProblem(parseAddress('not json'))).toMatch(/name/);
  });
});

describe('plans and designs', () => {
  it('reads both URL forms', () => {
    expect(planFromParam('starter-fleet').id).toBe('starter_fleet');
    expect(planFromParam('nope')).toBeNull();
    expect(formatPrice(1999)).toBe('$1,999');
  });
  it('every landing page starts on a real design', () => {
    expect(DESIGNS).toHaveLength(15);
    for (const page of Object.values(LANDING)) expect(getDesign(page.defaultDesign)).toBeTruthy();
  });
  it('keeps titles and descriptions within search limits', () => {
    for (const { seo } of Object.values(LANDING)) {
      expect(seo.title.length).toBeLessThanOrEqual(60);
      expect(seo.description.length).toBeLessThanOrEqual(155);
    }
  });
});
