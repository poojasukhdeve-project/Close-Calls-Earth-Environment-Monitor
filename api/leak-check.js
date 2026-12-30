
import { secrets, mask, fingerprint, redact } from '../lib/trace.js';

const MAX_FILES = 40;
const MAX_ENDPOINTS = 12;

function keySummary() {
  return secrets().map(({ name, value }) => ({
    name,
    last4: mask(value),
    fingerprint: fingerprint(value)
  }));
}

function findKeys(text) {
  const found = [];

  for (const { name, value } of secrets()) {
    if (!value) continue;

    const forms = [
      value,
      encodeURIComponent(value)
    ];

    for (const form of forms) {
      const at = text.indexOf(form);

      if (at !== -1) {
        const context = redact(
          text.slice(
            Math.max(0, at - 80),
            at + form.length + 60
          )
        ).replace(/\s+/g, ' ');

        found.push({
          key: name,
          context
        });

        break;
      }
    }
  }

  return found;
}

function localRefs(text, base, origin) {
  const refs = new Set();

  const patterns = [
    /\b(?:src|href)\s*=\s*["']([^"'#?]+)["']/gi,
    /\bimport\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /["'`]\/?([\w./-]+\.(?:js|mjs|css|json|txt|html))["'`]/g
  ];

  for (const re of patterns) {
    for (const match of text.matchAll(re)) {
      const path = match[1];

      if (/[${}]/.test(path)) continue;

      try {
        const url = new URL(path, base);

        if (
          url.origin === origin &&
          !url.pathname.startsWith('/api/')
        ) {
          refs.add(url.origin + url.pathname);
        }
      } catch {
        // Ignore invalid URLs.
      }
    }
  }

  return [...refs];
}

function brokenVersion(path, origin) {
  const url = new URL(path, origin);

  if ([...url.searchParams.keys()].length === 0) {
    url.searchParams.set('test', 'not-a-real-value');
  } else {
    for (const key of [...url.searchParams.keys()]) {
      url.searchParams.set(key, 'not-a-real-value');
    }
  }

  return url;
}

export async function GET() {
  return Response.json({
    keys: keySummary()
  });
}

export async function POST(request) {
  const origin = new URL(request.url).origin;

  let input = {};

  try {
    input = await request.json();
  } catch {
    // Empty or invalid request body.
  }

  const seen = Array.isArray(input.seen)
    ? input.seen
    : [];

  const places = [];

  // 1. Check browser-accessible files.
  const queue = [origin + '/'];
  const done = new Set();

  while (queue.length && done.size < MAX_FILES) {
    const url = queue.shift();

    if (done.has(url)) continue;

    done.add(url);

    try {
      const response = await fetch(url, {
        headers: {
          'x-leak-check': '1'
        }
      });

      const content = await response.text();

      const pathname = new URL(url).pathname;
      const name = pathname === '/'
        ? '/ (index.html)'
        : pathname;

      places.push({
        kind: 'file',
        where: name,
        status: response.status,
        found: findKeys(content)
      });

      if (response.ok) {
        for (const ref of localRefs(content, url, origin)) {
          if (!done.has(ref)) {
            queue.push(ref);
          }
        }
      }
    } catch {
      places.push({
        kind: 'file',
        where: new URL(url).pathname,
        status: 'failed',
        found: []
      });
    }
  }

  // 2. Check API responses already seen by the browser.
  // 3. Retest those endpoints with invalid input.
  const endpoints = new Map();

  for (const item of seen) {
    if (!item || typeof item.path !== 'string') continue;

    let url;

    try {
      url = new URL(item.path, origin);
    } catch {
      continue;
    }

    if (
      url.origin !== origin ||
      !url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/api/leak-check')
    ) {
      continue;
    }

    const method = item.method || 'GET';

    const label = `${method} ${url.pathname}${url.search}`;

    if (typeof item.text === 'string') {
      places.push({
        kind: 'reply',
        where: label,
        status: item.status,
        found: findKeys(
          item.text + JSON.stringify(item.headers || {})
        )
      });
    }

    const key = `${method} ${url.pathname}`;

    if (
      !endpoints.has(key) &&
      endpoints.size < MAX_ENDPOINTS
    ) {
      endpoints.set(key, {
        method,
        path: url.pathname + url.search
      });
    }
  }

  // 4. Test API endpoints with broken input.
  for (const { method, path } of endpoints.values()) {
    const broken = brokenVersion(path, origin);

    const init = {
      method,
      headers: {
        'x-leak-check': '1'
      }
    };

    if (method !== 'GET' && method !== 'HEAD') {
      init.body = JSON.stringify({
        test: 'not-a-real-value'
      });

      init.headers['content-type'] = 'application/json';
    }

    try {
      const response = await fetch(broken, init);

      const contentType =
        response.headers.get('content-type') || '';

      const content = /json|text|html|xml|javascript/i.test(
        contentType
      )
        ? await response.text()
        : '';

      const headers = JSON.stringify(
        Object.fromEntries(response.headers.entries())
      );

      places.push({
        kind: 'broken input',
        where: `${method} ${broken.pathname}${broken.search}`,
        status: response.status,
        found: findKeys(content + headers)
      });
    } catch {
      places.push({
        kind: 'broken input',
        where: `${method} ${broken.pathname}`,
        status: 'failed',
        found: []
      });
    }
  }

  const leaks = places.filter(
    place => place.found.length > 0
  ).length;

  return Response.json({
    keys: keySummary(),
    checked: places.length,
    leaks,
    places
  });
}
