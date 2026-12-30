// Request Inspector, server side.
//
// Every call your server makes to an outside API goes through trace.fetch(),
// so the Request Inspector can show it. Every reply your server sends back goes
// through trace.send(), which attaches the record of those calls to the reply.
//
// Keys are never written into the record. Any value from an environment
// variable whose name ends in _KEY, _TOKEN or _SECRET is replaced with
// "••••" plus its last 4 characters wherever it appears.
//
//   import { startTrace } from '../lib/trace.js';
//
//   export async function GET(request) {
//     const trace = startTrace(request);
//     const res = await trace.fetch(`https://api.example.com/x?key=${process.env.EXAMPLE_KEY}`, {
//       api: 'Example API',
//     });
//     const data = await res.json();
//     return trace.send({ title: data.title });
//   }

import { createHash } from 'node:crypto';

const SECRET_NAME = /(_KEY|_TOKEN|_SECRET)$/;
const MAX_EXCERPT = 400;
const MAX_HEADER = 7000;

// Names the hosting platform sets for itself, which aren't your keys.
const PLATFORM = /^(VERCEL_|AWS_|NOW_|TURBO_|NX_)/;

// Every key your server holds: [{ name, value }].
// Locally, only the keys from your .env.local file count (dev.js lists them), so
// other keys set on your computer stay out of it. Online, it's your project's
// Environment Variables whose names end in _KEY, _TOKEN or _SECRET.
export function secrets() {
  const local = process.env.__LOCAL_ENV_NAMES;
  const names = local !== undefined ? local.split(',').filter(Boolean) : Object.keys(process.env);
  return names
    .filter((name) => SECRET_NAME.test(name) && !PLATFORM.test(name))
    .map((name) => ({ name, value: process.env[name] }))
    .filter(({ value }) => typeof value === 'string' && value.length >= 6);
}

export function mask(value) {
  return '••••' + String(value).slice(-4);
}

export function fingerprint(value) {
  return createHash('sha256').update(String(value)).digest('hex').slice(0, 8);
}

// Replace every secret value (as written, or URL-encoded) in some text.
export function redact(text) {
  let out = String(text ?? '');
  for (const { value } of secrets()) {
    for (const form of new Set([value, encodeURIComponent(value)])) {
      out = out.split(form).join(mask(value));
    }
  }
  return out;
}

// Where a secret travels in an outgoing request: "query api_key", "header x-goog-api-key".
function keyPlaces(url, headers) {
  const places = [];
  for (const { name, value } of secrets()) {
    const u = new URL(url);
    for (const [param, v] of u.searchParams) if (v.includes(value)) places.push({ key: name, where: `query parameter ${param}` });
    if (u.pathname.includes(value) || u.pathname.includes(encodeURIComponent(value))) places.push({ key: name, where: 'URL path' });
    for (const [h, v] of Object.entries(headers)) if (String(v).includes(value)) places.push({ key: name, where: `header ${h}` });
  }
  return places;
}

function headersToObject(h) {
  if (!h) return {};
  if (typeof h.entries === 'function') return Object.fromEntries(h.entries());
  return { ...h };
}

function quotaFrom(headers) {
  const quota = {};
  for (const [k, v] of headers.entries()) {
    if (/rate-?limit|quota|remaining/i.test(k)) quota[k] = v;
  }
  return Object.keys(quota).length ? quota : undefined;
}

// How many separate values (numbers, words, true/false) a JSON reply holds.
function countValues(v) {
  if (v === null || typeof v !== 'object') return 1;
  let n = 0;
  for (const x of Object.values(v)) n += countValues(x);
  return n;
}

// Names of the keys whose value appears anywhere in some text.
function keysIn(text) {
  return secrets()
    .filter(({ value }) => text.includes(value) || text.includes(encodeURIComponent(value)))
    .map(({ name }) => name);
}

function isText(type) {
  return /json|text|xml|javascript|html/i.test(type || '');
}

export function startTrace(request) {
  const calls = [];
  const started = Date.now();

  return {
    calls,

    // Use exactly like fetch(), plus { api: 'Name shown in the inspector' }.
    async fetch(url, options = {}) {
      const { api, ...init } = options;
      const headers = headersToObject(init.headers);
      const call = {
        api: api || new URL(url).hostname,
        method: (init.method || 'GET').toUpperCase(),
        url: redact(url),
        headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, redact(v)])),
        key: keyPlaces(url, headers),
        body: init.body && typeof init.body === 'string' ? redact(init.body).slice(0, MAX_EXCERPT) : undefined,
      };
      const t0 = Date.now();
      try {
        const res = await fetch(url, init);
        const type = res.headers.get('content-type') || '';
        const buf = await res.clone().arrayBuffer();
        call.status = res.status;
        call.ms = Date.now() - t0;
        call.bytes = buf.byteLength;
        call.type = type.split(';')[0];
        call.quota = quotaFrom(res.headers);
        if (/json/i.test(type) && buf.byteLength < 25e6) {
          try { call.values = countValues(JSON.parse(new TextDecoder().decode(buf))); } catch { /* not JSON after all */ }
        }
        call.excerpt = isText(type)
          ? redact(new TextDecoder().decode(buf.slice(0, 4000))).slice(0, MAX_EXCERPT)
          : `[${call.type || 'binary'} data, ${Math.round(buf.byteLength / 1024)} KB]`;
        calls.push(call);
        return res;
      } catch (err) {
        call.status = 'failed';
        call.ms = Date.now() - t0;
        call.excerpt = redact(err.message);
        calls.push(call);
        throw err;
      }
    },

    // Send the reply to the browser with the record of this request's API calls.
    // Pass a plain object (sent as JSON) or a Response (sent as it is).
    send(bodyOrResponse, init = {}) {
      const passThrough = bodyOrResponse instanceof Response;
      const res = passThrough
        ? new Response(bodyOrResponse.body, bodyOrResponse)
        : Response.json(bodyOrResponse, init);
      // What crosses to the browser: its size, how many values, and whether a key is inside.
      let out;
      if (!passThrough) {
        const text = JSON.stringify(bodyOrResponse) ?? '';
        out = { bytes: Buffer.byteLength(text), values: countValues(bodyOrResponse), keys: keysIn(text) };
      }
      const record = { ms: Date.now() - started, calls, out };
      let encoded = Buffer.from(JSON.stringify(record)).toString('base64');
      if (encoded.length > MAX_HEADER) {
        const slim = { ms: record.ms, out, calls: calls.map(({ excerpt, headers, body, ...c }) => ({ ...c, excerpt: excerpt && excerpt.slice(0, 80) })) };
        encoded = Buffer.from(JSON.stringify(slim)).toString('base64');
      }
      res.headers.set('x-request-inspector', encoded);
      return res;
    },
  };
}
