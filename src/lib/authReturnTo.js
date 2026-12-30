// Shared by the auth pages and by anything that sends a visitor to sign in and
// wants them back afterwards. Keep the redirect validation in one place: it is
// security-sensitive and easy to drift.

// app-params.js copies these from the URL into localStorage before the SDK
// starts, so a crafted return link could otherwise repoint the app or replace
// the fresh token.
const BOOTSTRAP_PARAMS = ['access_token', 'clear_access_token', 'app_id', 'app_base_url', 'functions_version', 'from_url'];

// Resolve ?returnTo= (or the older ?next=) to a safe same-origin path, else "/".
//
// The same-origin check alone is not enough: a value like /.//evil.com or
// /\evil.com parses same-origin but normalizes to a protocol-relative
// //evil.com when assigned to location.href. So the resolved path must have
// exactly one leading slash and no backslash.
export function safeReturnTo(search = window.location.search, origin = window.location.origin) {
  const params = new URLSearchParams(search);
  const raw = params.get('returnTo') || params.get('next');
  if (!raw) return '/';
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin) return '/';
    for (const p of BOOTSTRAP_PARAMS) url.searchParams.delete(p);
    const path = url.pathname + url.search;
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return '/';
    return path;
  } catch {
    return '/';
  }
}

// Build a link to an auth page that comes back to `path`.
export function authLink(page, path) {
  return path && path !== '/' ? `${page}?returnTo=${encodeURIComponent(path)}` : page;
}
