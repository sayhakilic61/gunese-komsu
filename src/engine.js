/*
 * Güneşe Komşu - mahalle enerji benzetimi
 * Aynı evler, aynı paneller, aynı piller; iki dünya: herkes kendi başına ya da komşusuyla paylaşarak.
 * 8760 saat, saat saat enerji dengesi. Saf fonksiyonlar: DOM yok, ağ yok, bağımlılık yok. Birim: kWh.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Gunes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HOURS = 8760, RAD = Math.PI / 180, LINE_LOSS = 0.04, ROUND_TRIP = 0.9;
  // Enlemler gerçek; açık gün oranları kaba varsayımdır (kış, yaz), ölçüm değildir.
  const CITIES = { 'İstanbul': [41.0, 0.45, 0.85], 'Ankara': [39.9, 0.5, 0.9], 'İzmir': [38.4, 0.6, 0.95], 'Antalya': [36.9, 0.68, 0.96], 'Trabzon': [41.0, 0.42, 0.62], 'Van': [38.5, 0.62, 0.95], 'Şanlıurfa': [37.2, 0.58, 0.97] };
  // Ev tüketiminin gün içi dağılımı (varsayım): sabah küçük, akşam büyük tepe
  const SHAPE = [0.55, 0.45, 0.4, 0.38, 0.38, 0.45, 0.7, 0.95, 0.95, 0.85, 0.8, 0.85, 0.95, 0.95, 0.9, 0.9, 1.0, 1.3, 1.7, 1.95, 1.95, 1.75, 1.35, 0.85];
  const SUM = SHAPE.reduce((a, b) => a + b);

  function rng(seed) { let s = (seed % 2147483646) + 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; }

  /** Güneşe dönük, enlem eğimli 1 kWp panelin saatlik üretimi. Güneş geometrisi + Haurwitz açık gök modeli + bulut. */
  function solarYear(city, seed) {
    const [lat, winter, summer] = CITIES[city], r = rng(seed + 101), out = new Float64Array(HOURS), L = lat * RAD, tilt = (lat - 8) * RAD;
    let sky = 0.7;
    for (let d = 0; d < 365; d++) {
      const dec = 23.45 * RAD * Math.sin(2 * Math.PI * (284 + d + 1) / 365), clear = winter + (summer - winter) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (d - 15) / 365));
      sky = 0.45 * sky + 0.55 * (r() < clear ? 0.85 + 0.15 * r() : 0.15 + 0.4 * r()); // bulutlu günler arka arkaya gelir
      for (let h = 0; h < 24; h++) {
        const w = (h + 0.5 - 12) * 15 * RAD, cz = Math.sin(L) * Math.sin(dec) + Math.cos(L) * Math.cos(dec) * Math.cos(w);
        if (cz <= 0.02) continue;
        const ghi = 1.098 * cz * Math.exp(-0.057 / cz), ci = Math.max(0, Math.sin(L - tilt) * Math.sin(dec) + Math.cos(L - tilt) * Math.cos(dec) * Math.cos(w));
        const direct = 0.78 * sky, plane = ghi * (direct * Math.min(4, ci / cz) + (1 - direct) * 0.55 * (0.4 + 0.6 * sky));
        out[d * 24 + h] = Math.min(1, plane * 0.76); // kablo, ısı ve evirici kaybı
      }
    }
    return out;
  }

  /** cfg: { city, homes, pvShare (0-1), kwp, batShare, kwh, monthly (ev başı aylık kWh), seed } */
  function neighbourhood(cfg) {
    const r = rng(cfg.seed), n = cfg.homes, homes = [];
    const order = (k) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return new Set(a.slice(0, k)); };
    const pv = order(Math.round(n * cfg.pvShare)), bat = order(Math.round(n * cfg.batShare));
    const raw = Array.from({ length: n }, () => 0.5 + r() * 1.0), k = n / raw.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) homes.push({ kwp: pv.has(i) ? cfg.kwp : 0, kwh: bat.has(i) ? cfg.kwh : 0, daily: cfg.monthly * 12 / 365 * raw[i] * k, shift: r() < 0.18 ? 9 + Math.floor(r() * 5) : Math.floor(r() * 3) - 1 }); // bazı evler vardiyalı yaşar
    const load = homes.map((h) => { const o = new Float64Array(HOURS); for (let t = 0; t < HOURS; t++) { const d = Math.floor(t / 24), season = 1 + 0.12 * Math.cos(2 * Math.PI * (d - 15) / 365); o[t] = h.daily * SHAPE[((t % 24) - h.shift + 24) % 24] / SUM * season * (0.7 + 0.6 * r()); } return o; });
    return { homes, load, sun: solarYear(cfg.city, cfg.seed) };
  }

  /**
   * share: komşularla paylaşım var mı. outage: { from, hours, critical } -> bu saatlerde şebeke yok.
   * Kesintide önce herkesin kritik yükü (critical oranı) karşılanır, kalan eşit paylaşılır.
   */
  function simulate(nb, share, opts) {
    opts = opts || {};
    const { homes, load, sun } = nb, n = homes.length, soc = homes.map((h) => h.kwh * 0.5), eta = Math.sqrt(ROUND_TRIP), from = opts.start || 0, to = opts.end || HOURS;
    const R = { load: 0, solar: 0, imported: 0, exported: 0, unserved: 0, shared: 0, loss: 0, darkHours: 0, criticalMiss: 0, soc0: soc.reduce((a, b) => a + b, 0), trace: opts.trace ? [] : null };
    const out = opts.outage, cap = homes.map((h) => h.kwh);
    for (let t = from; t < to; t++) {
      const cut = !!out && t >= out.from && t < out.from + out.hours;
      const need = new Float64Array(n), extra = new Float64Array(n); let S = 0, D = 0;
      for (let i = 0; i < n; i++) { const p = homes[i].kwp * sun[t], l = load[i][t]; R.solar += p; R.load += l; if (p >= l) { extra[i] = p - l; S += extra[i]; } else { need[i] = l - p; D += need[i]; } }
      const want = Float64Array.from(need), flow = { give: 0 };
      // Kendi pilini doldur / boşalt
      const selfDis = (i, amt) => { const g = Math.min(amt, soc[i] * eta); soc[i] -= g / eta; R.loss += g / eta - g; return g; };
      const chargeOne = (i, amt) => { const g = Math.min(amt, (cap[i] - soc[i]) / eta); soc[i] += g * eta; R.loss += g - g * eta; return g; };
      if (!share) {
        for (let i = 0; i < n; i++) { if (need[i] > 0) need[i] -= selfDis(i, need[i]); else extra[i] -= chargeOne(i, extra[i]); }
      } else {
        // a) Fazlası olan, eksiği olana verir (hat kaybı düşer)
        const deliver = Math.min(S * (1 - LINE_LOSS), D);
        if (deliver > 0) { const take = deliver / (1 - LINE_LOSS); for (let i = 0; i < n; i++) { extra[i] -= take * extra[i] / S; } flow.give += deliver; R.shared += deliver; R.loss += take - deliver; allocate(need, load, homes, sun, t, deliver, cut ? out.critical : null); }
        // b) Kalan fazla önce kendi piline, sonra komşu pillere
        for (let i = 0; i < n; i++) extra[i] -= chargeOne(i, extra[i]);
        let spare = extra.reduce((a, b) => a + b, 0);
        if (spare > 1e-9) { let sent = 0; for (let i = 0; i < n && spare - sent > 1e-9; i++) { const g = chargeOne(i, (spare - sent) * (1 - LINE_LOSS)); const gross = g / (1 - LINE_LOSS); sent += gross; R.shared += g; R.loss += gross - g; } for (let i = 0; i < n; i++) extra[i] *= spare ? (spare - sent) / spare : 0; }
        // c) Olağan günde ev önce kendi pilini kullanır (hat kaybı yok). Kesintide piller baştan ortaktır ki kritik yükler öne geçsin.
        if (!cut) for (let i = 0; i < n; i++) if (need[i] > 0) need[i] -= selfDis(i, need[i]);
        // d) Kalan eksik ortak pil havuzundan, doluluk oranında
        const lack = need.reduce((a, b) => a + b, 0), pool = soc.reduce((a, b) => a + b, 0) * eta * (1 - LINE_LOSS), g = Math.min(lack, pool);
        if (g > 1e-12) { const draw = g / (1 - LINE_LOSS) / eta, tot = soc.reduce((a, b) => a + b, 0); for (let i = 0; i < n; i++) soc[i] -= draw * soc[i] / tot; R.loss += draw - g; R.shared += g; flow.give += g; allocate(need, load, homes, sun, t, g, cut ? out.critical : null); }
      }
      let imp = 0, exp = 0; const lit = opts.trace ? new Uint8Array(n) : null;
      for (let i = 0; i < n; i++) {
        exp += extra[i];
        if (cut) { R.unserved += need[i]; const got = load[i][t] - need[i]; if (need[i] > load[i][t] * 0.5) R.darkHours++; if (got < load[i][t] * out.critical - 1e-9) R.criticalMiss++; } else imp += need[i];
        if (lit) lit[i] = cut && need[i] > load[i][t] * 0.5 ? 0 : 1;
      }
      R.imported += imp; if (cut) R.loss += exp; else R.exported += exp;
      if (R.trace) R.trace.push({ sun: sun[t], lit, imp, exp, give: flow.give, cut, soc: soc.reduce((a, b) => a + b, 0), need: want });
    }
    R.soc1 = soc.reduce((a, b) => a + b, 0); R.self = R.load ? 1 - (R.imported + R.unserved) / R.load : 0;
    return R;
  }
  /** amt enerjiyi eksiği olanlara dağıtır. Kesintide önce kritik yükler, sonra herkese aynı oran. */
  function allocate(need, load, homes, sun, t, amt, critical) {
    const n = need.length;
    if (critical !== null) {
      const crit = new Float64Array(n); let c = 0;
      for (let i = 0; i < n; i++) { const got = load[i][t] - need[i]; crit[i] = Math.max(0, load[i][t] * critical - got); c += crit[i]; }
      const g = Math.min(amt, c); if (c > 0) for (let i = 0; i < n; i++) need[i] -= crit[i] * g / c;
      amt -= g;
    }
    const D = need.reduce((a, b) => a + b, 0); if (D > 0 && amt > 0) { const k = Math.min(1, amt / D); for (let i = 0; i < n; i++) need[i] -= need[i] * k; }
  }
  return { HOURS, CITIES, LINE_LOSS, ROUND_TRIP, solarYear, neighbourhood, simulate };
});
