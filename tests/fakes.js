// In-memory stand-ins for the Base44 SDK and Stripe, enough to run the backend
// functions as they are.
import { webcrypto } from 'node:crypto';

export const world = {};

export function reset() {
  Object.assign(world, {
    records: {}, user: null, invoked: [], emails: [], sessions: {}, subscriptions: {}, created: [],
    promotionCodes: {}, moderation: () => ({ severity: 'ok' }), env: { STRIPE_SECRET_KEY: 'sk_test_fake' },
  });
}
reset();

let nextId = 1;
const table = (name) => (world.records[name] ||= []);
const entity = (name) => ({
  filter: async (query = {}) => table(name).filter((r) => Object.entries(query).every(([k, v]) => r[k] === v)).map((r) => ({ ...r })),
  list: async () => table(name).map((r) => ({ ...r })),
  create: async (data) => {
    const row = { id: `${name}_${nextId++}`, updated_date: new Date().toISOString(), created_date: new Date().toISOString(), ...data };
    table(name).push(row);
    return { ...row };
  },
  update: async (id, change) => {
    const row = table(name).find((r) => r.id === id);
    if (!row) throw new Error(`${name} ${id} not found`);
    return { ...Object.assign(row, change, { updated_date: new Date().toISOString() }) };
  },
});
const entities = new Proxy({}, { get: (_, name) => entity(name) });

export const createClientFromRequest = () => ({
  auth: { me: async () => world.user },
  entities,
  asServiceRole: {
    entities,
    functions: { invoke: async (name, args) => { world.invoked.push({ name, args }); return { data: {} }; } },
    integrations: { Core: {
      SendEmail: async (email) => { world.emails.push(email); },
      InvokeLLM: async () => world.moderation(),
    } },
  },
});

export default class Stripe {
  checkout = { sessions: {
    retrieve: async (id) => {
      if (!world.sessions[id]) throw new Error('No such session');
      return world.sessions[id];
    },
    create: async (params) => {
      world.created.push(params);
      return { id: 'cs_new', url: 'https://checkout.stripe.test/cs_new', currency: 'usd', amount_total: 4900 };
    },
  } };
  subscriptions = { retrieve: async (id) => world.subscriptions[id] };
  promotionCodes = { list: async ({ code }) => ({ data: world.promotionCodes[code] ? [{ id: world.promotionCodes[code] }] : [] }) };
}

// Loads a function file and returns a caller for it.
export async function load(name) {
  let handler;
  globalThis.crypto ||= webcrypto;
  globalThis.Deno = { env: { get: (key) => world.env[key] }, serve: (fn) => { handler = fn; } };
  await import(`../base44/functions/${name}/entry.ts`);
  return async (body, headers = {}) => {
    const res = await handler(new Request('https://app.test/fn', { method: 'POST', headers, body: JSON.stringify(body) }));
    return { status: res.status, body: await res.json() };
  };
}
