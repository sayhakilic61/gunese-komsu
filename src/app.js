/* Arayüz ve izometrik sahne. */
(function () {
  'use strict';
  const G = window.Gunes, $ = (id) => document.getElementById(id), cv = $('city'), g = cv.getContext('2d'), WIN = 120;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let nb = null, tr = null, share = true, t = 11, playing = !calm, prev = 0, W = 0, H = 0;
  const num = (id) => Number($(id).value), fmt = (x) => Math.round(x).toLocaleString('tr-TR');
  Object.keys(G.CITIES).forEach((c) => { const o = document.createElement('option'); o.textContent = c; $('city-s').append(o); });

  function build() {
    document.querySelectorAll('.grid input[type=range]').forEach((i) => { i.parentNode.querySelector('output').textContent = (i.dataset.u || '') + i.value; });
    nb = G.neighbourhood({ city: $('city-s').value, homes: num('homes'), pvShare: num('pv') / 100, kwp: num('kwp'), batShare: num('bat') / 100, kwh: num('kwh'), monthly: num('monthly'), seed: 61 });
    const a = G.simulate(nb, false), b = G.simulate(nb, true), from = num('season') * 24, warm = Math.max(0, from - 240);
    const o = { start: warm, end: from + WIN, trace: true, outage: $('cut').checked ? { from: from + 30, hours: 72, critical: 0.25 } : undefined };
    const cutRun = (s) => { const r = G.simulate(nb, s, o); r.trace = r.trace.slice(from - warm); return r; };
    tr = { a: cutRun(false), b: cutRun(true) };
    const pa = Math.round(a.self * 100), pb = Math.round(b.self * 100);
    $('verdict').textContent = pb > pa ? `Tek fark paylaşmak: mahalle kendi elektriğinin %${pa} yerine %${pb} kadarını karşılıyor.` : `İki dünya aynı: mahalle elektriğinin %${pb} kadarını karşılıyor.`;
    const rows = [['Bir yılda şebekeden alınan', a.imported, b.imported, 'kWh']];
    if ($('cut').checked) rows.push(['3 günlük kesintide karanlık kalan ev-saat', tr.a.darkHours, tr.b.darkHours, '']);
    $('bars').replaceChildren(...rows.map(([name, x, y, u]) => { const d = document.createElement('div'), h = document.createElement('h3'); h.textContent = name; d.append(h); [['Kendi başına', x, 'x'], ['Komşusuyla', y, 'y']].forEach(([n, v, c]) => { const r = document.createElement('div'); r.className = 'bar ' + c; const i = document.createElement('i'), s = document.createElement('span'), v2 = document.createElement('b'); i.style.width = (100 * v / Math.max(x, y, 1)).toFixed(1) + '%'; s.textContent = n; v2.textContent = `${fmt(v)} ${u}`.trim(); const l = document.createElement('p'); l.append(s, v2); r.append(l, i); d.append(r); }); return d; }));
    const dir = nb.homes.filter((q) => q.kwp).length, bt = nb.homes.filter((q) => q.kwh).length;
    $('note').textContent = `${nb.homes.length} ev, ${dir} çatıda panel, ${bt} evde pil. İki dünyada da donanım ve hava aynı.` + ($('cut').checked ? ' Kesintide paylaşan mahalle önce herkesin zorunlu yükünü (tüketimin dörtte biri) karşılar, kalanı eşit oranda böler.' : '');
  }

  // ---------- sahne ----------
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a === undefined ? 1 : a})`;
  const NIGHT = [11, 16, 46], DAWN = [255, 146, 92], DAY = [116, 200, 240];
  function sky(h) { const e = Math.max(0, Math.sin((h - 6) / 12 * Math.PI)); const day = Math.min(1, e * 2.2), glow = Math.max(0, 1 - Math.abs(h < 12 ? h - 6.3 : h - 17.9) / 1.9); return { day, top: mix(mix(NIGHT, DAY, day), DAWN, glow * 0.45), low: mix(mix([34, 34, 84], [206, 238, 246], day), DAWN, glow * 0.85) }; }
  function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
  function poly(p, c) { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  function draw(now) {
    const k = Math.min(WIN - 1, Math.floor(t)), h = t % 24, s = sky(h), run = share ? tr.b : tr.a, st = run.trace[k], n = nb.homes.length, side = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / side);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, rgb(s.top)); gr.addColorStop(0.75, rgb(s.low)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (s.day < 0.5) { g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = (0.5 - s.day) * (0.6 + 0.8 * ((i * 37) % 10) / 10); g.fillRect((i * 7919) % 997 / 997 * W, (i * 6151) % 991 / 991 * H * 0.5, 1.6, 1.6); } g.globalAlpha = 1; }
    const arc = (a) => [W * (0.08 + 0.84 * a), H * (0.5 - 0.24 * Math.sin(Math.PI * a))];
    if (h > 5.5 && h < 18.5) { const [x, y] = arc((h - 5.5) / 13), R = Math.min(W, 900) * 0.05; g.fillStyle = 'rgba(255,214,90,.28)'; g.beginPath(); g.arc(x, y, R * 1.7, 0, 7); g.fill(); g.fillStyle = '#ffd65a'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }
    const M = side + rows + 0.7, u = Math.min(W * 0.9 / (M * 0.47), H * 0.5 / (M * 0.235 + 0.7)), ox = W / 2 + (rows - side) * u * 0.235, oy = H * 0.52 - (M * 0.235 - 0.45) * u / 2, P = (x, y, z) => [ox + (x - y) * u * 0.47, oy + (x + y) * u * 0.235 - (z || 0) * u];
    const li = 0.42 + 0.58 * s.day, tone = (c) => rgb(mix([14, 18, 48], c, li)); // geceleyin her renk laciverte çekilir
    poly([P(-0.5, -0.5), P(side + 0.2, -0.5), P(side + 0.2, rows + 0.2), P(-0.5, rows + 0.2)], tone([92, 176, 118]));
    poly([P(-0.5, rows + 0.2), P(side + 0.2, rows + 0.2), P(side + 0.2, rows + 0.2, -0.18), P(-0.5, rows + 0.2, -0.18)], tone([120, 82, 60])); poly([P(side + 0.2, -0.5), P(side + 0.2, rows + 0.2), P(side + 0.2, rows + 0.2, -0.18), P(side + 0.2, -0.5, -0.18)], tone([96, 64, 48]));
    for (let i = 0; i <= side; i++) line(P(i - 0.15, -0.4), P(i - 0.15, rows + 0.1), tone([214, 206, 184]), u * 0.045); for (let j = 0; j <= rows; j++) line(P(-0.4, j - 0.15), P(side + 0.1, j - 0.15), tone([214, 206, 184]), u * 0.045);
    if (share && st.give > 0.02) { // komşudan komşuya akan elektrik sokak boyunca gösterilir
      const f = Math.min(1, st.give / n / 0.12), p = calm ? 0.5 : now / 1400;
      for (let j = 0; j <= rows; j++) for (let q = 0; q < side; q++) { const x = q + (p + j * 0.37) % 1, [a, b] = P(x - 0.15, j - 0.15); glow(a, b, u * 0.05 * (0.6 + f)); }
      for (let i = 0; i <= side; i++) for (let q = 0; q < rows; q++) { const y = q + (p * 0.9 + i * 0.29) % 1, [a, b] = P(i - 0.15, y - 0.15); glow(a, b, u * 0.05 * (0.6 + f)); }
    }
    const COL = [[245, 232, 208], [240, 170, 138], [170, 205, 226], [246, 206, 110], [214, 190, 226]];
    for (let i = 0; i < n; i++) {
      const x = i % side + 0.12, y = Math.floor(i / side) + 0.12, w = 0.6, z = 0.36 + ((i * 7) % 5) * 0.045, c = COL[(i * 13) % 5], q = nb.homes[i], on = st.lit[i], use = nb.load[i][num('season') * 24 + k];
      poly([P(x, y + w), P(x + w, y + w), P(x + w, y + w, z), P(x, y + w, z)], tone(c)); poly([P(x + w, y), P(x + w, y + w), P(x + w, y + w, z), P(x + w, y, z)], tone(mix(c, [40, 30, 60], 0.25)));
      const lit = on && (s.day < 0.75) && use > 0.12, win = !on ? 'rgb(8,9,20)' : lit ? '#ffe27a' : tone([96, 132, 158]);
      for (const a of [0.1, 0.36]) { poly([P(x + a, y + w, z * 0.36), P(x + a + 0.15, y + w, z * 0.36), P(x + a + 0.15, y + w, z * 0.76), P(x + a, y + w, z * 0.76)], win); poly([P(x + w, y + a, z * 0.36), P(x + w, y + a + 0.15, z * 0.36), P(x + w, y + a + 0.15, z * 0.76), P(x + w, y + a, z * 0.76)], win); }
      const roof = [P(x - 0.03, y - 0.03, z), P(x + w + 0.03, y - 0.03, z), P(x + w + 0.03, y + w + 0.03, z), P(x - 0.03, y + w + 0.03, z)]; poly(roof, tone(q.kwp ? [70, 76, 96] : [176, 84, 66]));
      if (q.kwp) for (const [a, b] of [[0.05, 0.05], [0.32, 0.05], [0.05, 0.32], [0.32, 0.32]]) poly([P(x + a, y + b, z + 0.02), P(x + a + 0.23, y + b, z + 0.02), P(x + a + 0.23, y + b + 0.23, z + 0.02), P(x + a, y + b + 0.23, z + 0.02)], rgb(mix([18, 30, 84], [96, 168, 255], Math.min(1, st.sun * 1.5))));
      if (q.kwh) { const e = x + w + 0.03, f = y + w - 0.02; poly([P(e, f, 0), P(e + 0.13, f, 0), P(e + 0.13, f, 0.24), P(e, f, 0.24)], tone([238, 240, 240])); const cap = nb.homes.reduce((a, b) => a + b.kwh, 0), lv = Math.min(1, st.soc / cap); poly([P(e + 0.03, f, 0.03), P(e + 0.1, f, 0.03), P(e + 0.1, f, 0.03 + 0.18 * lv), P(e + 0.03, f, 0.03 + 0.18 * lv)], '#3ddc84'); }
    }
    const d = Math.floor(t / 24) + 1, dark = st.lit.reduce((a, v) => a + (v ? 0 : 1), 0);
    $('clock').textContent = `${d}. gün ${String(Math.floor(h)).padStart(2, '0')}:00` + (st.cut ? `, şebeke kesik, ${dark ? dark + ' ev karanlık' : 'bütün evler aydınlık'}` : `, şebekeden ${st.imp.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kWh`);
    document.querySelector('.stage').classList.toggle('night', s.day < 0.45);
  }
  function line(a, b, c, w) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  function glow(x, y, r) { g.fillStyle = 'rgba(255,240,120,.35)'; g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fill(); g.fillStyle = '#fff6a8'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

  function world(s) { share = s; $('w-share').setAttribute('aria-pressed', String(s)); $('w-alone').setAttribute('aria-pressed', String(!s)); }
  function setPlay(p) { playing = p; $('play').textContent = p ? '❚❚' : '▶'; $('play').setAttribute('aria-label', p ? 'Durdur' : 'Oynat'); }
  $('w-alone').addEventListener('click', () => world(false)); $('w-share').addEventListener('click', () => world(true));
  $('play').addEventListener('click', () => setPlay(!playing)); $('time').addEventListener('input', () => { t = num('time'); setPlay(false); });
  let wait = null; document.querySelector('.grid').addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(build, 120); });
  new ResizeObserver(size).observe(cv);
  function loop(now) { const dt = Math.min(100, now - prev); prev = now; if (!document.hidden) { if (playing) { t = (t + dt / 1000 * 2) % (WIN - 0.01); $('time').value = t; } if (W) draw(now); } requestAnimationFrame(loop); }
  setPlay(playing); build(); size(); requestAnimationFrame(loop);
})();
