export const EMPTY_ADDRESS = {
  name: '', address1: '', address2: '', city: '', state_code: '', zip: '', country_code: 'US',
};

export const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS',
  'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC',
  'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

// User.shipping_address is a JSON string written at checkout.
export function parseAddress(value) {
  try {
    const saved = typeof value === 'string' ? JSON.parse(value) : value;
    return { ...EMPTY_ADDRESS, ...saved };
  } catch {
    return { ...EMPTY_ADDRESS };
  }
}

export function addressProblem(address) {
  if (!address.name.trim()) return 'Enter the name for the label.';
  if (!address.address1.trim()) return 'Enter a street address.';
  if (!address.city.trim()) return 'Enter a city.';
  if (!US_STATES.includes(address.state_code)) return 'Pick a state.';
  if (!/^\d{5}(-\d{4})?$/.test(address.zip.trim())) return 'Enter a 5-digit ZIP code.';
  return null;
}
