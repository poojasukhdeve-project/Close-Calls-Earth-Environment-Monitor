// Draws the Close Calls chart and list from a day's asteroids.
// app.js gets the data; this file only decides how it looks.
//
//   drawCloseCalls('2026-12-17', [{ name, metres, lunar, kmh, hazardous }, ...])

function drawCloseCalls(day, rocks) {
  const summary = document.getElementById('summary');
  const sky = document.getElementById('sky');
  const list = document.getElementById('list');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  rocks = [...rocks].sort((a, b) => a.lunar - b.lunar);

  // The sentence at the top.
  const when = new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  if (!rocks.length) {
    summary.innerHTML = `No asteroids pass Earth on ${esc(when)}. Try another day.`;
  } else {
    const km = rocks[0].lunar * 384400;
    const far = km >= 1e6 ? `${(km / 1e6).toFixed(1)} million km` : `${Math.round(km).toLocaleString()} km`;
    summary.innerHTML = `<b>${rocks.length} asteroid${rocks.length === 1 ? '' : 's'}</b> pass Earth on ${esc(when)}. The closest, ${esc(rocks[0].name)}, comes within ${rocks[0].lunar.toFixed(1)} lunar distances, about ${far}.`;
  }

  // The chart: Earth on the left, rings at 1, 10 and 100 lunar distances,
  // each asteroid at its real distance (on a log scale), spread around Earth.
  const W = 880, H = 380, cx = 46, cy = 190, flat = 0.24;
  const lo = Math.min(0.3, (rocks[0]?.lunar || 1) * 0.7);
  const hi = Math.max(200, (rocks[rocks.length - 1]?.lunar || 1) * 1.15);
  const R = (lunar) => 34 + ((Math.log(lunar) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (W - cx - 90);
  const at = (r, deg) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * flat * Math.sin(a)]; };
  const arc = (r) => { const [x1, y1] = at(r, -90), [x2, y2] = at(r, 90); return `M${x1},${y1} A${r},${r * flat} 0 0 1 ${x2},${y2}`; };

  const rings = [[1, 'Moon, 1 lunar distance'], [10, '10'], [100, '100 lunar distances']].filter(([l]) => l > lo && l < hi);
  let svg = rings.map(([l, label]) => {
    const r = R(l), [lx, ly] = at(r, -58);
    return `<path class="ring${l === 1 ? ' moon' : ''}" d="${arc(r)}"/><text class="ringlabel" x="${lx + 6}" y="${ly - 6}">${label}</text>`;
  }).join('');
  if (rings.some(([l]) => l === 1)) { const [mx, my] = at(R(1), 34); svg += `<circle cx="${mx}" cy="${my}" r="5" fill="#c9d6e2"/>`; }
  svg += `<circle class="earth" cx="${cx}" cy="${cy}" r="15"/><text class="earthlabel" x="${cx - 4}" y="${cy + 34}">Earth</text>`;

  const labelled = new Set(rocks.slice(0, 3).map((r) => r.name).concat(rocks.filter((r) => r.hazardous).map((r) => r.name)));
  svg += rocks.map((rock, i) => {
    const deg = -78 + 156 * ((i * 0.618 + 0.31) % 1);
    const r = R(rock.lunar), a = (deg * Math.PI) / 180;
    const [x, y] = at(r, deg);
    let tx = -r * Math.sin(a), ty = r * flat * Math.cos(a);
    const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    const size = Math.min(13, Math.max(3, 2.5 + Math.sqrt(rock.metres) / 2.4));
    const tail = 12 + Math.min(44, rock.kmh / 2200);
    const haz = rock.hazardous ? ' haz' : '';
    return `<g class="flyby" data-i="${i}" style="--i:${i};--dx:${(-tx * 70).toFixed(1)}px;--dy:${(-ty * 70).toFixed(1)}px">
      <title>${esc(rock.name)}: ${rock.lunar.toFixed(1)} lunar distances</title>
      <line class="streak${haz}" x1="${x}" y1="${y}" x2="${x - tx * tail}" y2="${y - ty * tail}" stroke-width="${Math.max(1.5, size * 0.9)}"/>
      ${rock.hazardous ? `<circle class="halo" cx="${x}" cy="${y}" r="${size + 5}"/>` : ''}
      <circle class="rock${haz}" cx="${x}" cy="${y}" r="${size}"/>
      ${labelled.has(rock.name) ? (tx < 0 || x > W - 140
        ? `<text class="name${haz}" x="${x - size - 7}" y="${y + 4}" text-anchor="end">${esc(rock.name)}</text>`
        : `<text class="name${haz}" x="${x + size + 7}" y="${y + 4}">${esc(rock.name)}</text>`) : ''}
    </g>`;
  }).join('');
  sky.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img">${svg}</svg>`;

  // The list, closest first.
  list.innerHTML = rocks.map((r, i) => `
    <li data-i="${i}">
      <div class="dist">${r.lunar.toFixed(1)}<small>lunar distances</small></div>
      <div class="who"><b>${esc(r.name)}</b>${r.hazardous ? '<span class="tag">Potentially hazardous</span>' : ''}
        <div class="meta">Up to ${r.metres.toLocaleString()} m wide, moving at ${r.kmh.toLocaleString()} km/h</div></div>
    </li>`).join('');

  // Point at an asteroid in the list to find it on the chart.
  list.querySelectorAll('li').forEach((li) => {
    li.addEventListener('mouseenter', () => { sky.classList.add('focus'); sky.querySelector(`g[data-i="${li.dataset.i}"]`)?.classList.add('on'); });
    li.addEventListener('mouseleave', () => { sky.classList.remove('focus'); sky.querySelectorAll('g.on').forEach((g) => g.classList.remove('on')); });
  });
}
