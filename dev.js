// Local server for this project: `npm run dev`, then open http://localhost:3000
//
// It works the way Vercel does once your app is online:
//   - files in public/ are served as they are
//   - each file in api/ answers at /api/<name>, through its exported GET or POST function
//   - your keys come from .env.local (Vercel uses the Environment Variables in your project instead)
// Changes to api/ and .env.local apply on the next request, so you don't need to restart.

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

let envNames = new Set();
function loadEnv() {
  for (const name of envNames) delete process.env[name];
  envNames = new Set();
  for (const file of ['.env', '.env.local']) {
    const p = path.join(ROOT, file);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let value = m[2].trim();
      if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
      if (!value) continue;
      process.env[m[1]] = value;
      envNames.add(m[1]);
    }
  }
  process.env.__LOCAL_ENV_NAMES = [...envNames].join(',');
}

async function handleApi(req, res, url) {
  const name = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
  const candidates = [`api/${name}.js`, `api/${name}.mjs`, `api/${name}/index.js`];
  const file = candidates.map((c) => path.join(ROOT, c)).find((p) => existsSync(p));
  if (!file || name.split('/').some((part) => part.startsWith('_') || part === '..')) {
    return send(res, Response.json({ error: `No file in api/ answers ${url.pathname}` }, { status: 404 }));
  }
  loadEnv();
  const mtime = (await stat(file)).mtimeMs;
  const mod = await import(pathToFileURL(file).href + `?v=${mtime}`);
  const fn = mod[req.method] || (mod.default && typeof mod.default.fetch === 'function' ? mod.default.fetch.bind(mod.default) : null);
  if (!fn) return send(res, Response.json({ error: `${path.relative(ROOT, file)} has no ${req.method} function` }, { status: 405 }));

  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length && !['GET', 'HEAD'].includes(req.method) ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const request = new Request(url.href, { method: req.method, headers, body });
  try {
    const response = await fn(request);
    await send(res, response instanceof Response ? response : Response.json(response ?? null));
  } catch (err) {
    console.error(`\n${path.relative(ROOT, file)} crashed:\n`, err);
    await send(res, new Response('Internal Server Error', { status: 500 }));
  }
}

async function send(res, response) {
  const headers = {};
  response.headers.forEach((v, k) => { headers[k] = v; });
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function handleStatic(res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, 'public', path.normalize(rel));
  if (!file.startsWith(path.join(ROOT, 'public'))) return send(res, new Response('Not found', { status: 404 }));
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    await send(res, new Response('Not found', { status: 404 }));
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const t0 = Date.now();
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await handleStatic(res, url);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
  if (url.pathname.startsWith('/api/') && !req.headers['x-leak-check']) {
    console.log(`${req.method} ${url.pathname}${url.search} → ${res.statusCode} (${Date.now() - t0} ms)`);
  }
}).listen(PORT, () => {
  loadEnv();
  console.log(`Your app is running at http://localhost:${PORT}`);
  console.log(`Keys loaded from .env.local: ${[...envNames].filter((n) => /(_KEY|_TOKEN|_SECRET)$/.test(n)).join(', ') || 'none yet'}`);
});
