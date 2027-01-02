/* Whole-plant simulator. Every stream carries a full size distribution (36 classes, root-2 series, mm), water (t/h) and metal (t/h).
   Crushers: Whiten classification and breakage model. Mills: population balance with energy-normalised breakage rates.
   Cyclones: Plitt (1976). Flotation: size-by-size rates on the four-component ore of model.js. Settings with n = 0 are sized automatically. */
const Plant = (() => {
  const E = typeof Equip !== 'undefined' ? Equip : require('./equip.js'), M = typeof Model !== 'undefined' ? Model : require('./model.js');
  const NS = 36, S = Array.from({ length: NS + 1 }, (_, i) => 1449 / Math.SQRT2 ** i), X = S.slice(0, NS).map((s, i) => i === NS - 1 ? s / 1.8 : s / 2 ** 0.25);   // class i lies between S[i] and S[i+1]; the last class is everything finer
  const sum = a => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i]; return t; }, zero = () => new Float64Array(NS), cl = (v, a, b) => Math.min(b, Math.max(a, v)), clone = o => JSON.parse(JSON.stringify(o));
  const st = (m, w = 0, cu = 0) => ({ m, t: sum(m), w, cu }), mix = (...a) => { const m = zero(); let w = 0, c = 0; for (const s of a) if (s) { for (let i = 0; i < NS; i++) m[i] += s.m[i]; w += s.w; c += s.cu; } return st(m, w, c); };
  const scale = (s, f) => st(s.m.map(v => v * f), s.w * f, s.cu * f), withM = (m, w, g) => st(m, w, sum(m) * g), gr = s => s.t > 1e-9 ? s.cu / s.t : 0;
  // Size (mm) that a fraction q passes, by log interpolation; and the fraction passing a size
  function pq(s, q = 0.8) { const t = s.t; if (t < 1e-9) return 0; let c = t; for (let i = 0; i < NS; i++) { const n = c - s.m[i]; if (n / t <= q) { const a = Math.max(n / t, 1e-9), b = c / t, lo = i === NS - 1 ? S[i] / 4 : S[i + 1]; return b - a < 1e-12 ? S[i] : Math.exp(Math.log(lo) + (Math.log(S[i]) - Math.log(lo)) * (q - n / t) / (c / t - n / t)); } c = n; } return X[NS - 1]; }
  function passing(s, x) { let c = 0; for (let i = NS - 1; i >= 0; i--) { if (S[i] <= x) { c += s.m[i]; continue; } const lo = i === NS - 1 ? S[i] / 4 : S[i + 1]; if (lo < x) c += s.m[i] * Math.log(x / lo) / Math.log(S[i] / lo); break; } return s.t ? c / s.t : 0; }

  // JKMRC appearance table: % passing 1/n of the parent size for t10 = 10, 20, 30, stretched to other values of t10
  const TN = [1, 2, 4, 10, 25, 50, 75], TT = [[100, 49.6, 21.2, 10, 5.4, 3.3, 2.8], [100, 74.9, 45, 20, 10.3, 7.2, 5.7], [100, 85.2, 61.4, 30, 15.7, 10.8, 8.1]], BC = {};
  function tn(t10, n) {
    if (n <= 1) return 1; const row = r => { if (n > 75) return TT[r][6] / 100 * (75 / n) ** 0.7; let i = 0; while (TN[i + 1] < n) i++; const f = Math.log(n / TN[i]) / Math.log(TN[i + 1] / TN[i]); return (TT[r][i] + (TT[r][i + 1] - TT[r][i]) * f) / 100; };
    const at = (r, t) => 1 - (1 - Math.min(0.9999, row(r))) ** (Math.log(1 - t / 100) / Math.log(1 - (r + 1) / 10));
    if (t10 <= 10) return at(0, t10); if (t10 >= 30) return at(2, t10); const r = t10 < 20 ? 0 : 1, f = t10 / 10 - 1 - r; return row(r) * (1 - f) + row(r + 1) * f;
  }
  function brk(t10) { const k = Math.round(t10 * 2) / 2; if (BC[k]) return BC[k]; return BC[k] = X.map((x, j) => { const b = zero(); for (let i = j; i < NS; i++) b[i] = (i === j ? 1 : tn(k, x / S[i])) - (i === NS - 1 ? 0 : tn(k, x / S[i + 1])); return b; }); }

  function crush(f, e, p, hard) {
    const c = e.m, k1 = c.k1 * p.css, k2 = c.k2 * p.css, B = brk(cl((c.t10 + (p.force ? (p.force - 3.5) * 6 : 0)) * hard ** -0.4, 3, 45)), t = zero(), o = zero();
    for (let i = 0; i < NS; i++) { t[i] += f.m[i]; const x = X[i], C = x <= k1 ? 0 : x >= k2 ? 1 : 1 - ((k2 - x) / (k2 - k1)) ** 2.3, T = t[i] / (1 - B[i][i] * C), q = T * C; o[i] = T - q; for (let j = i + 1; j < NS; j++) t[j] += B[i][j] * q; }
    if (c.by) for (let i = 0; i < NS; i++) o[i] = o[i] * (1 - c.by) + f.m[i] * c.by;
    return st(o, f.w, f.cu);
  }
  const over = (f, h, eff, damp = 1) => { const d = Math.min(1, h * 0.12) , o = zero(); for (let i = 0; i < NS; i++) o[i] = f.m[i] * (X[i] >= h ? 1 : Math.exp(-eff * damp * ((h - X[i]) / (h + d)) ** 2)); return o; };
  const cut = (f, o, wf) => { const g = gr(f), u = f.m.map((v, i) => v - o[i]); return [withM(o, f.w * wf, g), withM(u, f.w * (1 - wf), g)]; };

  // Mill power at the shaft, kW. Ball and rod mills: Bond and Rowland. AG and SAG mills: Austin (1990), cylinder only.
  const spd = c => c * (1 - 0.1 / 2 ** (9 - 10 * c)), vol = p => Math.PI / 4 * p.D ** 2 * p.D * p.LD;
  const pTum = (p, e) => { const J = p.Jb / 100, V = vol(p); return p.n * (e.id === 'rod' ? 1.752 * p.D ** (1 / 3) * (6.3 - 5.4 * J) * p.cs / 100 * J * V * 5.8 : 4.879 * p.D ** 0.3 * (3.2 - 3 * J) * spd(p.cs / 100) * J * V * 4.65 * (e.f.rho || 7.8) / 7.8); };
  const pSag = (p, J, Jb, r) => 10.6 * p.D ** 2.5 * p.D * p.LD * (1 - 1.03 * J) * (0.7 * r / 0.8 * J + 0.6 * Jb * (7.75 - r / 0.8)) * spd(p.cs / 100);

  let KB = 0.39, KS = 0.42, SG = [5.5, 2.3, 0.6, 50, 2, 1.6];                                           // t/kWh at 1 mm. Set so that the copper plant needs the energy Morrell's equations give.
  const rate = (e, p, H, z = {}) => { const f = e.f, mu = (z.km || 1) * f.mu * (p.ball ? (p.ball / 65) ** 1.6 : 1), q = (z.kb || 1) * KB * f.e * (p.ball ? (65 / p.ball) ** 0.25 : 1) * 18.8 / H.Mib; return X.map(x => q * x ** (f.a + (z.ka || 0)) / (1 + (x / mu) ** f.L)); };
  function grind(f, e, p, H, comps, z = {}) {                                   // tumbling and stirred mills: perfect mixers in series
    const kw = e.k === 'stir' ? p.kw * p.n * 0.9 : z.kW || pTum(p, e) * (z.kw || 1), k = rate(e, p, H, z), B = brk(z.t10 || (e.k === 'stir' ? 10 : 20)), n = e.f.mix, one = v => { let a = v; for (let z = 0; z < n; z++) { const t = Float64Array.from(a), o = zero(), E1 = kw / Math.max(f.t, 1e-6) / n; for (let i = 0; i < NS; i++) { const s = i === NS - 1 ? 0 : k[i] * E1, P = t[i] / (1 + s * (1 - B[i][i])); o[i] = P; const q = P * s; if (q) for (let j = i + 1; j < NS; j++) t[j] += B[i][j] * q; } a = o; } return a; };
    return comps ? { kw, c: comps.map(one) } : { kw, s: st(one(f.m), f.w, f.cu) };
  }
  // AG and SAG mills: breakage plus grate discharge, with the filling that balances the feed
  function sagmill(f, e, p, H) {
    const V = vol(p), r = H.rho, Jb = (p.Jb || 0) / 100, B = brk(22), q = KS * 19.4 / H.Mia, auto = Jb < 0.02, bq = Math.min(1, (Jb / 0.1) ** 0.5), F = f.t / p.n, m = f.m.map(v => v / p.n);
    const k = X.map(x => q * (x ** 0.9 / (1 + (x / SG[0]) ** SG[1]) * (0.35 + 0.65 * bq) + SG[2] * (x / 100) ** 1.1 * (19.4 / H.Mia) ** -0.3)), D = X.map(x => x <= SG[4] ? SG[3] : x >= p.grate ? 0 : SG[3] * (1 - Math.log(x / SG[4]) / Math.log(p.grate / SG[4])) ** SG[5]);
    const at = J => { const h = Math.max(1e-6, (J - Jb) * V * 0.6 * r), P = pSag(p, J, Jb, r), t = Float64Array.from(m), o = zero(); let tot = 0; for (let i = 0; i < NS; i++) { const K = i === NS - 1 ? 0 : k[i] * P / h, y = t[i] / (K * (1 - B[i][i]) + D[i] + 1e-9); tot += y; o[i] = y * D[i]; const z = y * K; if (z) for (let j = i + 1; j < NS; j++) t[j] += B[i][j] * z; } return { d: tot - h, P, o }; };
    let lo = Jb + 0.002, J = 0, full = true; const top = 0.45;
    for (let j = lo; j <= top; j += 0.012) { if (at(j).d <= 0) { full = false; J = j; break; } lo = j; }
    if (!full) for (let i = 0, a = lo, b = J; i < 22; i++) { J = (a + b) / 2; at(J).d <= 0 ? b = J : a = J; } else J = top;
    const z = at(J), g = F / Math.max(sum(z.o), 1e-9), o = z.o.map(v => v * g * p.n);
    return { s: st(o, f.w, f.cu), kw: z.P * p.n, J, full, Jb };
  }

  // Plitt's cyclone equations. Dimensions in cm, flow per cyclone in L/min, cut in µm, pressure in kPa.
  function cyclone(f, p, r, fixed, z = {}) {
    if (z.KD) return nag(f, p, r, fixed, z);
    const Dc = p.Dc / 10, Di = p.Di ? p.Di / 10 : 0.25 * Dc, Do = p.Do / 100 * Dc, Du = p.Du / 100 * Dc, h = p.h ? p.h / 10 : 3.5 * Dc, q = (f.t / r + f.w) * 1000 / 60, phi = f.t / r / (f.t / r + f.w), Cv = phi * 100, rp = (f.t + f.w) / (f.t / r + f.w);
    const c = (z.p || 1) * 1.88 * Math.exp(0.0055 * Cv) / (Dc ** 0.37 * Di ** 0.94 * h ** 0.28 * (Du * Du + Do * Do) ** 0.87), n = fixed || Math.max(0.05, q / (90 / c) ** (1 / 1.78)), Q = q / n, P = c * Q ** 1.78;
    const d50 = (z.d || 1) * FC * 50.5 * Dc ** 0.46 * Di ** 0.6 * Do ** 1.21 * Math.exp(0.063 * Cv) / (Du ** 0.71 * h ** 0.38 * Q ** 0.45 * (r - 1) ** 0.5), Hd = P / 9.81 / rp;
    const Sp = (z.s || 1) * 1.9 * (Du / Do) ** 3.31 * h ** 0.54 * (Du * Du + Do * Do) ** 0.36 * Math.exp(0.0054 * Cv) / (Hd ** 0.24 * Dc ** 1.11), Rv = Sp / (1 + Sp), m = (z.m || 1) * 1.94 * Math.exp(-1.58 * Rv) * (Dc * Dc * h / Q) ** 0.15;
    const y = X.map(x => 1 - Math.exp(-0.693 * (x * 1000 / d50) ** m)); let Sc = 0; for (let i = 0; i < NS; i++) Sc += f.m[i] * y[i]; Sc /= Math.max(f.t, 1e-9);
    const raw = (Rv - phi * Sc) / (1 - phi - 0 + phi * (1 - Sc)), Rf = cl(raw, 0.08, 0.9), o = f.m.map((v, i) => v * (Rf + (1 - Rf) * y[i])), [u, v] = cut(f, o, Rf);
    return { u, o: v, n, P, d50, Rf, rope: raw < 0.08, us: u.t / (u.t + u.w) };
  }

  // Nageswararao's cyclone model, used once its constants have been fitted to a plant survey. Lengths in m, flow m³/h, pressure kPa. z = {KD, KQ, KW, al}
  function nag(f, p, r, fixed, z) {
    const D = p.Dc / 1000, o = p.Do / 100, u = p.Du / 100, i = p.Di ? p.Di / p.Dc : 0.25, L = p.Lc ? p.Lc / p.Dc : 0.8, th = p.cone || 20, q = f.t / r + f.w, Cv = f.t / r / q, rp = (f.t + f.w) / q, lam = 10 ** (1.82 * Cv) / (8.05 * (1 - Cv) ** 2);
    const g = z.KQ * D ** 2 * o ** 0.68 * i ** 0.45 * L ** 0.2 * th ** -0.1 / rp ** 0.5, n = fixed || Math.max(0.05, q / (g * 90 ** 0.5)), P = (q / n / g) ** 2, e = P / (rp * 9.81 * D);
    const d50 = z.KD * D ** 0.35 * o ** 0.52 * u ** -0.5 * i ** 0.2 * L ** 0.2 * th ** 0.15 * e ** -0.22 * lam ** 0.93 * 1e6, raw = z.KW * o ** -1.19 * u ** 2.4 * i ** -0.5 * L ** 0.22 * th ** -0.24 * e ** -0.53 * lam ** 0.27, Rf = cl(raw, 0.05, 0.9), a = Math.exp(z.al);
    const m = f.m.map((v, j) => { const x = X[j] * 1000 / d50, E = x > 40 ? 0 : (a - 1) / (Math.exp(Math.min(600, z.al * x)) + a - 2); return v * (1 - (1 - Rf) * E); }), [U, V] = cut(f, m, Rf);
    return { u: U, o: V, n, P, d50, Rf, rope: raw < 0.05, us: U.t / (U.t + U.w) };
  }

  const FC = 0.9;                                                        // plant tuning factor on Plitt's cut size
  const PUMP = (s, head) => (s.t + s.w) / 3.6 * 9.81 * head / 1000 / M.DUTY.pump / M.DUTY.motor, mo = 1 / M.DUTY.motor;
  const wat = (t, sol) => t * (1 - sol) / sol;

  /* ---------- stations ---------- */
  const FLT = ['mech', 'self', 'column', 'jameson', 'hydro'], THK = ['thhr', 'thconv', 'thhd', 'thpaste', 'lam', 'none'];
  const ORE = { c1: ['Primary crushing', ['gyratory', 'jaw', 'impact', 'sizer', 'breaker', 'cone', 'none']], c2: ['Secondary crushing', ['none', 'cone', 'impact', 'jaw', 'hpgr']], c3: ['Tertiary crushing', ['none', 'conesh', 'hpgr', 'vsi', 'cone']], sc: ['Closing screen', ['vscreen', 'banana', 'grizzly', 'none']], pre: ['Waste rejection', ['none', 'dms', 'sorter']],
    m1: ['Primary grinding', ['sag', 'ag', 'rod', 'ball', 'none']], pc: ['Pebble crushing', ['conesh', 'cone', 'hpgr', 'none']], m2: ['Secondary grinding', ['ball', 'pebm', 'vert', 'isa', 'none']], cl: ['Classification', ['cyclone', 'fscreen', 'spiralc', 'none']], gr: ['Gravity or flash recovery', ['none', 'knel', 'flash']],
    co: ['Conditioning', ['cond', 'none']], R: ['Rougher', FLT], S: ['Scavenger', [...FLT, 'none']], rg: ['Regrinding', ['none', 'vert', 'isa', 'ball']], C: ['Cleaner', [...FLT, 'none']], RC: ['Recleaner', [...FLT, 'none']],
    ct: ['Concentrate thickening', THK], fi: ['Concentrate filtration', ['press', 'ceram', 'disc', 'drum', 'belt', 'sbowl', 'none']], tt: ['Tailings thickening', THK], td: ['Tailings disposal', ['dam', 'pdep', 'stack', 'fill']] };
  const COAL = { c1: ['Raw coal crushing', ['sizer', 'breaker', 'jaw', 'impact', 'gyratory', 'cone', 'none']], ds: ['Desliming', ['deslime', 'sieve', 'none']], cc: ['Coarse coal cleaning', ['dmc', 'bath', 'jig', 'none']], sm: ['Small coal cleaning', ['none', 'spiral', 'tbs']],
    co: ['Conditioning', ['cond', 'none']], R: ['Coal flotation', FLT], ct: ['Clean coal thickening', THK], fi: ['Clean coal dewatering', ['sbowl', 'disc', 'press', 'belt', 'drum', 'ceram', 'none']], tt: ['Tailings thickening', THK], td: ['Tailings disposal', ['dam', 'pdep', 'stack', 'fill']] };
  const stations = ore => ore === 'coal' ? COAL : ORE;

  // Feed for each ore. f80 and top in mm; Mia, Mib: Morrell indices; Ai: Bond abrasion index; clay 0 low, 1 some, 2 high; grg: free gold share. pre: share of mass and of metal rejected by coarse sorting.
  const FEED = {
    copper: { pyr: 4, f80: 500, top: 1000, Mia: 19.4, Mib: 18.8, Ai: 0.25, clay: 0, moist: 3, grg: 0, pre: [0.12, 0.06] }, gold: { f80: 400, top: 800, Mia: 19, Mib: 19.5, Ai: 0.35, clay: 0, moist: 3, grg: 35, pre: [0.25, 0.06] },
    silver: { f80: 350, top: 700, Mia: 18, Mib: 18.5, Ai: 0.35, clay: 0, moist: 3, grg: 0, pre: [0.25, 0.06] }, platinum: { f80: 350, top: 700, Mia: 21, Mib: 23, Ai: 0.45, clay: 0, moist: 3, grg: 0, pre: [0.3, 0.07] },
    nickel: { f80: 450, top: 900, Mia: 19, Mib: 18, Ai: 0.2, clay: 0, moist: 3, grg: 0, pre: [0.15, 0.06] }, zinc: { f80: 350, top: 700, Mia: 15, Mib: 14.5, Ai: 0.15, clay: 0, moist: 3, grg: 0, pre: [0.3, 0.04] },
    lead: { zn: 3.5, f80: 350, top: 700, Mia: 14, Mib: 13.5, Ai: 0.15, clay: 0, moist: 3, grg: 0, pre: [0.35, 0.04] }, coal: { f80: 160, top: 500, Mia: 8, Mib: 10, Ai: 0.03, clay: 1, moist: 6, grg: 0, pre: [0, 0], feed: 1250 }
  };
  const FV = { t: ['Feed rate', 't/h', 20, 6000, 10], head: ['Head grade', '', 0, 100, 0.1], pyr: ['Pyrite', '%', 0, 60, 0.5], zn: ['Zinc in the ore', '%', 0, 20, 0.1], f80: ['Feed F80', 'mm', 20, 900, 10], Mia: ['Coarse grinding index, Mia', 'kWh/t', 5, 35, 0.5], Mib: ['Fine grinding index, Mib', 'kWh/t', 5, 35, 0.5], Ai: ['Abrasion index', '', 0.01, 0.9, 0.01], moist: ['Moisture', '%', 0, 15, 0.5], clay: ['Clay', '', 0, 2, 1], grg: ['Free gold', '% of gold', 0, 80, 5], P5: ['Grind that leaves 5% silica, P5', 'µm', 20, 150, 1] };

  const def = (id, v = {}) => { const e = E[id], p = {}, D0 = { css: e.ref, n: e.k === 'tumble' || e.k === 'sag' || e.k === 'stir' ? 1 : 0, size: 1, force: 3.5, ap: e.k === 'class' ? 150 : e.k === 'desl' ? 0.5 : id === 'grizzly' ? 100 : 12, D: e.k === 'thick' ? Math.min(30, e.p.D[3]) : e.k === 'sag' ? 8 : id === 'rod' ? 4 : 5, LD: e.k === 'sag' ? 0.5 : 1.5, Jb: id === 'sag' ? 12 : id === 'rod' ? 38 : 33, cs: id === 'rod' ? 65 : 74, grate: 60, ball: 65, kw: 1000, Dc: 500, Do: 35, Du: 24, fs: id === 'cyclone' ? 56 : 40, d50: 150, cut: 30, ret: id === 'pdep' ? 10 : 40, A: 120, sg: e.sg || 1.6, nc: id === 'jameson' ? 1 : 5, v: 100, jg: 1.2, froth: 20, dph: 0 };
    for (const k in e.p) p[k] = k in v ? v[k] : D0[k]; return { e: id, p }; };
  function design(ore) {
    const T = {
      copper: ['gyratory', 'none', 'none', 'none', 'sag', 'conesh', 'ball', 'press'], gold: ['jaw', 'none', 'none', 'none', 'sag', 'conesh', 'ball', 'press'], silver: ['jaw', 'cone', 'conesh', 'vscreen', 'none', 'none', 'ball', 'press'], platinum: ['jaw', 'cone', 'hpgr', 'vscreen', 'none', 'none', 'ball', 'press'],
      nickel: ['gyratory', 'none', 'none', 'none', 'sag', 'conesh', 'ball', 'press'], zinc: ['jaw', 'none', 'none', 'none', 'sag', 'none', 'ball', 'press'], lead: ['jaw', 'cone', 'conesh', 'vscreen', 'none', 'none', 'ball', 'press'] }[ore];
    return M.withOre(ore, o => {
      const x = M.base(), f = clone(FEED[ore]), d = { ore, feed: { t: f.feed || x.feed, head: x.head, ...f }, re: { collector: x.collector, frother: x.frother, ph: x.ph, fsol: 35 }, s: {} }, fb = (k, a, z) => { const b = M.BANKS[k]; return def('mech', { nc: b.n, v: b.v, jg: +(x.jg * a).toFixed(2), froth: Math.round(x.froth * z), dph: ore === 'copper' && z > 1.5 ? 1.2 : 0 }); };
      delete d.feed.feed; const s = d.s;
      if (o.coal) { s.c1 = def('sizer', { css: 60 }); s.ds = def('deslime'); s.cc = def('dmc', { sg: 1.55 }); s.sm = def('none'); s.co = def('cond'); s.R = fb('R', 1, 1); s.ct = def('thhr', { D: 22 }); s.fi = def('sbowl'); s.tt = def('thhr', { D: 18 }); s.td = def('dam'); return d; }
      s.c1 = def(T[0], { css: T[0] === 'gyratory' ? 165 : T[1] === 'none' ? 130 : 90, size: ore === 'nickel' ? 0 : 1 }); s.c2 = def(T[1], { css: T[2] === 'hpgr' ? 28 : 32, size: 1 }); s.c3 = def(T[2], { css: T[2] === 'hpgr' ? 35 : 11, size: T[2] === 'hpgr' ? 1 : 0 }); s.sc = def(T[3], { ap: T[2] === 'hpgr' ? 8 : 12 }); s.pre = def('none');
      s.m1 = def(T[4]); s.pc = def(T[5], { css: 12, size: 0 }); s.m2 = def(T[6]); s.cl = def('cyclone'); s.gr = def('none'); s.co = def('cond'); s.R = fb('R', 1, 1); s.S = fb('S', 1.15, 0.7); s.rg = def('none'); s.C = fb('C', 0.75, 1.6); s.RC = fb('RC', 0.7, 1.7);
      if (ore === 'copper') { d.re.ph = 10.8; s.C.p.dph = s.RC.p.dph = 1; s.rg = def('vert', { kw: 2000 }); }          // most copper plants regrind and add lime before cleaning
      if (ore === 'nickel') { s.R.p.nc = 9; s.R.p.v = 300; s.C.p.nc = 6; s.C.p.v = 100; } s.ct = def('thhr', { D: { copper: 18, nickel: 18, gold: 14, zinc: 14 }[ore] || 8 }); s.fi = def(T[7], { A: 100 }); s.tt = def('thhr', { D: ore === 'copper' ? 60 : 35 }); s.td = def('dam'); Object.assign(s, clone(SIZED[ore] || {})); return d;
    });
  }
  let SIZED = {"copper":{"m1":{"e":"sag","p":{"D":11,"LD":0.5,"n":1,"Jb":12,"cs":74,"grate":60}},"m2":{"e":"ball","p":{"D":8.3,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":840,"Do":35,"Du":24,"fs":56,"n":0}}},"gold":{"m1":{"e":"sag","p":{"D":7.9,"LD":0.5,"n":1,"Jb":12,"cs":74,"grate":60}},"m2":{"e":"ball","p":{"D":6.8,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":330,"Do":35,"Du":24,"fs":56,"n":0}}},"silver":{"m2":{"e":"ball","p":{"D":5.8,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":340,"Do":35,"Du":24,"fs":56,"n":0}}},"platinum":{"m2":{"e":"ball","p":{"D":7.6,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":710,"Do":35,"Du":24,"fs":56,"n":0}}},"nickel":{"m1":{"e":"sag","p":{"D":9,"LD":0.5,"n":1,"Jb":12,"cs":74,"grate":60}},"m2":{"e":"ball","p":{"D":7.4,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":500,"Do":35,"Du":24,"fs":56,"n":0}}},"zinc":{"m1":{"e":"sag","p":{"D":7.1,"LD":0.5,"n":1,"Jb":12,"cs":74,"grate":60}},"m2":{"e":"ball","p":{"D":5.5,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":280,"Do":32,"Du":24,"fs":56,"n":0}}},"lead":{"m2":{"e":"ball","p":{"D":5.3,"LD":1.5,"n":1,"Jb":33,"cs":74,"ball":65}},"cl":{"e":"cyclone","p":{"Dc":360,"Do":35,"Du":24,"fs":56,"n":0}}}};

  /* ---------- one full run ---------- */
  function run(d, lite) { return M.withOre(d.ore, o => sim(d, o, lite)); }
  function feedStream(d, o) {
    const f = d.feed, m = zero(), g = o.coal ? 1 - f.head / 100 : f.head / o.gr.k; oreFor(o, f);
    if (f.sieve && f.sieve.length > 1) { const a = f.sieve.slice().sort((p, q) => q[0] - p[0]), at = x => { if (x >= a[0][0]) return a[0][1]; for (let i = 1; i < a.length; i++) if (x >= a[i][0]) return a[i][1] + (a[i - 1][1] - a[i][1]) * Math.log(x / a[i][0]) / Math.log(a[i - 1][0] / a[i][0]); const z = a[a.length - 1]; return z[1] * (x / z[0]) ** 0.7; }; const T = a[0][1]; for (let i = 0; i < NS; i++) m[i] = (Math.min(T, at(S[i])) - (i === NS - 1 ? 0 : at(S[i + 1]))) / T; m[0] += 1 - sum(m); }
    else { const n = o.coal ? 0.45 : 0.85, k = f.f80 / 1.609 ** (1 / n), R = x => 1 - Math.exp(-((x / k) ** n)), top = Math.min(S[0], Math.max(f.f80 * 2, 30)), T = R(top); for (let i = 0; i < NS; i++) m[i] = Math.max(0, Math.min(1, R(S[i]) / T) - (i === NS - 1 ? 0 : Math.min(1, R(S[i + 1]) / T))); }
    const t = sum(m); return withM(m.map(v => v / t * f.t), f.t * f.moist / (100 - f.moist), g);
  }

  function sim(d, o, lite) {
    let fl_ = null;
    const f = d.feed, s = d.s, U = {}, H = { Mia: f.Mia, Mib: f.Mib, Mic: 7.2 * f.Mia / 19.4, Mih: 13.9 * f.Mia / 19.4, rho: o.coal ? 1.55 : 1 / ((1 - 0.05) / o.rho[2] + 0.05 / o.rho[1]) }, hard = f.Mia / 19.4, econ = M.ECON;
    const eq = k => s[k] && s[k].e !== 'none' ? E[s[k].e] : null, F = feedStream(d, o), rows = [];
    const unit = (k, i, u, kw, facts = [], x = {}) => { U[k] = { in: i, out: u, kw, facts, msg: [], ...x }; return U[k]; }, say = (k, l, t) => { if (U[k]) U[k].msg.push([l, t]); }, n0 = (v, dp = 0) => v.toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: v && Math.abs(v) < 10 ? dp : 0 }), mm = x => x >= 1 ? n0(x, x < 10 ? 1 : 0) + ' mm' : n0(x * 1000) + ' µm';
    unit('feed', [], [['Feed', F]], 0, [['F80', mm(pq(F))], ['Top size', mm(pq(F, 0.98))]]);
    const comm = (k, a, b, x = {}) => {                                  // checks and power shared by all crushers
      const e = eq(k), p = s[k].p, z = e.sz[Math.min(p.size, e.sz.length - 1)], F8 = pq(a), P8 = pq(b), top = pq(a, 0.98), cap = z[2] * (p.css / e.ref) * (o.coal ? 0.75 : 1), n = p.n || Math.max(1, Math.ceil(a.t / cap - 1e-6)), ut = a.t / cap / n, um = 1000;
      const hp = e.id === 'hpgr', Sx = (hp ? 35 : 55) * (Math.max(F8, P8 * 1.02) * um * P8 * um) ** -0.2, K = x.closed ? 1 : 1.19, w = F8 > P8 * 1.02 ? Sx * K * M.morrell(hp ? H.Mih : H.Mic, P8 * um, F8 * um) * (e.id === 'vsi' || e.id === 'impact' ? 1.5 : 1) : 0.02, kw = Math.max(w, 0.05) * a.t + n * z[3] * 0.12, u = unit(k, x.in || [['Feed', a]], x.out || [['Product', b]], kw * mo, [['Feed F80', mm(F8)], ['Product P80', mm(P8)], ['Reduction ratio', n0(F8 / P8, 1)], ['Machines', n + (p.n ? '' : ', sized for you')], ['Load', n0(ut * 100) + '% of capacity'], ['Energy', n0(kw / a.t, 2) + ' kWh/t']], { n, ut, wk: { s: a, o: b, n, closed: !!x.closed } });
      const lim = z[1] * (hp ? 1 : 0.85); if (top > lim * 1.03) say(k, 2, `The largest rocks are about ${mm(top)}, but this size takes ${mm(lim)}. They would jam the opening. Choose a larger machine or crush before it.`);
      if (ut > 1.005) say(k, 2, `Overloaded: it receives ${n0(ut * 100)}% of what it can pass.`); else if (ut < 0.35) say(k, 1, `Only ${n0(ut * 100)}% loaded. A smaller machine would do.`);
      if (F8 < p.css * (hp ? 0.25 : 0.8)) say(k, 2, 'The feed is already finer than the gap, so this machine does almost nothing here.'); else if (F8 / P8 > e.rr) say(k, 1, `A reduction ratio of ${n0(F8 / P8, 1)} is more than this machine normally gives (about ${e.rr}).`);
      if (kw / n > z[3]) say(k, 2, `It needs about ${n0(kw / n)} kW a machine and has ${n0(z[3])} kW installed.`);
      if (f.Ai > e.ai) say(k, e.ai < 0.2 ? 2 : 1, `Abrasion index ${f.Ai} is above about ${e.ai}, so wear parts will not last.`);
      if (e.soft && H.Mia > 11) say(k, 2, e.rock ? 'It breaks soft coal by dropping it. This ore is too hard to break that way.' : 'This ore is too hard for a roll sizer, which suits rock below about 120 MPa.');
      if (f.clay > e.clay) say(k, f.clay - e.clay > 1 ? 2 : 1, 'Clay will pack the chamber and choke it.'); if (!e.clay && f.moist > 8) say(k, 1, `Moisture of ${f.moist}% makes fines stick in the chamber.`); return u;
    };
    let cur = F, reject = null; const stop = [];
    if (eq('c1')) { let b = crush(cur, eq('c1'), s.c1.p, hard); if (eq('c1').rock && o.coal) { const r = scale(b, 0.04); r.cu = r.t * 0.25; const q = scale(b, 0.96); q.cu = b.cu - r.cu; comm('c1', cur, b, { out: [['Crushed coal', q], ['Rock', r]] }); reject = r; b = q; } else comm('c1', cur, b); cur = b; } else { unit('c1', [['Feed', cur]], [['Product', cur]], 0); }
    if (o.coal) return coal();

    const last = eq('c3') ? 'c3' : eq('c2') ? 'c2' : null, SC = eq('sc');
    for (const k of ['c2', 'c3']) {
      if (!eq(k)) { unit(k, [['Feed', cur]], [['Product', cur]], 0); continue; }
      if (k !== last || !SC) { const b = crush(cur, eq(k), s[k].p, hard); comm(k, cur, b); if (k === 'c3') say(k, 1, 'With no closing screen, coarse rock slips through to the mill.'); cur = b; continue; }
      const p = s.sc.p, damp = f.moist > 5 && p.ap < 10 ? 0.5 : 1; let ov = zero(), a, b, u, v;
      for (let i = 0, er = 1; i < 120 && er > 1e-6; i++) { a = withM(ov, wat(sum(ov) || 0, 1 - f.moist / 100), gr(cur)); b = crush(a, eq(k), s[k].p, hard); v = mix(cur, b); const q = over(v, p.ap, SC.eff, damp), t = sum(q); er = Math.abs(t - sum(ov)) / f.t; ov = q; if (t > f.t * 25) break; }
      u = withM(v.m.map((z, i) => z - ov[i]), cur.w, gr(cur)); u.cu = cur.cu; a.w = b.w = a.t * f.moist / (100 - f.moist); v.w = cur.w + b.w; comm(k, a, b, { closed: 1, in: [['Screen oversize', a]] });
      const cl_ = a.t / cur.t, area = u.t / (7.6 * p.ap ** 0.53 * SC.a); unit('sc', [['New feed', cur], ['Crusher product', b]], [['Undersize', u], ['Oversize to crusher', a]], v.t * 0.05, [['Opening', mm(p.ap)], ['Undersize P80', mm(pq(u))], ['Recirculating load', n0(cl_ * 100) + '%'], ['Screen area', n0(area) + ' m²']]);
      if (cl_ > 3.5) say('sc', 2, `The recirculating load is ${n0(cl_ * 100)}%. The crusher setting is too wide for this opening, so rock goes round and round.`); if (SC.min && p.ap < SC.min) say('sc', 2, `Grizzly bars are not used below about ${SC.min} mm. Fit a vibrating screen.`); if (damp < 1) say('sc', 1, 'Damp fines will blind an opening this small.');
      if (Math.abs(u.t - cur.t) / cur.t > 0.01) say('sc', 2, 'The crushing loop cannot pass the feed.'); const back = cur.t / u.t; cur = st(u.m.map(z => z * back), cur.w, cur.cu);
    }
    if (!U.sc) { unit('sc', [['Feed', cur]], [['Product', cur]], 0, []); if (SC) say('sc', 2, 'There is no secondary or tertiary crusher to take the oversize, so this screen has no job.'); }
    if (eq('pre')) {
      const e = eq('pre'), [rm, rl] = f.pre, a = cur, r = zero(); let inr = 0; for (let i = 0; i < NS; i++) if (X[i] >= e.lo && X[i] <= e.hi) inr += a.m[i]; for (let i = 0; i < NS; i++) if (X[i] >= e.lo && X[i] <= e.hi) r[i] = a.m[i] * rm * (e.id === 'sorter' ? 0.9 : 1);
      const R = st(r, 0, 0); R.cu = a.cu * rl * inr / a.t * (e.id === 'sorter' ? 1.2 : 1); R.w = R.t * 0.08; const K = st(a.m.map((v, i) => v - r[i]), 0, a.cu - R.cu); K.w = Math.max(a.w - R.w, K.t * 0.05); const nW = K.w + R.w - a.w;
      unit('pre', [['Crushed ore', a], ...(nW > 0.01 ? [['Water', st(zero(), nW)]] : [])], [['Ore kept', K], ['Waste rejected', R]], a.t * (e.id === 'dms' ? 1.5 : 1), [['Mass rejected', n0(R.t / a.t * 100, 1) + '%'], ['Metal lost', n0(R.cu / a.cu * 100, 1) + '%'], ['Upgrade', n0(gr(K) / gr(a), 2) + ' times'], ['Feed in its size range', n0(inr / a.t * 100) + '%']]);
      if (inr / a.t < 0.5) say('pre', 2, `Only ${n0(inr / a.t * 100)}% of the feed is between ${e.lo} and ${e.hi} mm. The rest cannot be sorted.`); if (rm < 0.2) say('pre', 1, 'Mineral is spread finely through this ore, so few rocks are barren.'); if (e.id === 'sorter' && a.t > 1500) say('pre', 1, `At ${n0(a.t)} t/h this needs at least ${Math.ceil(inr / 300)} sorters.`); cur = K; cur.nw = nW; reject = R;
    } else unit('pre', [['Feed', cur]], [['Product', cur]], 0);

    /* grinding */
    const W = {}; const F0 = cur, mill = (a, k) => { const e = eq(k), p = s[k].p; if (e.k === 'sag') return sagmill(a, e, p, H); return grind(a, e, p, H, null, e.id === 'ball' && d.fit || {}); }, MS = 0.72;
    const wet = (a, ms = MS) => { const need = wat(a.t, ms), add = Math.max(0, need - a.w); return [st(a.m, a.w + add, a.cu), add]; };
    // SAG or AG mill with its pebble loop, or any other mill in one pass
    let pebS = null;
    const primary = a => {
      const e = eq('m1'); if (e.k !== 'sag') { const [b, w] = wet(a), z = mill(b, 'm1'); return { s: z.s, kw: z.kw, w, a: b, z }; }
      let pb = pebS || zero(), z, b, w, u, q, c; for (let i = 0, er = 1; i < 60 && er > 1e-5; i++) { const g = gr(a), P = withM(pb, 0, g); c = eq('pc') ? crush(P, eq('pc'), s.pc.p, hard) : P; c.w = P.w = P.t * 0.05;[b, w] = wet(mix(a, c)); z = mill(b, 'm1'); q = over(z.s, 12, 14); er = Math.abs(sum(q) - sum(pb)) / a.t; pb = pb.map((v, j) => v + 0.7 * (q[j] - v)); if (sum(pb) > a.t * 1.5) break; }
      pebS = pb; const g = gr(a), P = withM(pb, sum(pb) * 0.05, g); u = withM(z.s.m.map((v, j) => v - q[j]), 0, g); const k = a.t / Math.max(u.t, 1e-9); u = st(u.m.map(v => v * k), z.s.w - P.w, a.cu); return { s: u, kw: z.kw, w, a: b, z, peb: P, pc: c };
    };
    const closeBy = eq('m2') ? 'm2' : eq('m1') ? 'm1' : null, CL = eq('cl'); let pr = null, x0 = F0, UF = null, c = null, grv = null, m2z = null, cf, add2 = 0, sump = 0;
    if (eq('m1') && closeBy !== 'm1') { pr = primary(F0); x0 = pr.s; }
    const G0 = gr(F0), cls = a => { const p = s.cl.p, w = Math.max(a.w, wat(a.t, p.fs / 100)); sump = w - a.w; cf = st(a.m, w, a.cu); if (CL.id === 'cyclone') return cyclone(cf, p, H.rho, lockN || p.n, d.fit || {}); if (CL.id === 'fscreen') { const o_ = over(cf, p.ap / 1000, 9), [u, v] = cut(cf, o_, 0.18); return { u, o: v, us: u.t / (u.t + u.w), area: cf.t / 8 }; } const y = X.map(x => 1 - Math.exp(-0.693 * (x * 1000 / p.d50) ** 1.7)), o_ = cf.m.map((v, i) => v * (0.25 + 0.75 * y[i])), [u, v] = cut(cf, o_, 0.25); return { u, o: v, us: u.t / (u.t + u.w) }; };
    let lockN = 0, over_ = false;
    if (closeBy && CL) {
      const loop = () => { for (let i = 0, er = 1; i < 260 && er > 2e-7; i++) {
        let a; if (closeBy === 'm2') { if (UF) { const [b, w] = wet(UF, eq('m2').id === 'ball' && d.fit && d.fit.ms || MS); add2 = w; m2z = mill(b, 'm2'); m2z.a = b; a = mix(x0, m2z.s); } else a = x0; } else { pr = primary(UF ? mix(F0, UF) : F0); a = pr.s; }
        c = cls(a); const nu = c.u; er = UF ? nu.m.reduce((q, v, j) => q + Math.abs(v - UF.m[j]), 0) / f.t : 1; if (nu.t > f.t * 12) { over_ = true; UF = nu; break; }
        UF = UF ? st(UF.m.map((v, j) => v + 0.85 * (nu.m[j] - v)), UF.w + 0.85 * (nu.w - UF.w), 0) : nu; UF.cu = UF.t * G0; } };
      loop(); if (CL.id === 'cyclone' && !s.cl.p.n && c && !over_) { lockN = Math.max(1, Math.round(c.n)); loop(); }
      const k = F0.t / Math.max(c.o.t, 1e-9); if (Math.abs(k - 1) > 0.02) over_ = true; c.o = st(c.o.m.map(v => v * k), c.o.w, F0.cu);
    } else { if (closeBy === 'm2') { const [b, w] = wet(x0); add2 = w; m2z = mill(b, 'm2'); m2z.a = b; x0 = m2z.s; } else if (closeBy === 'm1') { pr = primary(F0); x0 = pr.s; } }
    if (eq('m1')) {
      const e = eq('m1'), p = s.m1.p, a = pr.a, z = pr.z, E1 = z.kw / F0.t, tp = pq(closeBy === 'm1' && UF ? F0 : a); unit('m1', [['New feed', F0], ...(closeBy === 'm1' && UF ? [['Classifier return', UF]] : []), ...(pr.pc ? [['Pebbles back', pr.pc]] : []), ['Water', st(zero(), pr.w)]], [['Product', pr.s], ...(pr.peb ? [['Pebbles', pr.peb]] : [])], z.kw * mo, [['Feed F80', mm(tp)], ['Product P80', mm(pq(pr.s))], ['Power at the shaft', n0(z.kw) + ' kW'], ['Energy', n0(E1, 1) + ' kWh/t of new feed'], ...(e.k === 'sag' ? [['Filling', n0(z.J * 100, 1) + '% of volume'], ['Pebbles', n0(pr.peb.t / F0.t * 100) + '% of feed']] : [])], { wk: { s: a, z, o: z.s, per: F0.t, peb: e.k === 'sag' ? pr.peb : null, feedS: closeBy === 'm1' && UF ? F0 : a } });
      if (e.k === 'sag') { if (z.full) stop.push('m1'), say('m1', 2, 'Overloaded: the mill fills faster than it can grind and power falls. Use a larger mill, crush finer, or feed less. Results after it are not reliable.'); else if (z.J > 0.35) say('m1', 1, `Filling is ${n0(z.J * 100)}%. Above about 35% the mill is close to overloading.`); else if (z.J < Math.max(0.17, z.Jb + 0.05)) say('m1', 1, `Filling is only ${n0(z.J * 100)}%, so ${z.Jb ? 'balls strike the liners' : 'there is too little rock to grind with'}. Use a smaller mill.`);
        if (tp < 40) say('m1', 2, `The feed F80 is ${mm(tp)}. There are too few large rocks to act as grinding media${e.auto ? ', so an AG mill cannot work' : ''}.`); else if (tp < 70) say('m1', 1, 'The feed is finer than usual for this mill.'); if (tp > 250) say('m1', 1, 'The feed is coarser than usual. Tighten the primary crusher.'); if (e.auto && H.Mia < 14) say('m1', 2, 'The ore is too soft to grind itself: rocks break down before they can act as media.');
        if (z.kw / p.n > 28000) say('m1', 2, `Power of ${n0(z.kw / p.n / 1000, 1)} MW a mill is above the largest in service, about 28 MW.`); if (pr.peb.t / F0.t > 0.35) say('m1', 1, eq('pc') ? 'A very high pebble rate is going round.' : 'Critical-size pebbles are building up. A pebble crusher would help.'); }
      else if (tp > e.fmax * 1.05) say('m1', 2, `The feed F80 is ${mm(tp)}. This mill takes up to about ${e.fmax} mm, so coarse rock stays unground.`);
      if (e.id === 'rod' && p.D > 4.3) say('m1', 1, 'Rods longer than about 6 m bend and tangle.'); if (e.id === 'rod' && closeBy === 'm1' && CL) say('m1', 1, 'Rod mills normally run in open circuit ahead of a ball mill.'); if (e.id === 'ball' && z.kw / p.n > 22000) say('m1', 2, 'Power is above the largest ball mills in service, about 22 MW.');
    } else unit('m1', [['Feed', F0]], [['Product', F0]], 0);
    if (eq('pc')) { if (pr && pr.peb && pr.peb.t > 0.5) { comm('pc', withM(pr.peb.m, pr.peb.w, G0), pr.pc, { in: [['Pebbles', pr.peb]], out: [['Crushed pebbles', pr.pc]] }); say('pc', 0, 'Steel balls must be taken out by magnets first.'); } else { unit('pc', [], [], 0); say('pc', eq('m1') && eq('m1').k === 'sag' ? 1 : 2, eq('m1') && eq('m1').k === 'sag' ? 'The mill makes almost no pebbles, so there is little to crush.' : 'Only AG and SAG mills make pebbles, so there is nothing to crush here.'); } } else unit('pc', pr && pr.peb ? [['Pebbles', pr.peb]] : [], pr && pr.peb ? [['Pebbles back', pr.peb]] : [], 0);
    if (eq('m2')) {
      const e = eq('m2'), p = s.m2.p, a = m2z.a, fr = pq(eq('m1') ? U.m1.out[0][1] : F0), t8 = pq(a), P8 = pq(m2z.s); unit('m2', [[CL ? 'Classifier coarse' : 'Feed', st(a.m, a.w - add2, a.cu)], ['Water', st(zero(), add2)]], [['Product', m2z.s]], m2z.kw * mo, [['New feed F80', mm(fr)], ['Mill feed F80', mm(t8)], ['Mill product P80', mm(P8)], ['Power at the shaft', n0(m2z.kw) + ' kW'], ['Energy', n0(m2z.kw / F0.t, 1) + ' kWh/t of new feed']], { wk: { s: a, z: m2z, o: m2z.s, per: F0.t, newS: eq('m1') ? U.m1.out[0][1] : F0 } });
      if (fr > e.fmax * 1.05) say('m2', 2, `New feed has an F80 of ${mm(fr)}. This mill takes up to about ${mm(e.fmax)}, so coarse grains stay unground.`); if (e.id === 'isa' && t8 > 0.4) say('m2', 2, `Mill feed F80 is ${mm(t8)}, above the 400 µm limit. It is a fine-grinding mill.`); if (e.id === 'pebm' && !(eq('m1') && eq('m1').k === 'sag')) say('m2', 2, 'There is no AG or SAG mill to supply the pebbles it grinds with.'); if (e.id === 'ball' && m2z.kw / p.n > 22000) say('m2', 2, 'Power is above the largest ball mills in service, about 22 MW.'); if (e.id === 'vert' && pq(m2z.s) < 0.02) say('m2', 1, 'Below about 20 µm this mill overgrinds fines.');
    } else unit('m2', [], [], 0);
    let ovf = x0, gravCon = null;
    if (CL && closeBy) {
      ovf = c.o; const e = CL, r = UF.t / F0.t, os = ovf.t / (ovf.t + ovf.w), P8 = pq(ovf); unit('cl', [['New feed and mill product', st(cf.m, cf.w - sump, cf.cu)], ['Sump water', st(zero(), sump)]], [['Fines to flotation', st(c.o.m, c.o.w, c.o.cu)], ['Coarse to mill', c.u]], e.id === 'cyclone' ? PUMP(cf, c.P / 9.81 / ((cf.t + cf.w) / (cf.t / H.rho + cf.w)) + 10) : PUMP(cf, 12) + (e.id === 'fscreen' ? cf.t * 0.1 : 0), [['Fines P80', mm(P8)], ['Recirculating load', n0(r * 100) + '%'], ['Fines solids', n0(os * 100) + '%'], ['Coarse solids', n0(c.us * 100) + '%'], ...(e.id === 'cyclone' ? [['Cyclones', n0(c.n) + (s.cl.p.n ? '' : ', sized for you')], ['Pressure', n0(c.P) + ' kPa'], ['Cut size, d50c', n0(c.d50) + ' µm'], ['Water to coarse', n0(c.Rf * 100) + '%']] : e.id === 'fscreen' ? [['Panel area', n0(c.area) + ' m²']] : [])], { rl: r, wk: { s: cf, z: c, newT: F0.t } });
      if (over_) stop.push('cl'), say('cl', 2, 'The grinding circuit cannot reach balance: coarse solids pile up faster than the mill grinds them. Add mill power, make the cut coarser, or feed less.'); else if (r > 5) say('cl', 1, `A recirculating load of ${n0(r * 100)}% is high. The usual range is 150 to 350%.`); else if (r < 0.6) say('cl', 1, `A recirculating load of ${n0(r * 100)}% is low, so the mill overgrinds.`);
      if (d.fit && d.fit.Dc && e.id === 'cyclone') { const far = [], a = s.cl.p, cs = cf.t / (cf.t + cf.w) * 100; if (Math.abs(a.Dc / d.fit.Dc - 1) > 0.2) far.push('cyclone size'); if (Math.abs(a.Do / d.fit.Do - 1) > 0.2 || Math.abs(a.Du / d.fit.Du - 1) > 0.2) far.push('cyclone openings'); if (Math.abs(cs - d.fit.sol) > 5) far.push('pulp thickness'); if (Math.abs(c.P / d.fit.P - 1) > 0.5) far.push('cyclone pressure'); if (eq(closeBy).id === 'ball' && Math.abs(s[closeBy].p.D / d.fit.D - 1) > 0.25) far.push('mill size'); if (far.length) say('cl', far.length > 1 ? 2 : 1, `The survey fit does not cover this: the ${far.join(', ')} ${far.length > 1 ? 'are' : 'is'} far from the survey, so results are unreliable. Go back towards the survey or remove the fit.`); }
      if (e.id === 'cyclone') { if (c.P > 170) say('cl', 1, `Feed pressure of ${n0(c.P)} kPa is high. Add cyclones.`); if (c.P < 40) say('cl', 2, `Feed pressure of ${n0(c.P)} kPa is too low to spin the pulp properly. Use fewer cyclones.`); if (c.rope || c.us > 0.81) say('cl', 2, 'The spigot is too small for the coarse solids, so it ropes and sends coarse ore to flotation. Open the spigot.'); if (c.Rf > 0.5) say('cl', 1, `${n0(c.Rf * 100)}% of the water goes with the coarse, carrying fines back to the mill. Close the spigot a little.`); }
      if (e.id === 'fscreen' && s.cl.p.ap < 75) say('cl', 1, 'Panels finer than about 75 µm have low capacity and blind easily.'); if (e.id === 'fscreen' && c.area > 900) say('cl', 1, `About ${n0(c.area)} m² of panels are needed, which is a very large installation.`); if (e.id === 'spiralc') { if (cf.t > 900) say('cl', 2, `It receives ${n0(cf.t)} t/h. Spiral classifiers handle a few hundred tonnes an hour each.`); if (s.cl.p.d50 < 100) say('cl', 1, 'The cut is below the range where a spiral classifier works well.'); }
      if (eq('gr')) {
        const g = eq('gr'), cu = s.gr.p.cut / 100, a = scale(c.u, cu), gm = zero(); let met; if (g.id === 'knel') { const rec = cu * 0.6 / (cu * 0.6 + 0.12); met = F0.cu * (d.ore === 'gold' ? f.grg : 0) / 100 * rec; } else { met = F0.cu * 0.45 * cu * 0.75 / (cu * 0.75 + 0.35); }
        const cg = g.id === 'knel' ? 1 : o.G * 0.55, mass = g.id === 'knel' ? met / 0.02 : met / cg, src = c.u, q = Math.min(1, mass / Math.max(ovf.t, 1e-9)); for (let i = 0; i < NS; i++) gm[i] = src.m[i] / src.t * mass; gravCon = st(gm, wat(mass, 0.6), met); gravCon.w = Math.min(gravCon.w, ovf.w * 0.2); const om = ovf.m.map((v, i) => v * (1 - q)); ovf = st(om, ovf.w - gravCon.w, ovf.cu - met); // the tonnes leave the circuit here, not in the fines
        gravCon.m = c.o.m.map((v, i) => v * q); gravCon.t = sum(gravCon.m); U.cl.out[0][1] = mix(ovf, gravCon); unit('gr', [['Coarse from classifier', a]], [[g.id === 'knel' ? 'Gravity concentrate' : 'Flash concentrate', gravCon], ['Back to mill', st(a.m.map((v, i) => Math.max(0, v - gravCon.m[i])), a.w, Math.max(0, a.cu - met))]], g.id === 'knel' ? a.t * 0.15 : a.t * 0.5, [['Metal recovered here', n0(met / F0.cu * 100, 1) + '% of feed metal'], ['Concentrate', n0(gravCon.t, 2) + ' t/h']], { ext: 1 }); if (g.id === 'knel' && (d.ore !== 'gold' || f.grg < 10)) say('gr', 2, d.ore === 'gold' && f.grg ? 'There is very little free gold to catch.' : 'This ore has no free gold to catch. It needs a very dense, free metal.');
      } else unit('gr', [], [], 0);
    } else { unit('cl', [['Feed', x0]], [['Product', x0]], 0); if (CL) say('cl', 2, 'There is no mill to take the coarse fraction back, so classification has no job here.'); unit('gr', [], [], 0); if (eq('gr')) say('gr', 2, 'It needs a classifier with a coarse stream to treat.'); }
    const P8 = pq(ovf), base = M.VARS.p80.base; if (!closeBy) say('m1', 2, 'There is no grinding mill. The mineral is still locked in rock and cannot float.'); else if (P8 * 1000 > base * 1.6) say(closeBy, 1, `The product P80 is ${mm(P8)}. This ore needs about ${base} µm to free the mineral.`); else if (P8 * 1000 < base * 0.5) say(closeBy, 1, `The product P80 is ${mm(P8)}, much finer than the ${base} µm this ore needs. It wastes energy and makes slimes.`);
    if (closeBy && !CL) say('cl', 1, 'With no classifier the mill runs in open circuit and lets coarse grains through.');

    if (lite) return { stop, U, kpi: { p80: P8 * 1000 } };
    /* flotation */
    const x = { collector: d.re.collector * (eq('co') ? 1 : 0.8), frother: d.re.frother, ph: d.re.ph, p80: base }, fl = fl_ = flot(ovf, o, d, x, H), B = fl.b;
    unit('co', [['Fines', ovf], ['Water', st(zero(), fl.w0)]], [['Conditioned pulp', fl.feed]], eq('co') ? ovf.t * 0.15 : 0); if (!eq('co')) say('co', 1, 'With no conditioning time about one fifth of the collector is wasted.');
    bankInfo(fl, B, P8); if (fl.er > 1e-5) { stop.push('R'); const k = ['R', 'S', 'C', 'RC'].find(q => s[q].e === 'hydro') || 'R'; say(k, 2, 'The recycle streams never settle. Material goes round faster than it can leave.'); }
    const con = gravCon && eq('gr').id === 'flash' ? mix(fl.con, gravCon) : fl.con, dore = gravCon && eq('gr').id === 'knel' ? gravCon : null;
    return finish(con, dore, fl.tail, reject, { grind: pr ? pr.w + add2 + sump : add2 + sump, fl: fl.w0 + fl.dil, pre: cur.nw || 0 }, P8);

    /* shared by ore and coal */
    function bankInfo(fl, B, P8) {
      for (const k of ['R', 'S', 'C', 'RC']) { if (!s[k]) continue; const e = eq(k), b = B[k]; if (!b) { unit(k, [], [], 0); continue; }
        const p = s[k].p, u = unit(k, [['Feed', b.feed], ...(b.dil > 0.01 ? [['Dilution water', st(zero(), b.dil)]] : [])], [['Concentrate', b.con], ['Tailings', b.tail]], b.kw, [['Stage recovery', n0(b.con.cu / Math.max(b.feed.cu, 1e-9) * 100, 1) + '%'], ['Concentrate', M.show(gr(b.con))], ['Residence time', n0(b.tau, 1) + ' min'], ['Bubble size', n0(b.h.d32, 2) + ' mm'], ['Froth recovery', n0(b.h.rf * 100) + '%'], ['Froth load', n0(b.load, 2) + ' t/h for each m²']], { wk: b.wk }), jg = b.h.jg, ps = pq(b.feed) * 1000;
        if (e.id === 'hydro') { const fine = passing(b.feed, 0.1) * 100; if (fine > 25) say(k, 2, `${n0(fine)}% of the feed is finer than 100 µm. The rising water washes it all into the concentrate. This cell needs a coarse, slime-free feed.`); }
        else { if (ps > 400 * e.f.z1 ** 0.5) say(k, 2, `Feed P80 is ${n0(ps)} µm. Grains this coarse drop off the bubbles and sand the cell.`); else if (ps > (o.coal ? 380 : 210) * e.f.z1) say(k, 1, `Feed P80 is ${n0(ps)} µm, coarser than this cell catches well.`); }
        if (jg > 2.4) say(k, 1, 'At this air rate the froth surface starts to boil and carries pulp over.'); if (b.load > (e.id === 'column' ? 2.5 : e.id === 'jameson' ? 6 : 3)) say(k, 1, `The froth carries ${n0(b.load, 1)} t/h for each m², near or above its limit. Add area.`); if (k === 'R' && b.tau < 6 && e.id !== 'jameson') say(k, 1, `Only ${n0(b.tau, 1)} minutes of residence time. Roughers usually need more than about 8.`); if (k === 'R' && e.id === 'column') say(k, 1, 'Columns collect slowly, so they are normally used for cleaning.'); if (k === 'S' && (e.id === 'column' || e.id === 'jameson')) say(k, 1, 'A scavenger must catch slow, coarse and locked grains, which this cell does poorly.'); if (b.sol > 0.45) say(k, 1, `Feed is ${n0(b.sol * 100)}% solids. Above about 40% bubbles spread poorly.`); }
      if (s.rg) { const e = eq('rg'), g = fl.rg; if (e && g) { unit('rg', [['Rougher concentrate', g.a]], [['Reground concentrate', g.b]], g.kw * mo, [['Feed F80', mm(pq(g.a))], ['Product P80', mm(pq(g.b))], ['Energy', n0(g.kw / Math.max(g.a.t, 1e-9), 1) + ' kWh/t'], ['Middlings freed', n0(g.q * 100) + '%']], { wk: { s: g.a, z: { kw: g.kw }, o: g.b, q: g.q, comp: 1 } }); if (!eq('C')) say('rg', 2, 'There is no cleaner after it, so regrinding frees mineral that nothing upgrades.'); if (g.q < 0.1) say('rg', 1, 'It frees very little. Give it more power, or leave it out.'); if (e.id === 'isa' && pq(g.a) > 0.4) say('rg', 2, 'The feed is above the 400 µm limit of this mill.'); if (pq(g.b) < 0.008) say('rg', 1, 'The product is so fine that slimes will float poorly.'); if (e.id === 'ball' && pq(g.b) < 0.04) say('rg', 1, 'A ball mill wastes energy below about 40 µm. A stirred mill suits this duty.'); } else { unit('rg', [], [], 0); if (e) say('rg', 2, 'It has nothing to grind.'); } }
      if (s.RC && eq('RC') && !eq('C')) say('RC', 1, 'There is no cleaner, so this bank works as the first cleaner.');
    }
    function thick(k, a, u0, con) {
      const e = eq(k), z = (con && o.coal ? 0.35 : u0) , P = pq(a) * 1000; if (!e) { unit(k, [['Feed', a]], [['Slurry', a]], 0); return [a, st(zero())]; }
      const p = s[k].p, flux = 0.85 * (P / 90) ** 0.6 * (o.coal ? 0.35 : 1) * e.fx * (f.clay === 2 ? 0.6 : 1), A = Math.PI / 4 * p.D ** 2, n = p.n || Math.max(1, Math.ceil(a.t / flux / A - 1e-6)), ut = a.t / (flux * A * n), sol = cl(z * e.u * (P / 80) ** 0.04 / Math.max(1, ut) ** 0.35, 0.1, 0.76), uw = Math.min(a.w, wat(a.t, sol)), u = st(a.m, uw, a.cu), v = st(zero(), a.w - uw);
      unit(k, [['Feed', a]], [['Underflow', u], ['Water recovered', v]], (n * (10 + A * 0.02)) + PUMP(u, 15), [['Underflow solids', n0(u.t / (u.t + u.w) * 100) + '%'], ['Tanks', n + (p.n ? '' : ', sized for you') + `, ${p.D} m`], ['Load', n0(a.t / A / n, 2) + ' t/h for each m²'], ['Used', n0(ut * 100) + '% of settling capacity']], { ut }); if (ut > 1.01) say(k, 2, 'Overloaded: solids will spill into the recovered water. Use a wider tank or more of them.'); else if (ut < 0.15) say(k, 1, 'Far larger than needed. Solids may sit long enough to bog the rakes.'); if (e.max && a.t > e.max) say(k, 2, `It receives ${n0(a.t)} t/h. Lamella settlers suit dilute streams below about ${e.max} t/h.`); if (n > 6) say(k, 1, `${n} tanks are needed. Choose a wider tank or a faster-settling type.`); if (con && e.id === 'thpaste') say(k, 1, 'Paste thickeners are for tailings. A filter follows here anyway.'); return [u, v];
    }
    function filter(k, a) {
      const e = eq(k); if (!e) { unit(k, [['Feed', a]], [['Slurry', a]], 0); say(k, 2, `The ${o.coal ? 'clean coal' : 'concentrate'} leaves as slurry at ${n0(a.w / (a.t + a.w) * 100)}% water. It cannot be shipped safely or sold like this.`); return [a, st(zero()), null]; }
      const p = s[k].p, P = pq(a) * 1000; let c = a, lost = null; if (e.bowl) { const m = a.m.map((v, i) => v * (X[i] < 0.045 ? 0.6 : 0.995)); c = withM(m, 0, gr(a)); lost = withM(a.m.map((v, i) => v - m[i]), 0, gr(a)); }
      const mo_ = cl(e.mo * (45 / Math.max(P, 5)) ** (o.coal ? 0.15 : 0.35) + (o.coal ? e.bowl ? 0.07 : 0.11 : 0), 0.07, 0.4), cap = e.bowl ? 40 : p.A * e.rate / 1000 * cl((P / 45) ** 0.6, 0.15, 2) * (o.coal ? 0.7 : 1), n = p.n || Math.max(1, Math.ceil(c.t / cap - 1e-6)), ut = c.t / cap / n, cw = Math.min(a.w, wat(c.t, 1 - mo_)); c = st(c.m, cw, c.cu); if (lost) lost.w = a.w - cw;
      const v = st(zero(), lost ? 0 : a.w - cw); unit(k, [['Thickened feed', a]], [['Cake', c], lost ? ['Effluent to tailings', lost] : ['Water recovered', v]], c.t * e.kwh * mo, [['Cake moisture', n0(mo_ * 100, 1) + '%'], ['Machines', n + (p.n ? '' : ', sized for you')], ['Load', n0(ut * 100) + '% of capacity'], ['Feed P80', n0(P) + ' µm']], { ut, mo: mo_ });
      if (ut > 1.01) say(k, 2, `Overloaded: it receives ${n0(ut * 100)}% of what it can filter.`); if (!e.press && !e.bowl && pq(a, 0.5) * 1000 < (e.id === 'ceram' ? 8 : 14)) say(k, 1, `Half of the solids are finer than ${n0(pq(a, 0.5) * 1000)} µm. Vacuum filters need a mean size of about 25 µm or more. Use a pressure filter.`); if (a.t / (a.t + a.w) < 0.35 && !e.bowl && !o.coal) say(k, 1, 'The feed is thin. Thicken it first to save filter area.');
      if (!o.coal && mo_ > 0.1) say(k, 1, `Cake at ${n0(mo_ * 100, 1)}% moisture is above a typical shipping limit of about 9%, so it could liquefy in a ship.`); if (e.bowl && !o.coal) say(k, 2, 'Screen-bowl centrifuges are for fine coal. Here much of the fine concentrate is lost in the effluent.'); if (o.coal && mo_ > 0.24) say(k, 1, 'Buyers pay less for coal this wet.'); if (n > 8) say(k, 1, `${n} filters are needed. Choose a larger one.`); return [c, v, lost];
    }
    function finish(con, dore, tail, rej, wu, P8, extra) {
      const [cu, cv] = thick('ct', con, 0.6, true), [cake, fv, lost] = filter('fi', cu), T = lost ? mix(tail, lost) : tail, [tu, tv] = thick('tt', T, econ.tsol), e = eq('td'), a = tu, sol = a.t / Math.max(a.t + a.w, 1e-9);
      let w = 0, held, pw; if (e.cake) { const cw = Math.min(a.w, wat(a.t, 1 - (e.cake + (o.coal ? 0.08 : 0)))); w = a.w - cw; pw = a.t * e.kwh; } else { w = a.w * (e.p.ret ? s.td.p.ret / 100 : 0); if (e.half) w = a.w * 0.2; pw = a.t * e.kwh + (e.half ? 0 : PUMP(a, 40)) + PUMP({ t: 0, w }, 60); } held = st(a.m, a.w - w, a.cu); const back = st(zero(), w);
      unit('td', [['Tailings', a]], [['Solids with held or lost water', held], ['Water returned', back]], pw, [['Tailings solids', n0(sol * 100) + '%'], ['Water lost', n0(held.w) + ' t/h'], ['Water returned', n0(w) + ' t/h']]); if (sol < e.umin) say('td', 2, `It needs at least ${n0(e.umin * 100)}% solids and gets ${n0(sol * 100)}%. Fit a ${e.umin > 0.5 ? 'high-density or paste' : 'better'} thickener.`); if (e.id === 'stack' && a.t * 24 > 20000) say('td', 1, `${n0(a.t * 24)} t/d is more than most filtered stacks handle.`); if (e.id === 'fill' && passing(a, 0.02) < 0.15) say('td', 1, `Only ${n0(passing(a, 0.02) * 100)}% is finer than 20 µm. Paste needs at least 15% to flow without settling.`); if (e.cake && f.clay === 2) say('td', 1, 'High clay will blind the filter cloths.');
      const use = wu.grind + wu.fl + (wu.pre > 0 ? wu.pre : 0), rec = cv.w + fv.w + tv.w + w + Math.max(0, -wu.pre), make = use - rec, prod = [...(dore ? [dore] : []), cake, ...(extra ? extra : [])];
      unit('pw', [['Water recovered', st(zero(), rec)], ['Fresh water', st(zero(), Math.max(0, make))]], [['Water to the plant', st(zero(), use)], ...(make < 0 ? [['Surplus to treat', st(zero(), -make)]] : [])], PUMP({ t: 0, w: use }, 40), [['Fresh water', n0(Math.max(0, make)) + ' t/h'], ['Reused', n0(cl(rec / Math.max(use, 1e-9), 0, 1) * 100) + '%']]);
      if (make < 0) say('pw', 1, 'More water comes back than the plant needs. The surplus must be treated or stored.');
      const sold = prod.reduce((q, v) => mix(q, v), st(zero())), kw = {}; let tot = 0; for (const k in U) { tot += U[k].kw; kw[k] = U[k].kw; }
      const recov = sold.cu / F.cu, main = extra ? sold : cake, g = gr(main), pay = Math.max(0, Math.min(g * econ.payable, g - econ.minDeduct)), moi = cake.w / Math.max(cake.t + cake.w, 1e-9), fr = econ.freight * 0.91 / (1 - moi);
      const nsr = (o.coal ? main.t * (econ.price * Math.max(0, 1 - econ.ashCut * (1 - g - econ.ashBase) - 3 * Math.max(0, 0.88 - g)) - fr) : cake.t * (pay * (econ.price - econ.rc) - econ.tc - fr) + (dore ? dore.cu * econ.price * 0.99 : 0)) / f.t, rt = ovf_.t / f.t, reag = (d.re.collector / 1000 * econ.collector + d.re.frother * ovf_.w / Math.max(ovf_.t, 1e-9) / 1000 * econ.frother + econ.lime * 0.25 * Math.exp((d.re.ph - 8) * 0.75)) * rt + (fl_ ? Object.entries(fl_.b).reduce((q, [k, v]) => q + (d.s[k].p.dph > 0 ? v.feed.t * LIME(d.re.ph, d.s[k].p.dph) : 0), 0) / f.t * econ.lime : 0), pow = tot / f.t * econ.power;
      const outs = [...prod, held, ...(rej ? [rej] : [])], dif = (k, i) => Math.abs(i - outs.reduce((q, v) => q + v[k], 0)) / i, bal = { solids: dif('t', F.t), metal: dif('cu', F.cu), water: Math.abs(F.w + make - outs.reduce((q, v) => q + v.w, 0)) / Math.max(use, 1) };
      return { stop, U, kw, F, money: { nsr, reag, pow }, kpi: { rec: recov, grade: g, p80: P8 * 1000, energy: tot / f.t, mw: tot / 1000, water: Math.max(0, make) / f.t, margin: nsr - reag - pow, con: main.t, moist: moi, head: gr(F) }, bal, bad: Object.entries(U).flatMap(([k, u]) => u.msg.filter(q => q[0]).map(q => [k, ...q])) };
    }

    /* coal washery */
    function coal() {
      const raw = cur, g = gr(raw), ds = eq('ds'), p = s.ds.p; let coarse, fines, w1 = 0;
      if (ds) { const need = raw.t * 0.35 * 11.5 + 1; w1 = 0; let u = over(raw, p.ap, ds.eff), t = sum(u), m = raw.m.map((v, i) => v - u[i]); const ft = sum(m), cw = t * 0.075; w1 = Math.max(0, ft * (1 - 0.08) / 0.08 + cw - raw.w); coarse = withM(u, cw, g); fines = withM(m, raw.w + w1 - cw, g); unit('ds', [['Crushed coal', raw], ['Spray water', st(zero(), w1)]], [['Coarse coal', coarse], ['Fines', fines]], raw.t * 0.08, [['Fines', n0(ft / raw.t * 100) + '% of the coal'], ['Fines P80', mm(pq(fines))], ['Slot', n0(p.ap, 1) + ' mm']]); if (ds.id === 'sieve' && raw.t > 500) say('ds', 1, `${n0(raw.t)} t/h needs many sieve bends side by side.`); }
      else { unit('ds', [['Crushed coal', raw]], [['Coal', raw]], 0); coarse = raw; fines = withM(raw.m.map(v => v * 1e-9), 0, g); say('ds', 2, 'Fines go straight to coarse cleaning, foul the medium and never reach flotation.'); }
      // Washability of the raw coal: density, mass, ash. The shale share is adjusted to give the ash of the feed.
      const ash = 1 - g, WT = [[1.28, 0.42, 0.045], [1.35, 0.2, 0.1], [1.45, 0.1, 0.2], [1.6, 0.05, 0.33], [1.8, 0.04, 0.5], [2.3, 0, 0.82]], a0 = WT.slice(0, 5).reduce((q, v) => [q[0] + v[1], q[1] + v[1] * v[2]], [0, 0]), sh = cl((ash * a0[0] - a0[1]) / (0.82 - ash), 0, 9); WT[5][1] = sh; const wt = a0[0] + sh, act = WT.reduce((q, v) => q + v[1] * v[2], 0) / wt;
      const wash = (a, cutAt, ep) => { const m = zero(); let c = 0; for (let i = 0; i < NS; i++) if (a.m[i] > 0) { const E1 = ep(X[i]); for (const [r, q, z] of WT) { const y = a.m[i] * q / wt / (1 + Math.exp(1.0986 * (r - cutAt) / E1)); m[i] += y; c += y * (1 - z - (ash - act)); } } const A = st(m, 0, Math.min(c, a.cu)); return [A, st(a.m.map((v, i) => v - m[i]), 0, a.cu - A.cu)]; };
      let prod = [], rejs = reject ? [reject] : [], w2 = 0;
      const sep = (k, a, e, names, mc, mr) => { const q = s[k].p, [A, R] = wash(a, q.sg, e.k === 'coal' ? e.ep : x => x < e.lo ? 0.6 : e.ep), out = 0; A.w = A.t * mc; R.w = R.t * mr; const w = A.w + R.w - a.w; let inr = 0; for (let i = 0; i < NS; i++) if (X[i] >= e.lo * 0.85 && X[i] <= e.hi) inr += a.m[i]; inr /= Math.max(a.t, 1e-9); unit(k, [['Feed', a], ...(w > 0 ? [['Water', st(zero(), w)]] : [])], [[names, A], ['Rejects', R], ...(w < 0 ? [['Water recovered', st(zero(), -w)]] : [])], a.t * e.kwh * mo, [['Yield', n0(A.t / a.t * 100, 1) + '%'], ['Clean coal ash', n0((1 - gr(A)) * 100, 1) + '%'], ['Reject ash', n0((1 - gr(R)) * 100, 1) + '%'], ['Cut density', q.sg + ' t/m³']]);
        if (inr < 0.85) say(k, inr < 0.6 ? 2 : 1, `${n0((1 - inr) * 100)}% of its feed is outside the ${e.lo} to ${e.hi} mm it can clean.`); if (e.r && (q.sg < e.r[0] || q.sg > e.r[1])) say(k, 2, `It cannot cut at ${q.sg}. Its range is about ${e.r[0]} to ${e.r[1]}.`); return [A, R, w]; };
      if (eq('cc')) { const [A, R, w] = sep('cc', coarse, eq('cc'), 'Coarse clean coal', 0.087, 0.136); prod.push(A); rejs.push(R); w2 += w; if (!ds && eq('cc').id !== 'jig') say('cc', 2, 'Fines have not been removed. They thicken the medium and spoil the cut.'); } else { unit('cc', [['Coarse coal', coarse]], [['Uncleaned coal', coarse]], 0); prod.push(coarse); say('cc', ash > 0.14 ? 2 : 1, `Coarse coal is sold uncleaned at ${n0(ash * 100, 1)}% ash. Coking coal buyers usually want about 10%.`); }
      let ff = fines; if (eq('sm')) { const e = eq('sm'), m = over(fines, 0.2, 5), a = withM(m, 0, g); a.w = Math.min(wat(a.t, 0.35), fines.w * 0.5); ff = withM(fines.m.map((v, i) => v - m[i]), fines.w - a.w, g); const [A, R, w] = sep('sm', a, e, 'Small clean coal', 0.18, 0.25); prod.push(A); rejs.push(R); w2 += w; } else unit('sm', [], [], 0);
      const x = { collector: d.re.collector * (eq('co') ? 1 : 0.8), frother: d.re.frother, ph: d.re.ph, p80: 250 }; ovf_ = ff; const fl = fl_ = flot(ff, o, d, x, H); unit('co', [['Fines', ff], ['Water', st(zero(), fl.w0)]], [['Conditioned pulp', fl.feed]], eq('co') ? ff.t * 0.15 : 0); if (!eq('co')) say('co', 1, 'With no conditioning time about one fifth of the oil is wasted.');
      bankInfo(fl, fl.b, pq(ff)); if (ff.t < 1) say('R', 2, 'No fines reach flotation.'); const R = rejs.reduce((q, v) => mix(q, v), st(zero()));
      const res = finish(fl.con, null, fl.tail, R, { grind: w1, fl: fl.w0 + fl.dil, pre: w2 }, pq(ff), prod); return res;
    }
  }
  let ovf_ = null;

  // Flotation circuit by size class. Components: liberated, middling, contaminant, gangue, and the metal locked inside gangue.
  const Z = {};
  /* Sets the ore numbers for one feed. HD scales the locked metal and HS the slow share: a poorer ore holds more of its metal in grains that hardly float.
     In precious metal ores the sulphide itself carries more metal when the head grade is higher (power gm_). site: numbers matched to one published plant. */
  // Plants the ore can be matched to, with their usual head grade
  const HEADS = {gold:{Fosterville:4.87},silver:{"San Jose":226,Ying:269},platinum:{"Waterval UG2":3.16,"Waterval Retrofit":4.33,"Lac des Iles":3.11,Zimplats:3.37,Impala:3.97,Marula:4.73,Mimosa:3.85,"Two Rivers":3.55},nickel:{Nova:1.67,Forrestania:2.52,Savannah:1.08},zinc:{Rosebery:6.49,"Dugald River":10.3,Garpenberg:3.4,Tara:5.1,"Lucky Friday":4.01,Ying:1.68,"Neves-Corvo":7.88,"Cerro Lindo":1.57,"El Porvenir":2.82,Atacocha:0.89,"Rampura Agucha":12.2,Kayad:8.7,"Rajpura Dariba":5.15,"Sindesar Khurd":3.75,Zawar:2.46,"Black Mountain":2.5,"Red Dog":20.8,Polaris:13.3,Louvicourt:1.41,"Empire State":8.3,Sasa:3.29,Perkoa:14.9,"Rosh Pinah":7.4,Caribou:5.6,Santander:5.1},lead:{Rosebery:[2.79,6.5],"Dugald River":[1.83,10.3],Garpenberg:[1.46,3.4],Tara:[1.1,5.1],"Lucky Friday":[7.6,4],Ying:[2.72,0],"Cerro Lindo":[0.31,1.57],"El Porvenir":[1.05,2.82],Atacocha:[0.93,0.88],"Rampura Agucha":[1.7,12.2],Kayad:[1.1,8.7],"Rajpura Dariba":[1.2,5.15],"Sindesar Khurd":[2.1,3.75],Zawar:[1.97,2.46],"Black Mountain":[3.15,2.5],"Red Dog":[5.1,20.8],Polaris:[3.6,13.3],Sasa:[3.77,3.29]},coal:{"Pennsylvania washery":29.1,"Moss No. 3, Virginia":31.2,"Wemco plant, Virginia Tech":30.4,"Poorly floating coal, Virginia Tech":42.9,"Jharia washery, India":25.9,"Kanawha Eagle, West Virginia":51.5,"Rydultowy, Poland":24}}, sites = ore => HEADS[ore] || {};
  // Lead that sits with a lot of zinc is finer grained and harder to recover. zn: zinc in the ore, zr: the usual zinc for each unit of lead, za: strength of the effect
  const ZN = (F, f, h) => F.za && Number.isFinite(f.zn) ? ((f.zn / h + 0.2) / (F.zr + 0.2)) ** F.za : 1;
  /* Coal, fitted to published washery tests. kc: rate of clean coal, en: fine waste carried by the froth water, lb: share of middlings, mid: their rate */
  const WASH = {kc:1.283,en:6.698,lb:0.2033,mid:0.00003932,sites:{"Pennsylvania washery":{kc:1.569,en:1.857,lb:0.1315,mid:0.00003685},
    "Moss No. 3, Virginia":{kc:4.064,en:2.762,lb:0.1485,mid:0.0000448},
    "Wemco plant, Virginia Tech":{kc:5.571,en:1.873,lb:0.1161,mid:0.00004461},
    "Poorly floating coal, Virginia Tech":{kc:0.1884,en:5.269,lb:0.2147,mid:0.00003757},
    "Jharia washery, India":{kc:0.3846,en:24.89,lb:0.2946,mid:0.00003494},
    "Kanawha Eagle, West Virginia":{kc:0.9762,en:6.569,lb:0.2068,mid:0.00003821},
    "Rydultowy, Poland":{kc:1.877,en:8.774,lb:0.2263,mid:0.00004443}}};
  let HD = 1, HS = 1; const G00 = {}, BASE = {};
  function oreFor(o, f) {
    HD = HS = 1; if (o.coal) { const q = WASH.sites[f.site] || WASH; CAL.coal = q.kc; o.en = q.en; o.lib[2] = q.lb; o.P[1] = q.mid; return; }
    const F0 = BASE[o.id] ??= FF[o.id]; if (!F0 || !F0.h0) return; const S = F0.sites && F0.sites[f.site], F = FF[o.id] = S ? { ...F0, ...S } : F0, h = Math.max(f.head, 1e-9);
    HS = cl((F.h0 / h) ** F.tl * ZN(F, f, h), 0.1, 6); HD = HS * F.lk; G00[o.id] ??= o.G; o.G = Math.min(0.9, G00[o.id] * (F.gt || 1) * cl((h / F.h0) ** (F.ga || 0), 0.1, 12));
  }
  const libOf = (o, x, ash) => { const s = x * 1000 / o.lib[0], u = (o.coal ? 0.75 : 1.9) * o.lib[2] * s ** (o.coal ? 0.6 : 1.3) * ash, v = (o.lib[1] + 0.06 * s * (o.coal ? 0.3 : 1)) * ash + (s / 9) ** 2; const u1 = u * HD, v1 = v * HD, l = 1 / (1 + u1 + v1); return [l, u1 * l, v1 * l]; };
  /* Flotation rates. Copper: fitted to seven published industrial banks (flotdata.js). k: floatability of free mineral at the reference reagents, a middle value over six rougher banks; mid, lock and slow: against it; py: pyrite.
     s: slow share of the free mineral. gm, gl: grade of middlings and locked grains against the pure mineral. z, cx: fine and coarse size limits, µm, and the sharpness of the coarse one.
     Pyrite falls with pH without a floor, so at cleaner pH it floats 25 to 60 times slower than copper, as measured at Assarel and Constancia.
     aL, bL: how a loaded froth holds its bubbles better and carries coarser grains; the load is concentrate in t/h for each m² of froth. rb: water carried. en, ec: fine waste carried with it, and up to what size, µm.
     Other ores keep typical values. ff = {k, s, py, en}: the user's own bank. k, py and en multiply, s is the slow share. */
  const FF = { copper: { k: 4.29e-4, py: 6.21e-5, s: 0.083, en: 0.34, mid: 0.308, lock: 0.0654, slow: 0.0364, gm: 0.461, gl: 0.119, z: [21.9, 91.5], cx: 2.73, aL: 0.948, bL: 3.64, rb: 0.596, ec: 43.2, ref: { collector: 22, ph: 10.2, p80: 150 } }, }, KM = [0, 1, 2, 3, 5];
  /* The other ores keep the cell physics fitted to copper. Their own numbers are fitted to published plant results (mineraldata.js): k, py; lk: locked metal against the typical ore; tl: how fast the locked share grows as the head grade falls below h0. */
  const FITS = {gold:{k:0.0003176,py:0.00001076,lk:0.9471,s:0.0449,gt:1.447,tl:0.5977,ga:1.23,h0:4,sites:{Fosterville:{k:0.000372,py:0.00001079,lk:0.85,s:0.02536,gt:1.61}}},
    silver:{k:0.0003719,py:0.00000724,lk:0.9986,s:0.07371,gt:1.157,tl:0.5326,ga:1.017,h0:225,sites:{"San Jose":{k:0.0003679,py:0.000006831,lk:1.018,s:0.09143,gt:1.153},
    Ying:{k:0.0003971,py:0.000007339,lk:0.9633,s:0.05769,gt:1.144}}},
    platinum:{k:0.0002929,py:0.000003739,lk:0.941,s:0.2295,gt:0.8604,tl:0.6819,ga:0.04082,h0:3.6,sites:{"Waterval UG2":{k:0.0003089,py:0.000003996,lk:0.9637,s:0.1683,gt:0.6933},
    "Waterval Retrofit":{k:0.0003109,py:0.000004376,lk:0.9629,s:0.1852,gt:0.438},
    "Lac des Iles":{k:0.0002921,py:0.000007451,lk:0.9395,s:0.2896,gt:1.882},
    Zimplats:{k:0.0002902,py:0.000003742,lk:0.9394,s:0.2566,gt:0.8587},
    Impala:{k:0.0003174,py:0.000003745,lk:0.9163,s:0.1149,gt:0.8884},
    Marula:{k:0.0002984,py:0.000003734,lk:0.9433,s:0.1914,gt:0.862},
    Mimosa:{k:0.0002861,py:0.000003743,lk:0.9428,s:0.3316,gt:0.8498},
    "Two Rivers":{k:0.000292,py:0.000003743,lk:0.9367,s:0.2339,gt:0.8629}}},
    nickel:{k:0.0004072,py:0.00002749,lk:1.061,s:0.1473,tl:0.2343,ga:0,gt:1,h0:1.8,sites:{Nova:{k:0.0006568,py:0.00001803,lk:1.815,s:0.2245},
    Forrestania:{k:0.0004128,py:0.00002826,lk:1.086,s:0.185},
    Savannah:{k:0.0004051,py:0.00003134,lk:1.065,s:0.159}}},
    zinc:{k:0.0001286,py:0.000002384,lk:0.9478,s:0.07014,tl:0.4107,ga:0,gt:1,h0:5.5,sites:{Rosebery:{k:0.0001381,py:0.000002401,lk:0.9982,s:0.08844},
    "Dugald River":{k:0.0002597,py:0.000002469,lk:1.497,s:0.06672},
    Garpenberg:{k:0.0001628,py:0.000002472,lk:0.648,s:0.01377},
    Tara:{k:0.000165,py:0.000002458,lk:0.6253,s:0.01643},
    "Lucky Friday":{k:0.0001253,py:0.000002409,lk:0.9527,s:0.1452},
    Ying:{k:0.0001024,py:0.000002077,lk:0.8168,s:0.1471},
    "Neves-Corvo":{k:0.000255,py:0.000002468,lk:1.598,s:0.2543},
    "Cerro Lindo":{k:0.0001079,py:0.000001793,lk:0.5773,s:0.03393},
    "El Porvenir":{k:0.0001629,py:0.000002639,lk:1.024,s:0.04324},
    Atacocha:{k:0.000106,py:0.000001677,lk:0.7563,s:0.06798},
    "Rampura Agucha":{k:0.0001434,py:0.00000238,lk:0.9343,s:0.07349},
    Kayad:{k:0.0001565,py:0.000002422,lk:0.7271,s:0.02367},
    "Rajpura Dariba":{k:0.0001243,py:0.000002379,lk:0.9804,s:0.101},
    "Sindesar Khurd":{k:0.00014,py:0.000002412,lk:0.8398,s:0.03545},
    Zawar:{k:0.0001277,py:0.000002379,lk:0.9526,s:0.08022},
    "Black Mountain":{k:0.0001237,py:0.000002379,lk:1.014,s:0.1236},
    "Red Dog":{k:0.0001582,py:0.000002377,lk:0.9344,s:0.2058},
    Polaris:{k:0.0001881,py:0.000002439,lk:0.5494,s:0.01309},
    Louvicourt:{k:0.0001294,py:0.000002386,lk:0.9303,s:0.06662},
    "Empire State":{k:0.0001527,py:0.000002334,lk:0.4231,s:0.01546},
    Sasa:{k:0.0001472,py:0.000002565,lk:1.067,s:0.06564},
    Perkoa:{k:0.0001409,py:0.000002397,lk:0.86,s:0.04205},
    "Rosh Pinah":{k:0.0001184,py:0.000002379,lk:0.9903,s:0.1118},
    Caribou:{k:0.0001227,py:0.000002378,lk:0.9868,s:0.1661},
    Santander:{k:0.0001312,py:0.000002395,lk:0.9184,s:0.05306}}},
    lead:{k:0.0005456,py:0.000002043,lk:0.8991,s:0.3712,tl:0.21,ga:0,gt:1,za:0.4902,zr:1.75,h0:2,sites:{Rosebery:{k:0.0004523,py:0.000001993,lk:0.6683,s:0.354},
    "Dugald River":{k:0.0005083,py:0.000001863,lk:0.5142,s:0.3793},
    Garpenberg:{k:0.0005483,py:0.000002033,lk:0.8936,s:0.3325},
    Tara:{k:0.0004763,py:0.000002043,lk:0.9144,s:0.388},
    "Lucky Friday":{k:0.0007206,py:0.000002092,lk:2.076,s:0.2689},
    Ying:{k:0.0006872,py:0.0000127,lk:3.626,s:0.3067},
    "Cerro Lindo":{k:0.0005945,py:0.000001272,lk:0.3327,s:0.3712},
    "El Porvenir":{k:0.000596,py:0.000001876,lk:1.118,s:0.3487},
    Atacocha:{k:0.0005901,py:0.000004418,lk:1.219,s:0.395},
    "Rampura Agucha":{k:0.0004216,py:0.000002021,lk:0.8591,s:0.3593},
    Kayad:{k:0.000642,py:0.000002032,lk:0.8468,s:0.3712},
    "Rajpura Dariba":{k:0.0005604,py:0.000002045,lk:0.9016,s:0.4265},
    "Sindesar Khurd":{k:0.000576,py:0.000002048,lk:0.9019,s:0.2515},
    Zawar:{k:0.0005414,py:0.000002041,lk:0.9022,s:0.3974},
    "Black Mountain":{k:0.000524,py:0.000002031,lk:0.8804,s:0.3557},
    "Red Dog":{k:0.0005386,py:0.000002016,lk:0.8017,s:0.7542},
    Polaris:{k:0.0005362,py:0.000002017,lk:0.9294,s:0.1079},
    Sasa:{k:0.0005661,py:0.000002014,lk:0.7429,s:0.1595}}}};
  for (const id in FITS) FF[id] = { ...FF.copper, ...FITS[id], ref: { collector: M.ORES[id].vars.collector.base, ph: (M.ORES[id].vars.ph || {}).base || 10.2, p80: M.ORES[id].vars.p80.base } };
  const pyr = (f, o) => FF[o.id] && Number.isFinite(f.pyr) ? cl(f.pyr, 0, 80) / 100 : o.cf;          // contaminant share of the feed
  /* Metal in each size, t/h. In all six copper surveys that report it, grains coarser than about 100 µm carry less metal than their weight, close to size to the power -0.6. Other ores: even. */
  const LEAN = X.map(x => x > 0.1 ? (0.1 / x) ** 0.6 : 1), metal = (m, cu, o) => { if (!FF[o.id]) { const g = cu / Math.max(sum(m), 1e-12); return m.map(v => v * g); } let t = 0; const a = m.map((v, i) => { const w = v * LEAN[i]; t += w; return w; }), g = cu / Math.max(t, 1e-12); return a.map(v => v * g); };
  function rates(o, x, ff) {
    const F = FF[o.id], raw = M.floatability(x, true), u = ff ? ff.k : 1, s = Math.min(0.7, (ff ? ff.s : F ? F.s : 0) * HS);
    if (F) { const r0 = M.floatability(F.ref, true), k = F.k * raw[0] / r0[0] * u, lime = v => o.ph[1] ? 1 / (1 + Math.exp((v - o.ph[1]) * 1.9)) : 1, cp = v => { v /= o.cs; return v ** 1.8 / (42 ** 1.8 + v ** 1.8); }; return { P: [k, k * F.mid, F.py * cp(x.collector) / cp(F.ref.collector) * lime(x.ph) / lime(F.ref.ph) * (ff?.py || 1), 0, k * F.lock, k * F.slow], s, z: F.z, kc: 1, en: F.en * (ff?.en || 1), F }; }
    const P = raw, slow = P[0] * 0.02, W = FF.copper; P[0] *= u; P[1] *= u; return { P: [P[0], P[1], P[2], W ? P[3] * 0.1 : P[3], 0, slow], s, z: o.size || [25, 220], kc: CAL[o.id] || 1, en: W ? W.en * (o.en || 1) : 1, W };          // waste carried with the froth water depends on the cell, so all ground ores use the fitted copper value
  }
  const mid = o => o.G1 || o.G * (FF[o.id] ? FF[o.id].gm : 0.25);          // mineral grade of a middling grain
  const atPh = (o, x, ff, p, Q) => p.dph > 0 ? rates(o, { ...x, ph: Math.min(12.5, x.ph + p.dph) }, ff) : Q, LIME = (ph, d) => 0.25 * (Math.exp((Math.min(12.5, ph + d) - 8) * 0.75) - Math.exp((ph - 8) * 0.75));     // kg/t more lime at a higher pH
  // Rate and entrainment of each size in one bank
  function bankOf(e, p, x, Q, o) {
    const f = e.f, F = Q.F, ec = Q.F || Q.W ? (Q.F || Q.W).ec / 1000 : (o.ent || 95) * 0.42 / 1000, W = F || Q.W, h = M.hydro({ ...x, jg: f.jg || p.jg, froth: p.froth * (f.bed ? 0.15 : 1), p80: 100 }); if (f.bed) { h.rf = 0.95; h.rw = 0.35; } else if (W) h.rw = Math.min(0.4, h.rw * W.rb); h.d32 *= f.d; h.sb /= f.d; h.fc = h.d32 / f.d; const v0 = f.k * Q.kc * h.sb * 60, v = v0 * h.rf * (1 - h.rw), P = Q.P, en = X.map(u => f.bed ? 14 / (1 + (u / 0.13) ** 5) : Math.exp(-u / ec) * f.ent * h.rw * Q.en), fine = u => 1 + (Q.z[0] * 0.3 / u) ** 1.6;
    if (F) { const zc = Q.z[1] * f.z1, V = f.bed ? v : v0 * (1 - h.rw); return { x, Q, e, p, f, h, en, gl: F.gl, ld: { a: f.bed ? 0 : F.aL, b: f.bed ? 0 : F.bL, cx: F.cx, rf: f.bed ? 1 : h.rf, con: [] }, R: X.map(d => P.map(k => k * V / fine(d * 1000))), xc: X.map(d => (d * 1000 / zc) ** F.cx) }; }
    return { x, Q, e, p, f, h, en, gl: 0.1, R: X.map(d => { const u = d * 1000, q = 1 / fine(u) / (1 + (u / (Q.z[1] * f.z1)) ** 3); return [P[0] * v * q, P[1] * v * q, P[2] * v * (P[2] < P[0] ? Math.min(1, q * 1.15) : 1), P[3] * v * Math.min(1, q * 1.2), P[4] * v * q, P[5] * v * q]; }) };
  }
  /* Froth load of one cell with the fitted model. The load sets the froth recovery and the coarse limit, and these set the load, so it is solved by secant steps from the last known value.
     Returns the factor on the rates of each size. */
  function loaded(b, y, L, tc, nw, A) {
    const d = b.ld, n = L[0].length, T = new Float64Array(n), set = c => { const l = Math.max(0, c) / A, rf = 1 - (1 - d.rf) * Math.exp(-d.a * l), z = (1 + d.b * (1 - Math.exp(-l))) ** d.cx; for (let i = 0; i < n; i++) T[i] = tc * rf / (1 + b.xc[i] / z); };
    if (!d.a) { set(0); return T; }
    const make = c => { set(c); let t = 0; for (let i = 0; i < n; i++) { const r = b.R[i], u = T[i], en = b.en[i]; for (let j = 0; j < 6; j++) if (j !== 4) { const m = L[j][i]; if (m > 0) t += m * (1 - nw / (r[j] * u + nw + en * (j === 3 ? 1 : 0.6))); } } return t; };
    let c0 = d.con[y] || 0, g0 = make(c0), c1 = g0; if (Math.abs(g0 - c0) > 1e-10 * (g0 + 1e-12)) for (let k = 0; k < 30; k++) { const g1 = make(c1), h0 = g0 - c0, h1 = g1 - c1; if (Math.abs(h1) <= 1e-10 * (g1 + 1e-12)) break; let c = Math.abs(h1 - h0) > 1e-15 ? c1 - h1 * (c1 - c0) / (h1 - h0) : g1; if (!(c > 0) || c > g1 * 4 + 1e-9) c = g1; c0 = c1; g0 = g1; c1 = c; } else c1 = c0;
    d.con[y] = c1; return T;
  }
  // Floats one stream through a bank, cell by cell. c: free, middling, contaminant, waste (t/h), locked metal, slow free mineral. Returns what is left, the water left, the time and the metal recovery after each cell
  // Locked metal must fit inside its waste grains. In very rich streams the rest is counted as slow free mineral, in place of contaminant
  const fitIn = (c, i, G) => { const x = Math.min((c[4][i] - 0.9 * G * c[3][i]) / G, c[2][i]); if (x > 0) { c[4][i] -= x * G; c[5][i] += x; c[2][i] -= x; } };
  function floatBank(b, c, w, rh, o) {
    const f = b.f, p = b.p, n = f.tau ? p.nc : f.mix || p.nc, V = f.tau ? 0 : p.v * 0.85 * (f.mix ? p.nc / n : 1), L = c.map(v => Float64Array.from(v)), nw = 1 - b.h.rw, G1 = mid(o), met = () => (sum(L[0]) + sum(L[5])) * o.G + sum(L[1]) * G1 + sum(L[4]), m0 = met(), prof = [], H1 = f.H || 6 * (Math.min(300, p.v || 100) / 300) ** 0.31, A0 = f.tau ? 0 : p.v * p.nc / n / H1 * (f.mix ? n : 1), junk = sum(L[2]); let tau = 0;
    for (let y = 0; y < n; y++) { let vol = w; for (const j of KM) vol += sum(L[j]) / (j === 5 ? rh[0] : rh[j]); const tc = f.tau || Math.min(60, V / Math.max(vol / 60, 1e-9)), T = b.ld && loaded(b, y, L, tc, nw, Math.max(A0 || vol / 60, 0.1)); tau += tc;
      for (let i = 0; i < NS; i++) { const r = b.R[i], en = b.en[i], u = T ? T[i] : tc, g3 = nw / (r[3] * u + nw + en); for (let j = 0; j < 6; j++) if (j !== 3 && j !== 4) L[j][i] *= nw / (r[j] * u + nw + en * (f.bed ? 1 : 0.6)); L[3][i] *= g3; if (L[4][i] > 0) { const a = L[4][i] * g3, y = (1 - (T ? b.gl : 0)) / (b.gl * o.G), up = Math.min(a - a * nw / (r[4] * u + nw), L[3][i] * 0.5 / y); L[4][i] = a - up; if (up > 0) L[3][i] -= up * y; } }      // a locked grain is mostly waste
      w *= nw; prof.push(m0 > 0 ? 1 - met() / m0 : 0); }
    return { L, w, tau, prof, junk: junk > 0 ? 1 - sum(L[2]) / junk : 0 };
  }
  function flot(a, o, d, x, H) {
    ovf_ = a; const s = d.s, I = []; for (let i = 0; i < NS; i++) I.push(i); const g = gr(a), ash = o.coal ? (1 - g) / 0.25 : 1, G1 = mid(o), on = k => s[k] && s[k].e !== 'none', ks = ['R', 'S', 'C', 'RC'].filter(on), z = o.size || (o.id === 'copper' ? [38, 260] : [25, 220]);
    const Qr = rates(o, x, d.ff), c0 = [0, 1, 2, 3, 4, 5].map(zero), cf = pyr(d.feed, o), mt = metal(a.m, a.cu, o); for (let i = 0; i < NS; i++) { const m = a.m[i]; if (!m) continue; const [l, mi, lo] = libOf(o, X[i], ash), cu = mt[i]; let q0 = cu * l / o.G, q1 = cu * mi / G1, q2 = m * cf, k = Math.min(1, m * (1 - cf) / Math.max(q0 + q1, 1e-12)); q0 *= k; q1 *= k; c0[0][i] = q0 * (1 - Qr.s); c0[5][i] = q0 * Qr.s; c0[1][i] = q1; c0[2][i] = q2; c0[3][i] = m - q0 - q1 - q2; c0[4][i] = cu - q0 * o.G - q1 * G1; fitIn(c0, i, o.G); }
    const fs = d.re.fsol / 100 * (o.coal ? 0.08 / 0.35 : 1), w0 = Math.max(0, wat(a.t, fs) - a.w), rh = [M.RHO[0], M.RHO[1], M.RHO[2], M.RHO[3]];
    const B = {}; for (const k of ks) B[k] = bankOf(E[s[k].e], s[k].p, x, atPh(o, x, d.ff, s[k].p, Qr), o);
    const blank = () => ({ c: [0, 1, 2, 3, 4, 5].map(zero), w: 0 }), add = (q, v) => { for (let j = 0; j < 6; j++) for (let i = 0; i < NS; i++) q.c[j][i] += v.c[j][i]; q.w += v.w; }, solid = c => { let t = 0; for (const j of KM) t += sum(c[j]); return t; };
    const doBank = (k, q) => { const b = B[k], z = floatBank(b, q.c, q.w, rh, o), con = blank(); b.tau = z.tau; b.prof = z.prof; for (let j = 0; j < 6; j++) for (let i = 0; i < NS; i++) con.c[j][i] = Math.max(0, q.c[j][i] - z.L[j][i]); con.w = q.w - z.w; if (b.f.wash) { const ww = con.w * 0.3; con.w += ww; b.ww = ww; } return [con, { c: z.L, w: z.w }]; };
    const pos = k => ks.indexOf(k), cleaner = on('C') ? 'C' : on('RC') ? 'RC' : null, to = { R: [cleaner, on('S') ? 'S' : 'tail'], S: ['R', 'tail'], C: [on('RC') ? 'RC' : 'con', 'R'], RC: ['con', on('C') ? 'C' : 'R'] }; if (!cleaner) to.R[0] = 'con';
    const rgE = on('rg') ? E[s.rg.e] : null; let rg = null, inp = {}, out = {}; for (const k of ks) inp[k] = blank(); const fr = { c: c0, w: a.w + w0 };
    const regr = q => { const T = solid(q.c), S0 = st(q.c[0].map((v, i) => v + q.c[1][i] + q.c[2][i] + q.c[3][i] + q.c[5][i])), r = grind(S0, rgE, s.rg.p, H, q.c), n = { c: r.c, w: q.w }, S1 = st(n.c[0].map((v, i) => v + n.c[1][i] + n.c[2][i] + n.c[3][i] + n.c[5][i])), ra = cl(pq(S1) / Math.max(pq(S0), 1e-9), 0, 1), qm = 1 - ra ** 1.3, ql = (1 - ra) * 0.7; for (let i = 0; i < NS; i++) { const y = n.c[1][i] * qm, cu = y * G1; n.c[1][i] -= y; n.c[0][i] += cu / o.G; n.c[3][i] += y - cu / o.G; const u = Math.min(n.c[4][i] * ql, n.c[3][i] * o.G * 0.9); n.c[4][i] -= u; n.c[0][i] += u / o.G; n.c[3][i] -= u / o.G; } rg = { a: q, b: n, kw: r.kw, q: qm }; return n; };
    let dl = {}, er = 1, it = 0; for (; it < 400 && er > 1e-9; it++) {
      const nx = {}; for (const k of ks) nx[k] = blank(); add(nx.R, fr); out = { con: blank(), tail: blank() };
      for (const k of ks) { const [c, t] = doBank(k, inp[k]); B[k].c = c; B[k].t = t; let v = c; if (k === 'R' && rgE && solid(c.c) > 1e-6) v = regr(c); add(nx[to[k][0]] || out[to[k][0]], v); add(nx[to[k][1]] || out[to[k][1]], t); }
      er = 0; for (const k of ks) { if (k === 'C' || k === 'RC') { const T = solid(nx[k].c), y = o.coal ? 0.06 : k === 'C' ? 0.22 : 0.18; dl[k] = Math.max(0, wat(T, y) - nx[k].w); nx[k].w += dl[k]; } else dl[k] = 0; er = Math.max(er, Math.abs(solid(nx[k].c) - solid(inp[k].c)) / Math.max(a.t, 1e-6), Math.abs(nx[k].w - inp[k].w) / Math.max(a.t, 1e-6)); } inp = nx;
    }
    const S_ = q => { const m = zero(); for (const j of KM) for (let i = 0; i < NS; i++) m[i] += q.c[j][i]; return st(m, q.w, (sum(q.c[0]) + sum(q.c[5])) * o.G + sum(q.c[1]) * G1 + sum(q.c[4])); }, ww = ks.reduce((q, k) => q + (B[k].ww || 0), 0), R = {};
    for (const k of ks) { const b = B[k], [c, t] = [S_(b.c), S_(b.t)], fd = S_(inp[k]), v = b.f.tau ? 0 : b.p.v * b.p.nc, H1 = b.f.H || 6 * (Math.min(300, b.p.v || 100) / 300) ** 0.31, q = fd.t / H.rho + fd.w, A = b.f.tau ? q / 60 / 1.0 * b.p.nc : b.f.bed ? Math.max(v / 4, 0.1) : v / H1, air = b.h.jg / 100 * A; let kw = 0;
      if (b.f.kw) kw += b.f.kw * (b.p.v >= 200 ? 0.85 : b.p.v >= 80 ? 1.1 : 1.4) * v * mo; if (b.e.id === 'mech') kw += M.blow(air, (fd.t + fd.w) / Math.max(q, 1e-9) * 9.81 * H1 * 0.85 + 20) * mo; if (b.e.id === 'column') kw += M.blow(air, 350) * mo + PUMP(fd, 14); if (b.f.tau) kw += PUMP(fd, 22) * 1.5 * b.p.nc; if (b.f.bed) kw += M.blow(Math.min(air, A * 0.005), 100) * mo + PUMP(fd, 12); kw += PUMP(c, 18) + (k === 'C' || k === 'RC' ? PUMP(t, 18) : 0);
      const fw = dl[k] + (b.ww || 0); R[k] = { wk: { b, c: inp[k].c, w: inp[k].w, s: fd, A }, feed: st(fd.m, fd.w - dl[k], fd.cu), con: c, tail: t, dil: fw, tau: b.tau, prof: b.prof, h: b.h, kw, load: c.t / Math.max(A, 1e-6), sol: fd.t / Math.max(fd.t + fd.w, 1e-9) }; }
    return { feed: st(a.m, a.w + w0, a.cu), w0, dil: ks.reduce((q, k) => q + dl[k], 0) + ww, con: S_(out.con), tail: S_(out.tail), b: R, rg: rg && { a: S_(rg.a), b: S_(rg.b), kw: rg.kw, q: rg.q }, it, er };
  }
  let CAL = {"copper":1.418,"gold":1.147,"silver":1.103,"platinum":0.822,"nickel":0.87,"zinc":1.196,"lead":1.19,"coal":2.104};

  // Sets mill sizes and the cyclone for a target product size: SAG or AG filling near 27%, recirculating load near 250%.
  function autosize(d, target) {
    const n = clone(d), T = target || M.withOre(d.ore, () => M.VARS.p80.base), s = n.s; if (d.ore === 'coal') return n; const F0 = run(n, 1);
    const m1 = s.m1.e !== 'none' && E[s.m1.e], m2 = s.m2.e !== 'none' && E[s.m2.e], t = n.feed.t, step = (v, a) => +(Math.round(v / a) * a).toFixed(2), bi = (lo, hi, f, k = 11) => { for (let i = 0; i < k; i++) { const m = Math.sqrt(lo * hi); f(m) ? lo = m : hi = m; } return Math.sqrt(lo * hi); };
    if (m1 && m1.k === 'sag') { const p = s.m1.p, only = clone(n); if (m2) { only.s.cl = { e: 'none', p: {} }; } for (const N of [1, 2, 3, 4, 6]) { p.n = N; const Dm = bi(4, 12.8, D => { p.D = only.s.m1.p.D = D; only.s.m1.p.n = N; const u = run(only, 1).U.m1, J = parseFloat(u.facts[4][1]); return J > 27; }); p.D = step(Dm, 0.1); if (Dm < 12.6) break; } }
    const mk = m2 ? 'm2' : m1 && m1.k !== 'sag' ? 'm1' : null; if (!mk) return n; const e = E[s[mk].e], p = s[mk].p; let u1, fr; const fr_ = () => { u1 = run(n, 1); fr = m2 && m1 ? pq(u1.U.m1.out[0][1]) : pq(u1.U.pre.out[0][1]); };
    const setK = kW => { if (e.k === 'stir') { p.n = Math.ceil(kW / 0.9 / e.kw?.[1] || kW / 7200) || 1; if (e.id === 'isa') p.n = Math.ceil(kW / 7000); p.kw = Math.max(200, step(kW / 0.9 / p.n, 50)); } else { for (p.n = 1; p.n < 6; p.n++) { p.D = 1; const D = (kW / pTum(p, e)) ** (1 / 3.3) ; p.D = D; if (D <= e.p.D[3]) break; } p.D = step(cl(p.D, e.p.D[2], e.p.D[3]), 0.1); } };
    if (m1 && m2 && m1.k !== 'sag') { const p = s.m1.p, f1 = pq(F0.U.pre.out[0][1]) * 1000, w = Math.max(0.6, 0.95 * M.morrell(n.feed.Mia, 1200, Math.max(f1, 2000))) * t; for (p.n = 1; p.n < 6; p.n++) { p.D = 1; p.D = (w / pTum(p, m1)) ** (1 / 3.3); if (p.D <= m1.p.D[3]) break; } p.D = step(cl(p.D, m1.p.D[2], m1.p.D[3]), 0.1); }
    fr_(); const W = t * Math.max(1, M.morrell(n.feed.Mib, T, Math.min(fr * 1000, 750)) + (fr > 0.75 ? 0.95 * M.morrell(n.feed.Mia, 750, fr * 1000) : 0)) / (e.f.e || 1); setK(W); if (s.cl.e === 'none') return n;
    const c = s.cl, key = c.e === 'cyclone' ? 'Dc' : c.e === 'fscreen' ? 'ap' : 'd50', lim = E[c.e].p[key]; let kW = W; for (let r = 0; r < 5; r++) { if (c.e === 'cyclone') for (c.p.Do = 35; c.p.Do > 26; c.p.Do -= 3) { c.p.Dc = 250; if (run(n, 1).kpi.p80 < T) break; } c.p[key] = step(cl(bi(c.e === 'cyclone' ? 250 : lim[2], lim[3], v => { c.p[key] = v; const z = run(n, 1); return z.kpi.p80 < T; }, 8), lim[2], lim[3]), lim[4]); const z = run(n, 1).U.cl.rl; if (!z || Math.abs(z - 2.5) < 0.3) break; kW *= cl((z / 2.5) ** 0.3, 0.7, 1.5); setK(kW); }
    return n;
  }
  // Swaps one machine and gives it a sensible size for its duty: opening for crushers, power for mills, cell sizes carried over
  function pick(d, k, id) {
    const n = clone(d), was = n.s[k], e = E[id], q = n.s[k] = def(id); if (id === 'none') return n;
    if (e.k === 'crush') { const r = run(n, 1), u = r.U[k], a = u.in.length ? k === 'c3' && n.s.sc.e !== 'none' ? r.U.c2.out[0] && r.U.c2.out[0][1] : k === 'pc' ? u.in[0][1] : (u.in[0][0] === 'Screen oversize' ? r.U.c1.out[0][1] : u.in[0][1]) : null, top = a ? pq(a, 0.98) : 0, i = e.sz.findIndex(z => z[1] * (id === 'hpgr' ? 1 : 0.85) >= top && z[2] * 2 >= a?.t); if (a) q.p.size = i < 0 ? e.sz.length - 1 : i; if (k === 'pc') q.p.size = 0; }
    if (e.k === 'fl' && was && was.p.froth) { for (const z of ['nc', 'v', 'jg', 'froth']) if (z in q.p && z in was.p) q.p[z] = was.p[z]; if (e.f.wash) { q.p.froth = Math.max(40, q.p.froth); if (id === 'jameson') q.p.nc = Math.min(q.p.nc, k === 'R' ? 2 : 1); } else if (was.p.froth >= 40) q.p.froth = k === 'R' || k === 'S' ? 16 : 26; if (E[was.e].id === 'jameson') { const b = design(d.ore).s[k]; q.p.nc = b.p.nc; q.p.v = b.p.v; } }
    if (e.k === 'thick') q.p.D = cl(was && was.p.D || 20, e.p.D[2], e.p.D[3]); if (e.k === 'filter' && q.p.A && was && was.p.A) q.p.A = cl(was.p.A, e.p.A[2], e.p.A[3]);
    if (k === 'rg') { const t = run(d).U.R.out[0][1].t; if (e.k === 'stir') q.p.kw = cl(Math.round(t * 8 / 50) * 50, e.p.kw[2], e.p.kw[3]); else { q.p.D = 1; q.p.D = +cl((t * 9 / pTum(q.p, e)) ** (1 / 3.3), 2, 8.5).toFixed(1); } }
    return (k === 'm1' || k === 'm2' || k === 'cl') && n.ore !== 'coal' ? autosize(n) : n;
  }
  // Reads a typed sieve analysis: one size a line, size in mm and % passing
  function readSieve(text) {
    const a = []; let bad = 0; for (const l of text.split(/\n/)) { if (!l.trim()) continue; const q = l.trim().split(/[\t;]+|,\s+|\s+/).map(v => parseFloat(v.replace(/,/g, '.').replace('%', ''))); if (q.length < 2 || !(q[0] > 0) || !(q[1] >= 0 && q[1] <= 100)) { bad++; continue; } a.push([q[0], q[1]]); } a.sort((p, q) => q[0] - p[0]);
    const up = a.some((p, i) => i && p[1] > a[i - 1][1]), dup = a.some((p, i) => i && p[0] === a[i - 1][0]), err = a.length < 2 ? 'Enter at least two sizes, each with a size in mm and a % passing between 0 and 100.' : dup ? 'The same size appears twice.' : up ? 'The % passing must fall as the size gets smaller. Check that you entered % passing, not % retained.' : a[0][1] < 20 ? 'The largest size must pass more than 20%.' : ''; return { a, bad, err };
  }
  return { sites, mid, pyr, metal, atPh, LIME, readSieve, rates, bankOf, floatBank, FF, KM, _h: { fitIn, sum, zero, over, PUMP, wat, libOf, feedStream, brk, spd, vol, C: () => ({ KB, KS, SG, FC }) }, pick, E, S, X, NS, stations, ORE, COAL, FEED, FV, def, design, run, autosize, pq, passing, tn, crush, cyclone, grind, sagmill, pSag, pTum, gr, st, _cal: v => { CAL = v; }, _sized: v => { SIZED = v; }, _k: (a, b, c) => { KB = a; KS = b; if (c) SG = c; }, _get: () => [CAL, SIZED], oreFor, feedStream, ZN, WASH, _base: (id, F) => { BASE[id] = FF[id] = F; } };
})();
if (typeof module !== 'undefined') module.exports = Plant;
