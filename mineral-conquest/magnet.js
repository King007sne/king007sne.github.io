/* Magnetic separation. Two parts, both matched to published tests.
   1. Magnetite on low intensity drums: silica left in the concentrate against grind size, s = 5 (P80 / P5)^m, with one size P5 for each ore and one m for all.
   2. Weakly magnetic ores (hematite, chromite) in high intensity machines: share caught = 1 - exp(-x), x = a B / (1 + B / b), and gangue x_g = c x^n.
   Sizes in um, field in tesla, masses for 100 of feed unless a rate is given. */
const Magnet = (() => {
  const FEM = 72.36, MU0 = 4e-7 * Math.PI;                         // % Fe in pure magnetite
  // Fitted by python/fit_magnet.py: m, Fe = f0 - f1 SiO2, and the share of loose gangue that a drum drags along
  const FIT = { m: 1.256, f0: 72.01, f1: 0.9021, drag: 0.0145 };
  const BASE = { t: 500, mag: 35, si: 45, P5: 60, wi: 14, F: 3000, P1: 75, regrind: 1, P2: 38, clean: 2, r: 98, D: 1200, sol: 35 };
  const locked = (P, P5) => 5 * (P / P5) ** FIT.m, iron = s => FIT.f0 - FIT.f1 * s, bond = (wi, P, F) => F > P ? 10 * wi * (1 / Math.sqrt(P) - 1 / Math.sqrt(F)) : 0;
  // Drum duty for each metre of width: Dworzanowski, SAIMM 2010, table IV. Largest grain, then t/h and m3/h for 900 mm and 1200 mm drums
  const DUTY = [[75, { 900: [20, 40, 30, 60], 1200: [40, 80, 60, 120] }], [300, { 900: [30, 50, 50, 80], 1200: [60, 100, 100, 160] }], [1000, { 900: [40, 60, 70, 100], 1200: [80, 120, 140, 200] }]];
  const WIDTHS = [600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 3000];
  function drums(t, solids, sg, P80, D) {
    const top = P80 * 1.7, row = DUTY.find(d => top <= d[0]) || DUTY[2], c = row[1][D], flow = t / sg + t * (100 - solids) / solids, m1 = t / c[1], m2 = flow / c[3], need = Math.max(m1, m2), n = Math.max(1, Math.ceil(need / 3 - 1e-9)), w = WIDTHS.find(x => x / 1000 * n >= need - 1e-9) || 3000;
    return { flow, top, size: row[0], cap: c, byMass: m1, byFlow: m2, need, n, w, low: t / (n * w / 1000) < c[0] };
  }
  // One pass over a drum. x: magnetite, locked gangue and loose gangue (t/h)
  const pass = (x, r) => ({ m: x.m * r, l: x.l * r, f: x.f * FIT.drag });
  function lims(q) {
    const p = { ...BASE, ...q }, r = p.r / 100, M = p.t * p.mag / 100, G = p.t - M, free = (m, P, all) => { const s = locked(P, p.P5), fe = iron(s), l = Math.min(all, m * (FEM / Math.max(20, fe) - 1)); return { m, l, f: all - l }; }, sum = x => x.m + x.l + x.f, siOf = x => { const fe = x.m / sum(x) * FEM; return Math.max(0, (FIT.f0 - fe) / FIT.f1); };
    const steps = [], add = (n, a, b, P, sol) => { const o = sum(b); steps.push({ n, in: sum(a), out: o, fe: b.m / o * FEM, si: siOf(b), rec: b.m / M, P, sol, drum: drums(sum(a), sol, sum(a) / (a.m / 5.18 + (a.l + a.f) / 2.7), P, p.D) }); return b; };
    let a = free(M, p.P1, G), c = add('Rougher', a, pass(a, r), p.P1, p.sol), P = p.P1; const E1 = bond(p.wi, p.P1, p.F), rough = sum(c); let E2 = 0;
    if (p.regrind && p.P2 < p.P1) { P = p.P2; E2 = bond(p.wi, p.P2, p.P1) * rough / p.t; c = free(c.m, P, c.l + c.f); }
    for (let i = 0; i < p.clean; i++) c = add(`Cleaner ${i + 1}`, c, pass(c, r), P, 25);
    const out = sum(c), last = steps[steps.length - 1], whole = bond(p.wi, P, p.F);
    return { p, steps, out, tail: p.t - out, fe: last.fe, si: last.si, rec: c.m / M, mass: out / p.t, E1, E2, E: E1 + E2, whole, saved: whole - E1 - E2, rough, tube: locked(P, p.P5), feedFe: 'x' };
  }
  /* High intensity tests. rows: field, mass to concentrate %, grade %, recovery %. pure: grade of the clean mineral, %.
     k: a, b, c, n, fitted by python/fit_magnet.py. For the Mintek chromite test the paper gives the coil current, not the field. */
  const ORES = {
    ang: { n: 'Hematite slimes, Angola', el: 'Fe', src: 'dac', pure: 69.94, feed: 37.34, unit: 'T', size: '82% below 38 µm', by: 'Mintek, SLon-100 pulsating separator', rows: [[0.3, 31.6, 54.4, 45.9], [0.4, 43.2, 53.3, 61.8], [0.6, 51.5, 52.3, 72.1]], lim: [0.1, 1], def: 0.6 },
    t18: { n: 'Drum tailings, Minnesota ore 18-3', el: 'Fe', src: 'nrri', pure: 66, feed: 15.7, unit: 'T', size: 'P80 about 67 µm', by: 'NRRI, pulsating separator with 2 mm rods', rows: [[0.1, 16.7, 34.89, 43.3], [0.2, 32.3, 30.25, 67.1], [0.4, 45, 25.53, 78.9], [0.8, 57, 22.8, 85.7], [1.2, 57, 22.31, 86.3]], lim: [0.1, 1.3], def: 0.4 },
    t16: { n: 'Drum tailings, Minnesota ore 16-1', el: 'Fe', src: 'nrri', pure: 66, feed: 15.7, unit: 'T', size: 'P80 about 59 µm', by: 'NRRI, pulsating separator with 2 mm rods', rows: [[0.1, 10.3, 42.25, 26.8], [0.2, 23.4, 34.05, 53.8], [0.4, 39.9, 26.77, 67.5], [0.8, 52.1, 22.48, 76.9], [1.2, 57.2, 21.93, 80.8]], lim: [0.1, 1.3], def: 0.4 },
    t19: { n: 'Oxidised iron ore, Minnesota 19-2', el: 'Fe', src: 'nrri', pure: 66, feed: 41.8, unit: 'T', size: 'P80 40 µm', by: 'NRRI, rougher and cleaner, 2 mm rods', rows: [[0.1, 12.9, 60.99, 18.9], [0.4, 53.3, 56.02, 71.2], [0.8, 66, 52.23, 82.2]], lim: [0.1, 1], def: 0.4 },
    mg2: { n: 'Chromite, MG2 seam, Bushveld', el: 'Cr₂O₃', src: 'six', pure: 46.5, feed: 27.6, unit: 'A', size: 'slimes removed', by: 'Mintek, SLon pulsating separator', rows: [[450, 23.9, 43.3, 33.96], [500, 29.95, 42.95, 41.86], [1200, 57.29, 29.5, 71.12]], lim: [300, 1300], def: 500 },
    tur: { n: 'Chromite tailings, Eskiköy', el: 'Cr₂O₃', src: 'ozy', pure: 50, feed: 8.13, unit: 'T', size: '38 to 100 µm', by: 'Laboratory wet high intensity separator', rows: [[0.49, 60.9, 12.27, 91.92], [0.86, 78.13, 10.14, 97.16], [1.1, 89.46, 9.03, 99.25]], lim: [0.3, 1.2], def: 0.49 }
  };
  const KS = /*KS*/{"ang": [2.2164, 50.0, 0.25883, 0.92612], "t18": [8.0484, 0.34643, 0.24078, 1.4145], "t16": [4.6569, 0.53872, 0.30709, 1.5625], "t19": [2.867, 4.6565, 0.21619, 1.2013], "mg2": [0.0010341, 50000.0, 0.34857, 2.4608], "tur": [6.6524, 1.6326, 0.17829, 1.6044]}/*KS*/;
  for (const k in KS) ORES[k].k = KS[k];
  const catchOf = (k, B) => { const x = k[0] * B / (1 + B / k[1]), g = k[2] * x ** k[3]; return [1 - Math.exp(-x), 1 - Math.exp(-g), x, g]; };
  // stages: rough, then a scavenger on the tailings (scav 1) and a cleaner on the concentrate (clean 1), all at the chosen field
  function high(id, B, o = {}) {
    const O = ORES[id], v = O.feed / O.pure * 100, g = 100 - v, [rv, rg, x, xg] = catchOf(O.k, B), pt = (cv, cg) => ({ mass: cv + cg, grade: cv / (cv + cg) * O.pure, rec: cv / v });
    let cv = v * rv, cg = g * rg; const rough = pt(cv, cg); let sv = 0, sg = 0; if (o.scav) { sv = (v - cv) * rv; sg = (g - cg) * rg; }
    cv += sv; cg += sg; if (o.clean) { cv *= rv; cg *= rg; }
    return { v, g, rv, rg, x, xg, rough, out: pt(cv, cg), tail: (v - cv) / (100 - cv - cg) * O.pure };
  }
  /* Pull on one grain. chi in 1e-8 m3/kg. Magnetite stops gaining at sat (A m2/kg). Rod matrix: the rod adds 2 B0 / radius of gradient until the steel saturates */
  const MINERALS = { mag: ['Magnetite', 5180, 50000, 92], hem: ['Hematite', 5260, 300, 0], chr: ['Chromite', 4500, 150, 0], ilm: ['Ilmenite', 4720, 120, 0], qtz: ['Quartz', 2650, -0.6, 0] };
  const FIELDS = { drum: ['Ferrite drum', 0.17, 4, 25], rare: ['Rare earth drum', 0.6, 30, 10], slon: ['Rod matrix, 2 mm rods', 1, 0, 1] };
  const rodGrad = B => Math.min(2 * B, 2.1) / 0.001;
  function pull(min, field, d, B) {
    const [, rho, chi, sat] = MINERALS[min], F = FIELDS[field], b = B || F[1], grad = field === 'slon' ? rodGrad(b) : F[2] * b / F[1]; let s = chi * 1e-8 * b / MU0; if (sat) s = Math.min(s, sat);
    const acc = s * grad, m = Math.PI / 6 * d ** 3 * 1e-18 * rho, w = 9.81 * (1 - 1000 / rho), net = acc - w, v = net * d * d * 1e-12 * rho / (18 * 0.001);
    return { b, grad, s, acc, ratio: acc / w, force: m * acc, weight: m * w, v, gap: F[3], time: v > 0 ? F[3] / 1000 / v : Infinity };
  }
  // Same ore at several grind sizes. P80, mass to concentrate, Fe, SiO2
  const GRIND = [
    ['Minnesota 17-1', 'nrri', [[75, 11.8, 62.12, 10.51], [38, 9.5, 68.08, 4.29], [31, 9.4, 69.46, 3.35]]], ['Minnesota 17-2', 'nrri', [[77, 14.8, 62.76, 9.97], [39, 12.3, 68.29, 4.79], [32, 11.8, 69.56, 3.44]]],
    ['Minnesota 17-3', 'nrri', [[83, 19.2, 62.92, 10.31], [40, 16.5, 68.89, 3.66], [32, 16.2, 69.97, 2.77]]], ['Minnesota 17-4', 'nrri', [[85, 25.8, 62.77, 9.9], [40, 22, 67.99, 3.89], [34, 21.3, 69.13, 3.2]]],
    ['Minnesota 18-3', 'nrri', [[141, 38.8, 62.92, 10.71], [75, 34.3, 67.27, 4.98], [41, 32, 69.45, 2.35]]], ['Minnesota 16-1', 'nrri', [[69, 32.6, 67.13, 5.34], [46, 31.7, 68.92, 3.43], [39, 30.3, 69.6, 2.7]]], ['Minnesota 19-1', 'nrri', [[86, 29.6, 66.37, 6.16], [53, 27.4, 69.19, 2.8], [28, 26, 70.19, 1.5]]]
  ];
  // Concentrates used only as a test: Fe and SiO2 measured by others
  const TESTC = [['Robe Mesa area, two drum stages', 'coz', [[65.9, 7.2], [65.6, 7.6], [67.7, 5.6], [65.1, 8.4]]], ['Magnetite Range, 45 µm', 'acc', [[71.2, 1.3], [71.2, 1.17], [71, 1.37], [71.3, 1.22], [70.7, 1.56], [70.9, 1.5], [71.2, 1.19], [71.1, 1.06], [71, 1.33], [71.3, 1.07], [71.2, 1.22], [71.1, 1.22], [70.9, 1.55], [70.8, 1.24], [70.4, 2.13], [70.8, 1.69], [70.7, 1.92], [71.2, 1.34], [70.9, 1.43]]], ['Morrisey, 106 µm', 'aus', [[69.87, 2.84], [69.69, 3.1], [69.44, 3.48], [70.61, 2.08], [70.98, 1.71], [70.24, 2.49], [71.26, 1.34], [69.42, 3.24], [69.06, 3.51], [70.75, 1.47]]]];
  // Drum against Davis tube on the same ore: grind, mass %, SiO2 %, feed SiO2 %
  const DRUM = [['Minnesota 18-3', 67, 35.7, 6.35, 49.58, 66.1], ['Minnesota 16-1', 59, 35.1, 6.63, 50.64, 66.31]];
  return { FIT, BASE, lims, high, catchOf, pull, rodGrad, drums, locked, iron, bond, ORES, MINERALS, FIELDS, GRIND, TESTC, DRUM, DUTY, WIDTHS, FEM };
})();
if (typeof module !== 'undefined') module.exports = Magnet;
