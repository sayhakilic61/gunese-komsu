'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const G = require('../src/engine.js');

let seed = 21; const r = (n) => (seed = (seed * 48271) % 2147483647) % n;
const names = Object.keys(G.CITIES);
const cfg = (o) => ({ city: 'İstanbul', homes: 24, pvShare: 0.5, kwp: 5, batShare: 0.4, kwh: 10, monthly: 230, seed: 5, ...o });
const any = () => cfg({ city: names[r(names.length)], homes: 4 + r(30), pvShare: r(11) / 10, kwp: 1 + r(8), batShare: r(11) / 10, kwh: 2 + r(15), monthly: 120 + r(300), seed: 1 + r(9999) });
/** Enerji yoktan var olmaz: giren = çıkan */
const gap = (x) => Math.abs(x.solar + x.imported + x.soc0 + x.unserved - x.load - x.exported - x.loss - x.soc1);

test('enerji korunumu: 25 rastgele mahalle, iki dünya, kesintili ve kesintisiz', () => {
  for (let k = 0; k < 25; k++) { const nb = G.neighbourhood(any()); for (const share of [false, true]) for (const outage of [undefined, { from: r(8000), hours: 72, critical: 0.25 }]) { const x = G.simulate(nb, share, { outage }); assert.ok(gap(x) < 1e-6, String(gap(x))); for (const f of ['imported', 'exported', 'unserved', 'loss', 'shared']) assert.ok(x[f] >= -1e-9, f); } }
});
test('paylaşan mahalle şebekeden daha fazla almaz (25 rastgele mahalle, yıl sonu pil farkı için on binde 1 pay)', () => {
  for (let k = 0; k < 25; k++) { const nb = G.neighbourhood(any()); const a = G.simulate(nb, false), b = G.simulate(nb, true); assert.ok(b.imported <= a.imported + a.load * 1e-4); }
});
test('kesintide paylaşan mahallede karanlık saat daha fazla değil, kritik yük önce gelir', () => {
  let better = 0;
  for (let k = 0; k < 25; k++) { const nb = G.neighbourhood(any()), o = { outage: { from: 336 + r(7000), hours: 72, critical: 0.25 }, start: 0 }, a = G.simulate(nb, false, o), b = G.simulate(nb, true, o); assert.ok(b.unserved <= a.unserved + 1e-6); if (b.criticalMiss < a.criticalMiss) better++; }
  assert.ok(better >= 15, String(better));
});
test('panelsiz ve pilsiz mahallede paylaşacak bir şey yok', () => {
  const nb = G.neighbourhood(cfg({ pvShare: 0, batShare: 0 })), a = G.simulate(nb, false), b = G.simulate(nb, true); assert.equal(b.shared, 0); assert.ok(Math.abs(a.imported - a.load) < 1e-6 && Math.abs(b.imported - b.load) < 1e-6);
});
test('güneş: gece sıfır, öğlen tepe, yaz kıştan güçlü, güney kuzeyden verimli', () => {
  for (const c of names) { const s = G.solarYear(c, 3); for (let d = 0; d < 365; d++) { assert.equal(s[d * 24], 0); assert.equal(s[d * 24 + 23], 0); } assert.ok(s.every((v) => v >= 0 && v <= 1)); const m = (a) => s.slice(a * 24, (a + 30) * 24).reduce((x, y) => x + y, 0); assert.ok(m(170) > m(350) * 1.5, c); }
  const y = (c) => { let t = 0; for (let k = 1; k <= 10; k++) t += G.solarYear(c, k).reduce((a, b) => a + b, 0); return t / 10; }; assert.ok(y('Antalya') > y('İstanbul') && y('İstanbul') > y('Trabzon'));
  console.log('yillik kWh/kWp', names.map((c) => c + ' ' + y(c).toFixed(0)).join(', '));
});
test('mahalle tüketimi girilen ortalamayı tutar, aynı tohum aynı sonucu verir', () => {
  const nb = G.neighbourhood(cfg()), a = G.simulate(nb, true); assert.ok(Math.abs(a.load / 24 / 12 - 230) < 8); assert.deepEqual(G.simulate(G.neighbourhood(cfg()), true), a);
});
test('güvenlik: ağ yok, dış kaynak yok, HTML enjeksiyon kapısı yok', () => {
  const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), js = ['engine.js', 'app.js'].map((f) => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
  assert.match(html, /default-src 'none'/); assert.match(html, /connect-src 'none'/); assert.doesNotMatch(html, /(src|href)="https?:/);
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage/);
});
