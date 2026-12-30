// Where the visitor came from, kept for the browser session so a partner link
// or discount survives moving between pages before checkout.

const KEY = 'jmd_attribution';
const PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref', 'discount'];

function read() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function captureAttribution(search = window.location.search) {
  const params = new URLSearchParams(search);
  const next = read();
  let changed = false;
  for (const key of PARAMS) {
    const value = params.get(key)?.trim();
    if (value) {
      next[key] = value.slice(0, 200);
      changed = true;
    }
  }
  if (changed) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage can be blocked. The current page's params still apply.
    }
  }
  return next;
}

const readCookie = (name) => document.cookie
  .split('; ')
  .find((row) => row.startsWith(`${name}=`))
  ?.slice(name.length + 1);

// Fields the checkout functions understand.
export function checkoutAttribution() {
  const { discount, ...rest } = captureAttribution();
  const fields = { ...rest };
  // Partner links use ?ref=CODE. The server ignores codes that match nobody.
  if (rest.ref) fields.ref_code = rest.ref;
  if (discount) fields.discount_code = discount;
  const fbp = readCookie('_fbp');
  const fbc = readCookie('_fbc');
  if (fbp) fields.fbp = fbp;
  if (fbc) fields.fbc = fbc;
  return fields;
}
