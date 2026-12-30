/* Request Inspector, browser side.
 *
 * Load it before your own scripts:  <script src="inspector.js"></script>
 *
 * It records every request this page makes with fetch(), and draws each one as
 * a stream of data crossing three zones: the outside API, your server (which
 * holds your key) and this browser (which anyone can read in DevTools). The
 * stream is as wide as the data on each side, and the key shows where it ends up.
 * Its leak check asks your server to search everything a visitor can get for
 * your keys.
 *
 * Keep it in your app when you publish, because it's how visitors can see your
 * app calling real APIs without seeing your keys.
 */
(function () {
  if (window.__requestInspector) return;
  const KEYLIKE = /(^|_|-)(api_?key|key|token|secret|appid|access_?key|client_?secret)$/i;
  const MAX_TEXT = 200000;
  const requests = [];
  let root, listEl, totalsEl, keysEl, leakEl, badgeEl, open = false;

  // ---------- recording ----------
  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const req = new Request(input, init);
    const url = new URL(req.url, location.href);
    const entry = {
      id: requests.length + 1,
      method: req.method,
      url: url.href,
      sameOrigin: url.origin === location.origin,
      path: url.pathname + url.search,
      started: Date.now(),
      body: init && typeof init.body === 'string' ? init.body : undefined,
    };
    const internal = entry.sameOrigin && url.pathname.startsWith('/api/leak-check');
    try {
      const res = await realFetch(input, init);
      entry.status = res.status;
      entry.ms = Date.now() - entry.started;
      entry.type = (res.headers.get('content-type') || '').split(';')[0];
      entry.headers = Object.fromEntries(res.headers.entries());
      const traceHeader = res.headers.get('x-request-inspector');
      if (traceHeader) {
        try { entry.trace = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(traceHeader), (c) => c.charCodeAt(0)))); } catch { /* ignore */ }
      }
      try {
        const buf = await res.clone().arrayBuffer();
        entry.bytes = buf.byteLength;
        if (/json|text|html|xml|javascript/.test(entry.type)) entry.text = new TextDecoder().decode(buf.slice(0, MAX_TEXT));
      } catch { /* body not readable */ }
      if (!internal) record(entry);
      return res;
    } catch (err) {
      entry.status = 'failed';
      entry.ms = Date.now() - entry.started;
      entry.error = String(err && err.message || err);
      if (!internal) record(entry);
      throw err;
    }
  };

  // Images, audio and scripts that load straight from another site, with a key in the address.
  if ('PerformanceObserver' in window) {
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.initiatorType === 'fetch' || e.initiatorType === 'xmlhttprequest') continue;
          let u; try { u = new URL(e.name); } catch { continue; }
          if (u.origin === location.origin) continue;
          if (![...u.searchParams.keys()].some((k) => KEYLIKE.test(k))) continue;
          record({ id: requests.length + 1, method: 'GET', url: u.href, sameOrigin: false, path: u.pathname, status: '', ms: Math.round(e.duration), started: Date.now(), via: e.initiatorType });
        }
      }).observe({ type: 'resource', buffered: true });
    } catch { /* older browser */ }
  }

  function record(entry) {
    requests.unshift(entry);
    if (requests.length > 50) requests.pop();
    if (badgeEl) badgeEl.textContent = String(requests.length);
    if (open) renderList();
  }

  // ---------- helpers ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kb = (n) => (n == null ? '' : n < 1024 ? `${n} B` : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`);
  function keyParams(u) {
    try { return [...new URL(u).searchParams.entries()].filter(([k]) => KEYLIKE.test(k)); } catch { return []; }
  }
  function maskUrl(u) {
    try {
      const url = new URL(u);
      for (const [k, v] of url.searchParams.entries()) if (KEYLIKE.test(k) && v) url.searchParams.set(k, '••••' + v.slice(-4));
      return decodeURIComponent(url.href);
    } catch { return u; }
  }
  const short = (u) => { try { const x = new URL(u); return x.host + x.pathname + (x.search ? decodeURIComponent(x.search) : ''); } catch { return u; } };

  // ---------- UI ----------
  const KEY_ICON = '<svg width="22" height="12" viewBox="0 0 22 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="#f2b544" stroke-width="2.5"/><path d="M10 6h10M17 6v4M20 6v3" stroke="#f2b544" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>';
  const CSS = `
  :host { all: initial; --f: "Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif; --ink: #172033; --paper: #f3f6f9; --line: #dde4ec; --mute: #5b6b80; --gold: #f2b544; --violet: #7c5cd6; --blue: #2f86e0; --red: #d93a3f; --green: #17804f; }
  * { box-sizing: border-box; }
  .tab { position: fixed; right: 18px; bottom: 18px; z-index: 2147483000; font: 600 13px/1 var(--f); background: var(--paper); color: var(--ink); border: 0; border-radius: 999px;
    padding: 8px 8px 8px 12px; cursor: pointer; box-shadow: 0 6px 24px rgba(5, 15, 35, .35); display: flex; gap: 8px; align-items: center; }
  .tab:focus-visible, button:focus-visible, summary:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  .tab b { background: var(--ink); color: #fff; border-radius: 999px; padding: 4px 8px; font-size: 11px; }
  .panel { position: fixed; top: 0; right: 0; bottom: 0; width: min(460px, 100vw); z-index: 2147483001; background: var(--paper); color: var(--ink);
    font: 13px/1.5 var(--f); box-shadow: -12px 0 40px rgba(5, 15, 35, .35); display: none; flex-direction: column; }
  .panel.open { display: flex; }
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 18px 14px; border-bottom: 1px solid var(--line); }
  header h2 { font: 700 18px/1.2 var(--f); margin: 0; }
  header p { margin: 3px 0 0; color: var(--mute); font-size: 12px; }
  header button { background: #fff; color: var(--ink); border: 1px solid #cdd6e1; border-radius: 8px; padding: 5px 10px; cursor: pointer; font: 600 12px var(--f); }
  .scroll { overflow-y: auto; padding: 16px 18px 28px; flex: 1; }
  section { margin-bottom: 22px; }
  h3 { font: 700 14px/1.3 var(--f); margin: 0 0 6px; }
  .card { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 12px; margin-bottom: 12px; }
  .vault { display: flex; gap: 12px; align-items: center; background: var(--ink); color: #fff; border-radius: 12px; padding: 10px 14px; margin-bottom: 8px; }
  .vault .mono { font-size: 13px; } .vault small { display: block; color: #9fb0c6; font-size: 11.5px; }
  .lane { border-left: 3px solid #cbd5e1; padding: 4px 0 4px 10px; margin: 8px 0; }
  .lane.browser { border-color: var(--blue); }
  .lane.server { border-color: var(--violet); }
  .lane.bad { border-color: var(--red); background: #fdf0f0; }
  .lbl { font-size: 12px; font-weight: 700; color: var(--ink); }
  code, .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; word-break: break-all; }
  .muted { color: var(--mute); }
  .pill { display: inline-block; border-radius: 999px; padding: 1px 8px; font-size: 11px; font-weight: 600; background: #e7ecf2; color: #334155; margin-right: 4px; }
  .ok { background: #dcf3e6; color: #145c3a; } .warn { background: #fdf0cf; color: #7a4b05; } .err { background: #fbe1e1; color: #8f1c1c; }
  details summary { cursor: pointer; color: var(--mute); font-size: 12px; margin-top: 8px; }
  pre { white-space: pre-wrap; word-break: break-all; background: var(--paper); border-radius: 6px; padding: 8px; margin: 6px 0 0; font: 11px/1.4 ui-monospace, Menlo, monospace; max-height: 180px; overflow: auto; }
  .btn { width: 100%; background: var(--ink); color: #fff; border: 0; border-radius: 10px; padding: 11px; font: 600 13px var(--f); cursor: pointer; }
  .btn:disabled { opacity: .6; cursor: wait; }
  .result { font-size: 15px; font-weight: 700; margin: 12px 0 6px; }
  .result.good { color: var(--green); } .result.bad { color: var(--red); }
  .place { display: flex; gap: 8px; padding: 6px 0; border-top: 1px solid var(--line); }
  .place .mark { width: 18px; flex: none; text-align: center; }
  .empty { color: var(--mute); font-style: italic; }
  .req { display: flex; gap: 6px; align-items: center; margin-bottom: 10px; min-width: 0; }
  .req .mono { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0; }
  .river svg { display: block; width: 100%; height: auto; border-radius: 10px; }
  .river text { font-family: var(--f); }
  .river .cap { font-size: 12px; font-weight: 700; }
  .river .sub { font-size: 10.5px; }
  .river .num { font-size: 16px; font-weight: 700; }
  .reading { font-size: 12.5px; color: #2a3a52; margin: 10px 2px 0; }
  .reading.bad { color: #a31f24; font-weight: 600; }
  .totals { font-size: 12.5px; color: #2a3a52; margin: 0 0 10px; }
  .help { font-size: 12px; color: var(--mute); margin: 0 0 10px; }
  `;

  function build() {
    const host = document.createElement('div');
    host.id = 'request-inspector';
    document.body.appendChild(host);
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <button class="tab" part="tab">${KEY_ICON}Request Inspector <b>0</b></button>
      <div class="panel" role="dialog" aria-label="Request Inspector">
        <header><div><h2>Request Inspector</h2><p>Where your data travels, and where your keys stay</p></div><button class="close">Close</button></header>
        <div class="scroll">
          <section><h3>Keys on your server</h3><p class="help">Masked to their last four characters. Only your server can read them.</p><div class="keys"><span class="muted">Checking…</span></div></section>
          <section><h3>Leak check</h3>
            <p class="help">Searches every file this page loads and every reply your server sent, then calls your endpoints with broken input to check the error replies too.</p>
            <button class="btn leak">Check for leaked keys</button><div class="leakresult"></div></section>
          <section><h3>Requests from this page</h3>
            <p class="help">Each request is drawn as a stream of data crossing three places: the outside API, your private server, and this public browser, where anyone can read it in DevTools. The wider the stream, the more data travels. A good endpoint narrows the stream at your server and keeps your key there.</p>
            <div class="totals"></div><div class="list"></div></section>
        </div>
      </div>`;
    badgeEl = root.querySelector('.tab b');
    listEl = root.querySelector('.list');
    totalsEl = root.querySelector('.totals');
    keysEl = root.querySelector('.keys');
    leakEl = root.querySelector('.leakresult');
    badgeEl.textContent = String(requests.length);
    root.querySelector('.tab').addEventListener('click', () => toggle(true));
    root.querySelector('.close').addEventListener('click', () => toggle(false));
    root.querySelector('.leak').addEventListener('click', runLeakCheck);
  }

  function toggle(state) {
    open = state;
    root.querySelector('.panel').classList.toggle('open', open);
    root.querySelector('.tab').style.display = open ? 'none' : '';
    // On wide screens, move the page aside so the panel doesn't cover it.
    document.documentElement.style.marginRight = open && window.innerWidth >= 1100 ? '460px' : '';
    if (open) { renderList(); loadKeys(); }
  }

  async function loadKeys() {
    try {
      const res = await realFetch('/api/leak-check');
      if (!res.ok) throw new Error(res.status);
      const { keys } = await res.json();
      keysEl.innerHTML = keys.length
        ? keys.map((k) => `<div class="vault">${KEY_ICON}<div><span class="mono"><b>${esc(k.name)}</b> ${esc(k.last4)}</span><small>Fingerprint ${esc(k.fingerprint)}</small></div></div>`).join('')
        : `<p class="empty">Your server holds no keys yet. Keys go in .env.local on your computer, and in Environment Variables in your Vercel project once it's online. Name them so they end in _KEY, _TOKEN or _SECRET.</p>`;
    } catch {
      keysEl.innerHTML = `<p class="empty">No server answered at /api/leak-check, so this page is running without your server. Start it with your coding agent and open the address it gives you.</p>`;
    }
  }

  function renderList() {
    if (!requests.length) { listEl.innerHTML = '<p class="empty">No requests yet. Use your app and they appear here.</p>'; return; }
    listEl.innerHTML = requests.map(renderEntry).join('');
    const traced = requests.filter((r) => r.trace && r.trace.calls && r.trace.calls.length);
    if (traced.length) {
      const got = traced.reduce((n, r) => n + r.trace.calls.reduce((m, c) => m + (c.bytes || 0), 0), 0);
      const sent = traced.reduce((n, r) => n + ((r.trace.out && r.trace.out.bytes) ?? r.bytes ?? 0), 0);
      totalsEl.innerHTML = `So far your server has received <b>${kb(got)}</b> from APIs and passed <b>${kb(sent)}</b> to this browser.`;
    } else totalsEl.innerHTML = '';
  }

  // ---------- the picture ----------
  // Each request is a stream of data crossing three zones, drawn in SVG:
  //   outside API | your server (private) | this browser (public)
  // The stream is as wide as the data on each side, and the key shows where it ends up.
  const W = 400, H = 168, X1 = 122, X2 = 264, MID = 88, MAXT = 54;
  const thick = (bytes, max) => (bytes == null || !max ? 4 : Math.max(3, Math.round(MAXT * bytes / max)));
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const keyAt = (x, y, color) => `<g transform="translate(${x},${y})"><circle cx="5" cy="0" r="4.5" fill="none" stroke="${color}" stroke-width="2.4"/><path d="M9.5 0h10M16.5 0v4M19.5 0v3" stroke="${color}" stroke-width="2.4" stroke-linecap="round" fill="none"/></g>`;
  const size = (x, bytes, values, fill) => `<text x="${x}" y="${H - 26}" class="num" fill="${fill}">${kb(bytes)}</text>${values != null ? `<text x="${x}" y="${H - 11}" class="sub" fill="${fill === '#fff' ? '#9fb0c6' : '#5b6b80'}">${values.toLocaleString()} value${values === 1 ? '' : 's'}</text>` : ''}`;
  function zones(id, api, apiSub, srvSub, dimServer) {
    return `<defs>
        <pattern id="hatch${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#fff"/><line x1="0" y1="0" x2="0" y2="7" stroke="#e6ecf2" stroke-width="3"/></pattern>
      </defs>
      <rect width="${X1}" height="${H}" fill="#ece7fa"/>
      <rect x="${X1}" width="${X2 - X1}" height="${H}" fill="${dimServer ? '#d3dae3' : '#172033'}"/>
      <rect x="${X2}" width="${W - X2}" height="${H}" fill="url(#hatch${id})"/>
      <line x1="${X2}" y1="0" x2="${X2}" y2="${H}" stroke="#172033" stroke-width="2" stroke-dasharray="4 4"/>
      <text x="10" y="21" class="cap" fill="#4a2fa8">${esc(cut(api, 17))}</text><text x="10" y="35" class="sub" fill="#6a56b8">${apiSub}</text>
      <text x="${X1 + 10}" y="21" class="cap" fill="${dimServer ? '#5b6b80' : '#fff'}">Your server</text><text x="${X1 + 10}" y="35" class="sub" fill="${dimServer ? '#5b6b80' : '#9fb0c6'}">${srvSub}</text>
      <text x="${X2 + 10}" y="21" class="cap" fill="#172033">This browser</text><text x="${X2 + 10}" y="35" class="sub" fill="#5b6b80">public, anyone can read it</text>`;
  }

  function flow(e) {
    const keys = keyParams(e.url);
    const id = e.id;
    if (!e.sameOrigin) {
      // Straight from the browser to the API: the stream runs right to left and skips your server.
      const host = (() => { try { return new URL(e.url).host; } catch { return 'another site'; } })();
      const color = keys.length ? '#d93a3f' : '#2f86e0', t = 10;
      return `<div class="river"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="This browser called ${esc(host)} directly${keys.length ? ', with your key in the address' : ''}">
          ${zones(id, host, 'outside API', 'skipped, never used', true)}
          <path d="M${W - 10},${MID - t / 2} L30,${MID - t / 2} L30,${MID - t / 2 - 6} L12,${MID} L30,${MID + t / 2 + 6} L30,${MID + t / 2} L${W - 10},${MID + t / 2} Z" fill="${color}"/>
          ${keys.length ? `${keyAt(X2 + 12, H - 30, '#d93a3f')}<text x="${X2 + 38}" y="${H - 26}" class="cap" fill="#d93a3f">key inside</text><text x="${X2 + 12}" y="${H - 11}" class="sub" fill="#a31f24">in the address</text>` : ''}
        </svg></div>
        <div class="reading${keys.length ? ' bad' : ''}">${keys.length ? 'This browser called the API itself, so your key went with it, where anyone can see it.' : 'This browser called another site directly.'}</div>`;
    }
    const t = e.trace;
    if (!t || !t.calls || !t.calls.length) return '';
    const inBytes = t.calls.reduce((n, c) => n + (c.bytes || 0), 0);
    const counted = t.calls.filter((c) => c.values != null);
    const inValues = counted.length ? counted.reduce((n, c) => n + c.values, 0) : null;
    const out = t.out || {};
    const outBytes = out.bytes ?? e.bytes;
    const max = Math.max(inBytes, outBytes || 0);
    const names = [...new Set(t.calls.map((c) => c.api))];
    const keyed = t.calls.some((c) => c.key && c.key.length);
    const leaked = out.keys && out.keys.length;
    const a = thick(inBytes, max) / 2, b = thick(outBytes, max) / 2, hw = Math.max(b + 6, 8);
    const outColor = leaked ? '#d93a3f' : '#2f86e0';
    const cx = (X1 + X2) / 2;
    const stream = `M8,${MID - a} L${X1},${MID - a} C${cx},${MID - a} ${cx},${MID - b} ${X2},${MID - b} L${W - 26},${MID - b} L${W - 26},${MID - hw} L${W - 8},${MID} L${W - 26},${MID + hw} L${W - 26},${MID + b} L${X2},${MID + b} C${cx},${MID + b} ${cx},${MID + a} ${X1},${MID + a} L8,${MID + a} Z`;
    let reading;
    if (leaked) reading = `Your ${out.keys.map(esc).join(' and ')} is inside the reply this browser got. Find where it came from, and decide what your server should send instead.`;
    else if (inBytes && outBytes != null && outBytes < inBytes) reading = `Your server got ${kb(inBytes)} and passed on ${kb(outBytes)}, about ${Math.max(1, Math.round(100 * outBytes / inBytes))}% of it. The rest, and your key, stayed on your server.`;
    else if (inBytes && outBytes != null) reading = `Your server passed on as much as it got, or more. Check that the browser needs all of it.`;
    return `<div class="river"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(names.join(' and '))} sent your server ${kb(inBytes)}; this browser got ${kb(outBytes)}${leaked ? ', with your key inside' : ', with no key'}">
        ${zones(id, names.join(' + '), keyed ? 'your key went along' : 'outside API', leaked ? 'passed your key on' : 'private, holds your key')}
        <defs><linearGradient id="g${id}" gradientUnits="userSpaceOnUse" x1="0" x2="${W}"><stop offset="${X1 / W}" stop-color="#7c5cd6"/><stop offset="${X2 / W}" stop-color="${outColor}"/></linearGradient></defs>
        <path d="${stream}" fill="url(#g${id})"/>
        ${size(10, inBytes, inValues, '#2a1a6e')}
        ${keyed ? (leaked
          ? `${keyAt(X1 + 10, H - 30, '#ff8d8d')}<text x="${X1 + 36}" y="${H - 26}" class="cap" fill="#ff8d8d">key leaks</text>`
          : `${keyAt(X1 + 10, H - 30, '#f2b544')}<text x="${X1 + 36}" y="${H - 26}" class="cap" fill="#f2b544">key stays here</text>`) : ''}
        ${size(X2 + 10, outBytes, out.values, '#172033')}
        ${leaked
          ? `${keyAt(W - 66, H - 30, '#d93a3f')}<text x="${W - 10}" y="${H - 11}" class="cap" fill="#d93a3f" text-anchor="end">key inside!</text>`
          : `<text x="${W - 10}" y="${H - 11}" class="cap" fill="#17804f" text-anchor="end">✓ no key</text>`}
      </svg></div>
      ${reading ? `<div class="reading${leaked ? ' bad' : ''}">${reading}</div>` : ''}`;
  }

  function statusPill(s) {
    const cls = s === 'failed' || s >= 400 ? 'err' : s >= 300 ? 'warn' : s ? 'ok' : '';
    return s === '' || s == null ? '' : `<span class="pill ${cls}">${esc(s)}</span>`;
  }

  function renderEntry(e) {
    const keys = keyParams(e.url);
    const direct = !e.sameOrigin;
    const browserLane = `
      <div class="lane browser ${direct && keys.length ? 'bad' : ''}">
        <div class="lbl">Your browser sent</div>
        <div><span class="pill">${esc(e.method)}</span>${statusPill(e.status)}<span class="muted">${e.ms != null ? e.ms + ' ms' : ''} ${kb(e.bytes)}</span></div>
        <div class="mono">${esc(direct ? short(maskUrl(e.url)) : e.path)}</div>
        ${direct ? `<div class="muted">Went straight from this browser to ${esc(new URL(e.url).host)}${e.via ? ` (as ${esc(e.via)})` : ''}, with no server in between.</div>` : ''}
        ${direct && keys.length ? `<div style="color:#b91c1c;font-weight:600;margin-top:4px">Key visible to anyone: ${keys.map(([k]) => `<code>${esc(k)}</code>`).join(', ')}. It's masked here, but DevTools shows it in full.</div>` : ''}
        ${e.text ? `<details><summary>Reply the browser got</summary><pre>${esc(e.text.slice(0, 1500))}</pre></details>` : ''}
      </div>`;
    let serverLane = '';
    if (e.sameOrigin && e.path.startsWith('/api/')) {
      if (e.trace && e.trace.calls) {
        serverLane = `<div class="lane server">
          <div class="lbl">Your server sent</div>
          ${e.trace.calls.length ? e.trace.calls.map((c) => `
            <div style="margin:6px 0">
              <div><b>${esc(c.api)}</b> ${statusPill(c.status)}<span class="muted">${c.ms != null ? c.ms + ' ms' : ''} ${kb(c.bytes)}</span></div>
              <div class="mono">${esc(c.method)} ${esc(short(c.url))}</div>
              <div class="muted">${c.key && c.key.length ? 'Key travels in the ' + c.key.map((k) => `${esc(k.where)} (${esc(k.key)})`).join(', ') : 'No key in this request.'}</div>
              ${c.quota ? `<div class="muted">Quota: ${Object.entries(c.quota).map(([k, v]) => `${esc(k)} ${esc(v)}`).join(' · ')}</div>` : ''}
              ${c.excerpt ? `<details><summary>Reply from ${esc(c.api)}</summary><pre>${esc(c.excerpt)}</pre></details>` : ''}
            </div>`).join('') : '<div class="muted">This reply didn\'t need any outside API.</div>'}
        </div>`;
      } else {
        serverLane = `<div class="lane"><div class="lbl">Your server sent</div><div class="muted">No record came back with this reply. Endpoints show up here when they call APIs with trace.fetch() and reply with trace.send() from lib/trace.js.</div></div>`;
      }
    }
    const picture = flow(e);
    const head = `<div class="req"><span class="pill">${esc(e.method)}</span>${statusPill(e.status)}<span class="mono" title="${esc(direct ? short(maskUrl(e.url)) : e.path)}">${esc(direct ? short(maskUrl(e.url)) : e.path)}</span><span class="muted">${e.ms != null ? e.ms + ' ms' : ''}</span></div>`;
    return `<div class="card">${picture ? head : ''}${picture}${picture ? `<details><summary>Details of each step</summary>${browserLane}${serverLane}</details>` : browserLane + serverLane}</div>`;
  }

  async function runLeakCheck() {
    const btn = root.querySelector('.leak');
    btn.disabled = true; btn.textContent = 'Checking…';
    leakEl.innerHTML = '';
    const seen = requests.filter((r) => r.sameOrigin && r.path.startsWith('/api/'))
      .map((r) => ({ path: r.path, method: r.method, status: r.status, text: r.text, headers: r.headers }));
    try {
      const res = await realFetch('/api/leak-check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seen }) });
      if (!res.ok) throw new Error('status ' + res.status);
      const r = await res.json();
      const direct = requests.filter((q) => !q.sameOrigin && keyParams(q.url).length);
      const leaks = r.leaks + (direct.length ? 1 : 0);
      const total = r.checked + (direct.length ? 1 : 0);
      let html = `<div class="result ${leaks ? 'bad' : 'good'}">${leaks ? `Key found in ${leaks} of ${total} places` : `No key found in ${total} places checked`}</div>`;
      if (!r.keys.length) html += `<p class="empty">Your server holds no keys, so there was nothing to search for.</p>`;
      if (!seen.length) html += `<p class="help">Use your app first, so the check can include your endpoints' replies.</p>`;
      if (direct.length) html += `<div class="place"><span class="mark">✗</span><div><b>Requests from this browser</b><br><span class="muted">${direct.length} request${direct.length > 1 ? 's' : ''} went straight to another site with a key in the address.</span></div></div>`;
      html += r.places.map((p) => `<div class="place"><span class="mark">${p.found.length ? '✗' : '✓'}</span><div>
          <span class="pill">${esc(p.kind)}</span><span class="mono">${esc(p.where)}</span> ${statusPill(p.status)}
          ${p.found.map((f) => `<div style="color:#b91c1c">${esc(f.key)} found here:</div><pre>${esc(f.context)}</pre>`).join('')}
        </div></div>`).join('');
      leakEl.innerHTML = html;
    } catch (err) {
      leakEl.innerHTML = `<p class="empty">The leak check needs your server running (${esc(err.message)}).</p>`;
    }
    btn.disabled = false; btn.textContent = 'Check for leaked keys';
  }

  window.__requestInspector = { requests, open: () => toggle(true) };
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
