/* Gold leaching with cyanide and adsorption on carbon (CIP and CIL), steady running, tanks in a row.
   Units: t/h, m3, h. Gold in g/t of ore or carbon and in g/m3 (mg/L) of solution.
   Leaching: r = kp (CN/130)(O2/8)^0.25 (S - Sinf)^2, g/t per hour. Second order in gold: Nicol, Fleming and Cromberge 1984. First order in cyanide:
   de Andrade Lima 2007, whose plant fit is 0.0055 CN (S - 0.14)^2.15. At 130 mg/L that is 0.72, the middle of the South African range of 0.4 to 1.0.
   Cyanide: loses 3.43 + 0.0147 CN mg/L each hour (same plant, 2007). The user can scale it.
   Adsorption: r = k (K C - Y), g/t of carbon per hour (Nicol, Fleming and Cromberge 1984). */
const Leach = (() => {
  const CNREF = 130, O2REF = 8, CN0 = 3.43, CN1 = 0.0147, WEAR = 0.083e-3;   // WEAR: carbon lost, share per hour (Whyte, in Schubert and others 1993)
  const BASE = { t: 300, solids: 45, sg: 2.7, head: 3, dead: 0.25, cn: 250, o2: 8, kp: 0.7, eat: 1, nL: 4, vL: 1200, nA: 7, vA: 400, cil: 0, conc: 15, ct: 12, Ye: 50, k: 0.012, K: 9000, c0: 0 };
  // One stirred tank: S0 in, time h, rate f. Solves S0 - S = f h (S - dead)^2
  const tank = (S0, dead, a) => { const x = S0 - dead; return x <= 0 || a <= 0 ? S0 : dead + (Math.sqrt(1 + 4 * a * x) - 1) / (2 * a); };
  function run(q) {
    const p = { ...BASE, ...q }, water = p.t * (100 - p.solids) / p.solids, pulp = water + p.t / p.sg, stages = [];
    const nL = p.cil ? 0 : Math.round(p.nL), nA = Math.round(p.nA);
    let S = p.head, cn = p.cn;
    for (let i = 0; i < nL + nA; i++) {
      const ads = i >= nL, V = ads ? p.vA : p.vL, h = V / pulp;
      cn = Math.max(0, (cn - CN0 * p.eat * h) / (1 + CN1 * p.eat * h));
      const rate = p.kp * cn / CNREF * (p.o2 / O2REF) ** 0.25, S1 = tank(S, p.dead, rate * h);
      stages.push({ i, ads, V, h, cn, rate, S0: S, S: S1, G: p.t * (S - S1), M: ads ? V * p.conc / 1000 : 0 }); S = S1;
    }
    // Leach tanks: no carbon, so the solution only gains gold
    let C = p.c0; for (const s of stages) if (!s.ads) { C += s.G / water; s.C = C; s.Y = 0; }
    const top = C, A = stages.filter(s => s.ads), F = p.ct / 24;
    // Two balances for each tank, solution and carbon, solved together by elimination
    const m = 2 * nA, X = Array.from({ length: m }, () => new Float64Array(m + 1));
    A.forEach((s, i) => { const a = p.k * s.M, c = X[2 * i], y = X[2 * i + 1]; c[2 * i] = water + a * p.K; c[2 * i + 1] = -a; c[m] = s.G; if (i) c[2 * i - 2] = -water; else c[m] += water * top; y[2 * i + 1] = F + a; y[2 * i] = -a * p.K; if (i < nA - 1) y[2 * i + 3] = -F; else y[m] = F * p.Ye; });
    for (let i = 0; i < m; i++) for (let j = i + 1; j < Math.min(m, i + 3); j++) { const f = X[j][i] / X[i][i]; if (f) for (let k = i; k <= m; k++) X[j][k] -= f * X[i][k]; }
    const z = []; for (let i = m - 1; i >= 0; i--) { let v = X[i][m]; for (let k = i + 1; k < m; k++) v -= X[i][k] * z[k]; z[i] = v / X[i][i]; }
    A.forEach((s, i) => { s.C = z[2 * i]; s.Y = z[2 * i + 1]; s.up = p.k * s.M * (p.K * s.C - s.Y); }); const last = z[m - 2];
    const inn = p.t * p.head + water * p.c0, tails = p.t * S, barren = water * last, carbon = F * (A[0].Y - p.Ye), worn = A.reduce((a, s) => a + WEAR * s.M * s.Y, 0);
    const n = stages.length, end = stages[n - 1];
    return { p, water, pulp, stages, A, top, last, loaded: A[0].Y, S, inn, tails, barren, carbon, worn, balance: (inn - tails - barren - carbon) / inn, leach: 1 - S / p.head, catch: carbon / Math.max(1e-9, inn - tails), rec: carbon / inn,
      time: stages.reduce((a, s) => a + s.h, 0), lock: A.reduce((a, s) => a + s.M * s.Y, 0) / 1000, carbonStock: A.reduce((a, s) => a + s.M, 0), cnUse: water * (p.cn - end.cn) / p.t / 1000 * 1.884, cnEnd: end.cn, need: (S0 => (S0 - p.dead) > 0 ? 1 : 0)(p.head) };   // 1.884 turns CN into NaCN
  }
  // The same ore in a bottle that is stirred for h hours, with cyanide falling as it is used
  const bottle = (q, hours, n = 60) => { const p = { ...BASE, ...q }, o = [[0, p.head]]; let S = p.head, cn = p.cn; const m = 20, dt = hours / n / m; for (let i = 1; i <= n; i++) { for (let j = 0; j < m; j++) { const a = p.kp * cn / CNREF * (p.o2 / O2REF) ** 0.25 * dt; S = p.dead + (S - p.dead) / (1 + a * Math.max(0, S - p.dead)); cn = Math.max(0, cn - (CN0 + CN1 * cn) * p.eat * dt); } o.push([i * hours / n, S]); } return o; };
  /* A plant profile without its tank volumes: feed solution c0, water and carbon in t/h, ore t/h with measured solids in each tank */
  function profile(d, kM, K, Ye) { const n = d.C.length, F = d.F, mm = d.m ? d.m.reduce((a, b) => a + b, 0) / n : 1; let Y, x; const back = c => { x = c; Y = Ye; const o = []; for (let i = n - 1; i >= 0; i--) { const a = kM * (d.m ? d.m[i] / mm : 1); Y = (a * K * x + F * Y) / (a + F); o[i] = [x, Y]; x += (a * (K * x - Y) - d.t * (d.S[i] - d.S[i + 1])) / d.w; } return [x, o]; }; const a = back(0)[0], b = back(1)[0]; return back((d.c0 - a) / (b - a))[1]; }
  // Measured plants. S has the feed first. F is the carbon flow that closes the gold balance, except where the paper gives it. fit: [k M in t/h, K, eluted carbon]
  const PLANTS = [
    { id: 'wa1', n: 'Western Areas pilot, test 1', src: 'nfc', t: 0, w: 0.4, c0: 2.02, S: [0, 0, 0, 0, 0, 0], C: [0.76, 0.24, 0.039, 0.015, 0.002], Y: [3092, 1600, 168, 40, 18], Ye: 0, given: [0.00027, 10850] },
    { id: 'wa2', n: 'Western Areas pilot, test 2', src: 'nfc', t: 0, w: 0.8, c0: 2.26, S: [0, 0, 0, 0, 0, 0], C: [1.12, 0.39, 0.15, 0.08, 0.03], Y: [6503, 3693, 1972, 550, 189], Ye: 0, given: [0.00027, 10850] },
    { id: 'sa', n: 'South African CIP plant', src: 'cd', t: 0, w: 320, c0: 5.3, S: [0, 0, 0, 0, 0, 0, 0], C: [1.12, 0.35, 0.06, 0.02, 0.01, 0.009], Y: [3500, 1300, 500, 400, 300, 200], Ye: 150 },
    { id: 'mas', n: 'Mastra, Türkiye', src: 'say', t: 59, w: 88.5, c0: 6.45, S: [2.63, 0.86, 0.79, 0.72, 0.67, 0.62, 0.58, 0.58, 0.53], C: [0.81, 0.74, 0.47, 0.27, 0.20, 0.14, 0.09, 0.10], Y: [4386, 3101, 2407, 1930, 1555, 1307, 1209, 993], m: [15.5, 3.1, 5.8, 6.1, 5.1, 5.4, 5.1, 13.4] },
    { id: 'ova', n: 'Ovacık, Türkiye', src: 'say', t: 97, w: 128.6, c0: 3.64, S: [1.21, 0.75, 0.55, 0.47, 0.39, 0.35, 0.34, 0.31, 0.31], C: [1.39, 0.71, 0.53, 0.30, 0.17, 0.09, 0.06, 0.03], Y: [5645, 3263, 2385, 1551, 1105, 820, 663, 544], m: [18.3, 6.3, 6.4, 6.2, 6.4, 6.6, 7.6, 9.5] },
    { id: 'kay', n: 'Kaymaz, Türkiye', src: 'say', t: 49, w: 67.7, c0: 3.91, S: [1.58, 0.99, 0.87, 0.78, 0.75, 0.74, 0.73, 0.73, 0.71], C: [0.85, 0.43, 0.17, 0.09, 0.04, 0.02, 0.03, 0.02], Y: [3387, 1171, 754, 483, 301, 360, 286, 434], m: [13.6, 4.3, 6.1, 6.2, 4.4, 6.1, 1.5, 7.9] }
  ];
  return { BASE, run, bottle, tank, profile, PLANTS, CN0, CN1, WEAR };
})();
if (typeof module !== 'undefined') module.exports = Leach;
