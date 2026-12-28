/* Models for the sampling, handling, liberation and water pages. python/support.py is the second version of all of them. */
const Support = (() => {
  const cl = (v, a, b) => Math.min(b, Math.max(a, v)), PI = Math.PI, G = 9.81, rad = d => d * PI / 180, sum = a => a.reduce((s, v) => s + v, 0);
  // Park and Miller random numbers, so that Python can repeat every draw
  const rng = s => { let z = Math.max(1, Math.round(s) % 2147483647); return () => (z = z * 16807 % 2147483647) / 2147483647; };
  const normal = r => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * PI * r());

  /* ---------- sampling ---------- */
  const GOLD = { low: { n: 'Low-grade gold ore, about 5 g/t', K: 94, a: 1.01, g: 5.1 }, high: { n: 'High-grade gold ore, about 63 g/t', K: 15.7, a: 1.13, g: 62.9 } };
  // steps: [[top size cm, mass kept g], ...]; lot in g. Each split adds K d^a (1/kept - 1/before)
  function protocol({ K, a, steps, lot = Infinity }) { let before = lot; const s = steps.map(([d, m]) => { const v = K * d ** a * Math.max(0, 1 / m - 1 / before); before = Math.min(before, m); return v; }), v = sum(s); return { s, v, sd: Math.sqrt(v), ci: 1.96 * Math.sqrt(v), lab: Math.sqrt(sum(s.slice(1))) }; }
  // Cutter across a falling stream. t in t/h, gap in mm, v in m/s, top size in mm
  function cutter({ t, gap, v, d, need }) { const inc = t / 3.6 * gap / 1000 / v, least = Math.max(10, 3 * d), n = Math.max(1, Math.ceil(need / inc)); return { inc, least, n, wide: gap >= least, slow: v <= 0.6 }; }

  /* ---------- metal accounting ---------- */
  // m: {F: [value, error %], C, T, f, c, t}. Mass in t, assays in any one unit. A Gauss-Newton fit moves the readings as little as possible, in units of their own error
  function reconcile(m) {
    const K = ['F', 'C', 'T', 'f', 'c', 't'], w = K.map(k => 1 / (m[k][0] * m[k][1] / 100)), z = K.map(k => m[k][0]), at = x => [x[0] + x[1], x[0], x[1], (x[0] * x[2] + x[1] * x[3]) / (x[0] + x[1]), x[2], x[3]]; let x = [z[1], z[2], z[4], z[5]];
    for (let i = 0; i < 60; i++) { const y = at(x), r = y.map((v, j) => (v - z[j]) * w[j]), J = x.map((v, j) => { const h = Math.abs(v) * 1e-6, q = x.slice(); q[j] += h; return at(q).map((u, k) => (u - y[k]) / h * w[k]); }), A = J.map(a => [...J.map(b => sum(a.map((v, k) => v * b[k]))), -sum(a.map((v, k) => v * r[k]))]); for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) if (q !== p) { const f = A[q][p] / A[p][p]; for (let k = p; k < 5; k++) A[q][k] -= f * A[p][k]; } let big = 0; x = x.map((v, j) => { const d = A[j][4] / A[j][j]; big = Math.max(big, Math.abs(d / v)); return v + d; }); if (big < 1e-13) break; }
    const y = at(x), o = Object.fromEntries(K.map((k, i) => [k, y[i]])), pull = Object.fromEntries(K.map((k, i) => [k, (y[i] - z[i]) * w[i]])); return { ...o, R: o.C * o.c / (o.F * o.f), pull, q: sum(Object.values(pull).map(v => v * v)) };
  }
  function balance(m) {
    const v = k => m[k][0], e = k => m[k][1] / 100, inn = v('F') * v('f'), con = v('C') * v('c'), tail = v('T') * v('t'), sd = Math.hypot(inn * Math.hypot(e('F'), e('f')), con * Math.hypot(e('C'), e('c')), tail * Math.hypot(e('T'), e('t'))), loss = inn - con - tail;
    const two = (f, c, t) => c * (f - t) / (f * (c - t)), f = v('f'), c = v('c'), t = v('t'), R2 = two(f, c, t), dR = (k, h) => { const a = { f, c, t }; a[k] *= 1 + h; const b = { f, c, t }; b[k] *= 1 - h; return (two(a.f, a.c, a.t) - two(b.f, b.c, b.t)) / (2 * h); }, sd2 = Math.hypot(...['f', 'c', 't'].map(k => dR(k, 1e-5) * e(k)));
    return { inn, con, tail, loss, pct: loss / inn * 100, sd, sdp: sd / inn * 100, z: loss / sd, direct: con / inn, two: R2, sd2, sdd: con / inn * Math.hypot(e('F'), e('f'), e('C'), e('c')) };
  }
  // Months of readings around a true plant, with one instrument reading high by bias %
  function months({ F, f, R, c, err, bias, on, n = 24, seed = 5 }) {
    const r = rng(seed), out = []; let run = 0, vr = 0, inn = 0; for (let i = 0; i < n; i++) { const C = F * f * R / c, T = F - C, t = F * f * (1 - R) / T, tr = { F, C, T, f, c, t }, m = {}; for (const k in tr) m[k] = [tr[k] * (1 + err[k] / 100 * normal(r)) * (k === on ? 1 + bias / 100 : 1), err[k]]; const b = balance(m); run += b.loss; vr += b.sd ** 2; inn += b.inn; out.push({ m, pct: b.pct, sdp: b.sdp, cum: run / inn * 100, band: 1.96 * Math.sqrt(vr) / inn * 100 }); } return out;
  }
  // A shipment: every part of the error in %, added as squares
  const shipment = ({ oz, value, parts }) => { const v = parts.map(p => (oz * p / 100) ** 2), t = sum(v); return { v, total: t, sd: Math.sqrt(t), pct: Math.sqrt(t) / oz * 100, money: value * Math.sqrt(t) / oz }; };

  /* ---------- conveyor ---------- */
  function belt({ Q, v, B, L, H, rho, sur = 20, trough = 35, qB, qR = 12, mu = 0.35, wrap = 180, eff = 0.9, f = 0.02, L0 = 85, sp = 1.2 }) {
    const w = B / 1000, b = 0.9 * w - 0.05, l = 0.38 * w, la = rad(trough), s = b - l, tilt = Math.atan(H / Math.max(L, Math.abs(H) + 0.01)), area = (Math.tan(rad(sur)) / 6 * (l + s * Math.cos(la)) ** 2 + (l + s / 2 * Math.cos(la)) * s / 2 * Math.sin(la)), cap = area * v * 3600 * rho * Math.cos(tilt);
    qB = qB || 0.0115 * B; const qG = Q / 3.6 / v, C = Math.max(1.02, (L + L0) / L), flat = C * f * L * G * (qR + (2 * qB + qG) * Math.cos(tilt)), lift = H * qG * G, Fu = flat + lift, P = Fu * v / 1000, grip = Math.exp(mu * rad(wrap)), slip = Math.max(0, Fu) / (grip - 1), sag = (qB + qG) * G * sp / (8 * 0.02), T2 = Math.max(slip, sag);
    return { b, area, cap, load: Q / cap, qB, qG, C, flat, lift, Fu, P, motor: P / eff, grip, slip, sag, T2, T1: Fu + T2, strength: (Fu + T2) * 8 / B, tilt: tilt * 180 / PI, kwh: P / eff / Q };
  }
  // The worked CEMA example, in pounds and feet, with the constants that the paper prints
  function cema({ Q = 150, rho = 75, V = 689, L = 500.82, H = 134.18, Wb = 3.5, Ai = 1.8, Si = 5, Ky = 0.031, V0 = 0 } = {}) { const Wm = Q * 2000 / (60 * V), Kx = 0.00068 * (Wb + Wm) + Ai / Si, Tx = L * Kx, Tyc = L * Ky * Wb, Tyr = L * 0.015 * Wb, Tym = L * Ky * Wm, Tm = H * Wm, Tam = 2.8755e-4 * Q * (V - V0), Te = Tx + Tyc + Tyr + Tym + Tm + Tam, hp = Te * V / 33000; return { Wm, Kx, Tx, Tyc, Tyr, Tym, Tm, Tam, Te, hp, kw: hp * 0.7457 }; }

  /* ---------- bin and stockpile ---------- */
  function bin({ rho, c0, slope, ff, del, wall, half, mdot, lump, slot }) {
    const d = rad(del), w = Math.min(rad(wall), d * 0.999), x = Math.sin(w) / Math.sin(d), m = slot ? 0 : 1, limit = 90 - Math.acos(cl((1 - Math.sin(d)) / (2 * Math.sin(d)), -1, 1)) * 90 / PI - (w + Math.asin(cl(x, 0, 1))) * 90 / PI, weak = 1 - slope * ff, cas = weak > 0 ? c0 / weak : Infinity, Hq = slot ? 1 + half / 180 : 2 + half / 60, arch = Hq * cas * 1000 / (rho * G), jam = (slot ? 3 : 6) * lump / 1000;
    const rate = B => { const A = slot ? B * 3 * B : PI / 4 * B * B; return rho * A * Math.sqrt(B * G / (2 * (1 + m) * Math.tan(rad(half)))) * 3.6; }; let lo = 0, hi = 20; for (let i = 0; i < 80; i++) { const z = (lo + hi) / 2; rate(z) < mdot ? lo = z : hi = z; } const flow = hi, need = Math.max(arch, jam, flow); return { limit, safe: limit - 3, mass: half <= limit - 3, cas, Hq, arch, jam, flow, need, by: need === arch ? 'arch' : need === jam ? 'jam' : 'flow', rate, max: rate(need) };
  }
  const janssen = ({ rho, D, z, wall, K }) => { const mu = Math.tan(rad(wall)), p = rho * G * D / (4 * mu * K) * (1 - Math.exp(-4 * mu * K * z / D)); return { p, side: K * p, water: 1000 * G * z }; };
  const beverloo = ({ rho, D, d, k = 1.4 }) => 0.58 * rho * Math.sqrt(G) * Math.max(0, D - k * d) ** 2.5;
  // Cone of ore. The draw-down slope is 10 degrees steeper than the pile. outs: distance of each outlet from the centre, as a share of the radius
  function pile({ rho, H, angle, outs = [0], extra = 10, len = 0, t = 0 }) {
    const tA = Math.tan(rad(angle)), R = H / tA, tB = Math.tan(rad(angle + extra)), cone = PI * R * R * H / 3, V = cone + len * R * H; let live = 0; const n = 160, h = 2 * R / n;
    if (!len) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -R + (i + 0.5) * h, y = -R + (j + 0.5) * h, top = H - Math.hypot(x, y) * tA; if (top > 0) { const bot = Math.min(...outs.map(o => Math.hypot(x - o * R, y) * tB)); if (bot < top) live += (top - bot) * h * h; } }
    return { R, V, mass: V * rho / 1000, live: len ? null : live / V, one: (tA / (tA + tB)) ** 2, hours: t ? live * rho / 1000 / t : null };
  }

  /* ---------- liberation ---------- */
  /* Mineral is drawn as balls of diameter g placed at random in rock until they fill the share phi. A cube of side d is cut out at a random place and read at n x n x n points.
     Returns, per class of mineral content, the share of the mineral and of all solids. rhoM and rhoG turn volume into mass. */
  const EDGE = [0.3, 0.6, 0.9];
  function cut({ d, g, phi, n = 6, N = 700, seed = 3, rhoM = 4.2, rhoG = 2.7 }) {
    const r = rng(seed), rad_ = g / 2, w = d + 2 * rad_, lam = -Math.log(1 - phi) / (4 / 3 * PI * rad_ ** 3) * w ** 3, q = Array.from({ length: 4 }, () => [0, 0]); let none = 0, vol = 0, vm = 0;
    const L = Math.exp(-Math.min(lam, 600)); for (let i = 0; i < N; i++) {
      let k = 0; if (lam < 500) { let p = r(); while (p > L) { k++; p *= r(); } } else k = Math.round(lam); const S = Array.from({ length: k }, () => [r() * w - rad_, r() * w - rad_, r() * w - rad_]); let hit = 0;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) { const x = (a + 0.5) * d / n, y = (b + 0.5) * d / n, z = (c + 0.5) * d / n; for (const s of S) if ((s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2 < rad_ * rad_) { hit++; break; } }
      const v = hit / n ** 3, m = v * rhoM, gg = (1 - v) * rhoG, j = v >= EDGE[2] ? 3 : v >= EDGE[1] ? 2 : v >= EDGE[0] ? 1 : 0; q[j][0] += m; q[j][1] += gg; vol += v; vm += m; if (!hit) none++; }
    return { cls: q.map(c => [c[0] / N, c[1] / N]), free: vm ? q[3][0] / vm : 0, phi: vol / N, none: none / N };
  }
  // Chance that a cube holds no mineral at all, by geometry (the volume of the cube grown by the ball)
  const barren = (d, g, phi) => { const r = g / 2; return Math.exp(Math.log(1 - phi) * (d ** 3 + 6 * d * d * r + 3 * PI * d * r * r + 4 / 3 * PI * r ** 3) / (4 / 3 * PI * r ** 3)); };
  const SIZES = [212, 150, 106, 75, 53, 38, 27, 19, 13, 7];
  // P80 in um to the share of solids in each size: 80% finer than P80 on a Rosin-Rammler curve
  const mix = (P80, m = 1) => { const F = x => 1 - Math.exp(-Math.log(5) * (x / P80) ** m), e = [1e9, 180, 126, 89, 63, 45, 32, 23, 16, 10, 0]; return SIZES.map((_, i) => F(e[i]) - F(e[i + 1])); };
  // Recovery of a grain rises in a straight line with its mineral content. Below about fine um the bubbles start to miss it
  function float({ P80, g, head, pure, rhoM, rhoG, Rf, R0, fine, Wi, F80, price, power }, cache = {}) {
    const x = head / pure, phi = (x / rhoM) / (x / rhoM + (1 - x) / rhoG), W = mix(P80), rows = SIZES.map((d, i) => { const k = [d, g, phi.toFixed(6)].join(), c = cache[k] || (cache[k] = cut({ d, g, phi, rhoM, rhoG })); return { d, w: W[i], c }; });
    let M = 0, Gg = 0, rm = 0, rg = 0, fr = 0; const cls = [0, 1, 2, 3].map(() => [0, 0, 0]);
    for (const { d, w, c } of rows) { const t = sum(c.cls.map(a => a[0] + a[1])), hit = d / (d + fine), v = w / t; c.cls.forEach(([m, q], j) => { const s = m + q ? (m / rhoM) / (m / rhoM + q / rhoG) : 0, R = (R0 + (Rf - R0) * s * hit) / 100; M += v * m; Gg += v * q; rm += v * m * R; rg += v * q * R; cls[j][0] += v * m; cls[j][1] += v * q; cls[j][2] += v * m * R; }); fr += v * c.cls[3][0]; }
    const E = 10 * Wi * Math.max(0, 1 / Math.sqrt(P80) - 1 / Math.sqrt(F80)), rec = rm / M, grade = rm / (rm + rg) * pure; return { phi, rows, cls, free: fr / M, rec, grade, E, mass: rm + rg, value: rec * head / 100 * price - E * power };
  }
  // Kelley's concentrate, after Sutherland: size limits, % of the chalcopyrite liberated
  const KELLEY = [[150, 212, 54], [106, 150, 67], [75, 106, 76], [53, 75, 87], [38, 53, 90], [24, 38, 95], [17, 24, 96], [12, 17, 97]];

  /* ---------- water ---------- */
  // Two-charge ions, mol weights. Water of Dzingai and others, mg/L
  const ION = { Ca: [40.08, 2], Mg: [24.305, 2], Na: [22.99, 1], Cl: [35.45, 1], SO4: [96.06, 2], NO3: [62.0, 1], CO3: [60.01, 2] }, SPW = { Ca: 80, Mg: 70, Na: 153, Cl: 287, SO4: 240, NO3: 176, CO3: 17 };
  const strength = w => sum(Object.keys(ION).map(k => (w[k] || 0) / 1000 / ION[k][0] * ION[k][1] ** 2)) / 2, davies = (z, I) => 10 ** (-0.509 * z * z * (Math.sqrt(I) / (1 + Math.sqrt(I)) - 0.3 * I));
  const KG = (() => { const c = 2.6 / 172.17, I = 4 * c; return c * c * davies(2, I) ** 2; })();     // matched to 2.6 g/L of gypsum in clean water
  // Mixes come to rest at gypsum saturation: x mol/L leaves as gypsum
  function gypsum(w) { const ca = w.Ca / 40080, so = w.SO4 / 96060, at = x => { const v = { ...w, Ca: (ca - x) * 40080, SO4: (so - x) * 96060 }, I = Math.min(0.5, strength(v)); return (ca - x) * (so - x) * davies(2, I) ** 2 / KG; }, s0 = at(0); if (s0 <= 1) return { ...w, sat: s0, solid: 0 }; let lo = 0, hi = Math.min(ca, so); for (let i = 0; i < 80; i++) { const z = (lo + hi) / 2; at(z) > 1 ? lo = z : hi = z; } return { ...w, Ca: (ca - lo) * 40080, SO4: (so - lo) * 96060, sat: 1, solid: lo * 172.17 * 1000 }; }
  /* Plant water. t solids t/h, use m3/t in the plant, lost m3/t that never comes back, raw water mg/L, ore releases g/t of each ion, share of the return water treated and what the treatment takes out */
  function circuit({ t, use, lost, raw, ore, treat = 0, out = 0.95, tank = 8, hours = 0 }) {
    const Q = t * use, L = Math.min(Q, t * lost), back = Q - L, V = Q * tank, c = {}, path = []; const ks = Object.keys(ION), rest = k => ((raw[k] || 0) * L + (ore[k] || 0) * t) / (L + back * treat * out); for (const k of ks) c[k] = rest(k); const end = gypsum(c), tau = V / (L + back * treat * out);
    for (let i = 0; i <= 60; i++) { const h = i / 60 * (hours || 5 * tau), v = {}; for (const k of ks) v[k] = c[k] + ((raw[k] || 0) - c[k]) * Math.exp(-h / tau); path.push([h, gypsum(v)]); } return { Q, L, back, V, tau, dry: c, end, I: strength(end), path, scale: end.solid * (L + back * treat * out) / 1000 };
  }

  /* ---------- dust, gas and noise ---------- */
  // AP-42 11.19.2, kg/t of PM10: [dry, wetted]. 13.2.4 for a drop in the open
  const AP = { crush: ['Crushing', 0.0012, 0.00027], fine: ['Fine crushing', 0.0075, 0.0006], screen: ['Screening', 0.0043, 0.00037], fscreen: ['Fine screening', 0.036, 0.0011], belt: ['Transfer from belt to belt', 0.00055, 2.3e-5] }, KP = { 30: 0.74, 10: 0.35, 5: 0.20, 2.5: 0.053 };
  const drop = (U, M, k = 0.35) => k * 0.0016 * (U / 2.2) ** 1.3 / (M / 2) ** 1.4;
  function dust({ t, counts, wet, cover, U, M, piles, sil, resp, air, vol, h }) { const rows = Object.keys(AP).map(k => ({ k, n: counts[k] || 0, g: (counts[k] || 0) * AP[k][wet ? 2 : 1] * t * 1000 })), open = piles * drop(U, M) * t * 1000, inn = sum(rows.map(r => r.g)), g = inn * (1 - cover / 100), room = vol * air, c = room ? g * 1000 / room * resp / 100 : Infinity, q = c * sil / 100, twa = q * h / 8; return { rows, open, inn, g, c, q, twa, need: g * 1000 * resp / 100 * sil / 100 * h / 8 / 0.1 / vol, year: (g + open) * 8000 / 1e6 }; }
  const hcn = ({ cn, pH, T = 25, mix = 100 }) => { const share = 1 / (1 + 10 ** (pH - 9.2)), kH = 12 * Math.exp(5000 * (1 / (T + 273.15) - 1 / 298.15)), mol = cn / 1000 / 26.02 * share, ppm = mol / kH / 1.01325 * 1e6; return { share, kH, mol, ppm, air: ppm / mix }; };
  const noise = L => { const p = L.filter(v => v > 0), t = p.length ? 10 * Math.log10(sum(p.map(v => 10 ** (v / 10)))) : 0; return { t, h: 8 / 2 ** ((t - 85) / 3) }; };
  return { rng, normal, GOLD, protocol, cutter, reconcile, balance, months, shipment, belt, cema, bin, janssen, beverloo, pile, cut, barren, SIZES, mix, float, KELLEY, ION, SPW, strength, davies, KG, gypsum, circuit, AP, KP, drop, dust, hcn, noise, EDGE };
})();
if (typeof module !== 'undefined') module.exports = Support;
