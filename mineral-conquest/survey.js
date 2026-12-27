/* Survey tools for a closed ball mill and cyclone circuit: mass balance, model fit and prediction.
   Streams: nf new feed, cf cyclone feed, bd ball mill discharge, of cyclone overflow, uf cyclone underflow. */
const Survey = (() => {
  const P = typeof Plant !== 'undefined' ? Plant : require('./plant.js'), ST = ['nf', 'cf', 'bd', 'of', 'uf'], NM = { nf: 'New feed', cf: 'Cyclone feed', bd: 'Mill discharge', of: 'Cyclone overflow', uf: 'Cyclone underflow' };
  const sz = [16, 13.5, 9.5, 6.73, 4.76, 3.35, 2.36, 1.7, 1.18, 0.85, 0.6, 0.425, 0.3, 0.212, 0.15, 0.106, 0.075, 0.053, 0.038, 0.025], par = s => s.trim().split(/\s+/).map(Number);
  // Copper Mountain Mine, 18 May 2017. S. Liu, MASc thesis, University of British Columbia, 2018: tables 3-4, 3-5, 4-1, 4-10 and appendices A and B.
  const cyc = u => ({ n: 8, Dc: 838, Di: 278, Do: 356, Du: u, Lc: 673, cone: 20 }), ore = { bwi: 24.29, mib: 30.4, rho: 2.7, t10: 34, axb: 32.79 }, q = { nf: 1, cf: 2, bd: 3, of: 1, uf: 1 };
  const DATA = {
    cm1: { name: 'Copper Mountain, ball mill circuit 1', F: 891.85, cfs: 7234, P: 48.86, kW: 12569.28, mill: { D: 7.086, L: 11.8, cs: 77.6, J: 31.9, ball: 69.85 }, cyc: cyc(179), ore, q, sol: { nf: 51, cf: 71.7, bd: 79.8, of: 43.2, uf: 81.1 }, sizes: sz, psd: {
      nf: par('99.90 99.53 94.70 83.03 75.05 65.57 59.27 52.42 44.38 37.92 31.95 27.05 22.97 19.68 16.80 14.58 12.58 10.94 10.94 10.94'), cf: par('99.98 99.11 94.52 86.09 81.80 77.43 73.33 69.52 65.10 60.31 52.46 42.64 32.01 24.34 19.22 15.93 13.50 11.74 10.17 8.54'),
      bd: par('99.94 99.19 93.60 85.10 80.85 76.90 73.55 69.91 64.56 58.90 50.91 39.88 28.96 21.58 16.73 13.84 11.75 10.17 10.17 10.17'), of: par('100 100 100 100 100 100 100 100 99.99 99.93 99.53 97.39 91.09 80.11 68.10 58.67 50.62 44.13 42.30 39.72'),
      uf: par('99.91 99.38 94.69 86.50 81.90 77.05 71.77 66.34 59.37 52.39 42.86 31.29 20.33 13.64 9.92 7.90 6.62 5.73 5.56 5.41') }, jk: { cfs: 7196.6, P: 46.7, of: 43.171, p80: 215, kW: 12561.89 } },
    cm2: { name: 'Copper Mountain, ball mill circuit 2', F: 891.85, cfs: 6834.4, P: 39.94, kW: 12401.71, mill: { D: 7.135, L: 11.84, cs: 77.62, J: 30.56, ball: 69.85 }, cyc: cyc(187), ore, q, sol: { nf: 53.264, cf: 70.729, bd: 80.323, of: 44.4, uf: 81.4 }, sizes: sz, psd: {
      nf: par('99.93 99.55 94.37 81.67 73.50 64.12 52.88 44.43 36.37 31.14 26.66 22.73 19.55 16.92 14.54 12.69 11.08 9.73 9.73 9.73'), cf: par('99.93 99.51 96.18 89.64 85.86 81.59 76.85 72.29 67.01 61.83 53.72 44.07 33.47 25.76 20.92 17.79 15.56 13.73 12.11 10.44'),
      bd: par('99.88 99.10 92.48 81.48 76.32 71.48 66.56 62.30 56.96 51.43 44.00 34.99 25.57 19.19 15.13 12.71 10.90 9.54 9.54 9.54'), of: par('100 100 100 100 100 100 99.99 99.98 99.95 99.90 99.64 98.23 92.93 83.07 71.69 62.42 54.71 48.79 47.45 45.83'),
      uf: par('99.92 99.13 94.05 85.30 80.22 74.97 70.22 65.60 59.45 53.09 44.28 32.91 21.44 14.46 10.64 8.61 7.23 6.23 6.05 5.83') }, jk: { cfs: 6996.85, P: 40.3, of: 44.284, p80: 209, kW: 12401.09 } }
  };
  const ret = c => c.map((v, i) => (i ? c[i - 1] : 100) - v).concat(c[c.length - 1]), cum = r => { let t = 100; return r.slice(0, -1).map(v => t -= v); };
  const ps = (sizes, c, f = 80) => { let a = null; for (let i = 0; i < sizes.length; i++) { if (c[i] <= f) { if (!a) return sizes[i]; const [x, y] = a; return Math.exp(Math.log(sizes[i]) + Math.log(x / sizes[i]) * (f - c[i]) / Math.max(1e-9, y - c[i])); } a = [sizes[i], c[i]]; } return sizes[sizes.length - 1]; };
  function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-14) continue; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; if (f) for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } } const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = Math.abs(M[i][i]) < 1e-14 ? 0 : s / M[i][i]; } return x; }

  /* Mass balance. For a trial recirculating load L the smallest weighted adjustments that close every size class are a linear problem
     (Lagrange multipliers). L itself is then searched. Error of a retained % r: 0.1 + r/10, at most 1 (Whiten), times the quality factor. */
  const SDL = 0.08, SDS = 1.5;
  function balance(v) {
    const n = v.sizes.length + 1, X = ST.map(s => ret(v.psd[s])), Vr = ST.map((s, k) => X[k].map(r => ((0.1 + Math.min(9, Math.max(0, r)) / 10) * v.q[s]) ** 2));
    const W = ST.map(s => (100 - v.sol[s]) / v.sol[s]), VW = ST.map(s => (SDS * v.q[s] * 100 / v.sol[s] ** 2) ** 2);
    const at = L => {
      const a = [[0, -(1 + L), 0, 1, L], [1, -(1 + L), L, 0, 0]], C = [], R = [];                    // rows: constraints on the 5n retained values
      for (let i = 0; i < n; i++) { const act = X.some(x => x[i] !== 0); for (const w of a) { C.push([i, w]); R.push(-w.reduce((s, c, k) => s + c * X[k][i], 0)); } }
      for (const k of [0, 3, 4]) { C.push([-1, k]); R.push(100 - X[k].reduce((s, x) => s + x, 0)); }    // each stream adds to 100%
      const m = C.length, G = Array.from({ length: m }, () => Array(m).fill(0)); for (let p = 0; p < m; p++) for (let r = p; r < m; r++) { const [i, w] = C[p], [j, z] = C[r]; let s = 0; if (i >= 0 && j >= 0) { if (i === j) for (let k = 0; k < 5; k++) s += w[k] * z[k] * Vr[k][i]; } else if (i >= 0) s = w[z] * Vr[z][i]; else if (w === z) s = Vr[w].reduce((q, x) => q + x, 0); G[p][r] = G[r][p] = s; }
      const l = solve(G, R), Y = X.map(x => x.slice()); let J = 0; for (let p = 0; p < m; p++) { const [i, w] = C[p]; if (i >= 0) for (let k = 0; k < 5; k++) Y[k][i] += Vr[k][i] * w[k] * l[p]; else for (let j = 0; j < n; j++) Y[w][j] += Vr[w][j] * l[p]; }
      for (let k = 0; k < 5; k++) for (let i = 0; i < n; i++) J += (Y[k][i] - X[k][i]) ** 2 / Vr[k][i]; const Jp = J;
      const c = [0, -(1 + L), 0, 1, L], g = -c.reduce((s, x, k) => s + x * W[k], 0) / c.reduce((s, x, k) => s + x * x * VW[k], 0), w = W.map((x, k) => x + VW[k] * c[k] * g); J += w.reduce((s, x, k) => s + (x - W[k]) ** 2 / VW[k], 0); let Jf = 0; if (v.cfs) Jf = ((v.F * (1 + L) - v.cfs) / (SDL * v.cfs)) ** 2;
      return { L, J: J + Jf, Jp, Jf, Y, w };
    };
    const min = f => { let b = null; for (let L = 0.3; L < 14; L *= 1.04) { const z = f(L); if (!b || z < b[1]) b = [L, z]; } let lo = b[0] / 1.05, hi = b[0] * 1.05; for (let i = 0; i < 40; i++) { const x = lo + (hi - lo) * 0.382, y = lo + (hi - lo) * 0.618; f(x) < f(y) ? hi = y : lo = x; } return (lo + hi) / 2; };
    const z = at(min(L => at(L).J)), Ls = min(L => at(L).Jp), psd = {}, sol = {}; let neg = 0; ST.forEach((s, k) => { const y = z.Y[k].map(q => { if (q < 0) neg = Math.max(neg, -q); return Math.max(0, q); }), t = y.reduce((a, b) => a + b, 0); psd[s] = cum(y.map(q => q * 100 / t)); sol[s] = 100 / (1 + z.w[k]); });
    const adj = ST.map((s, k) => [s, Math.sqrt(psd[s].reduce((a, b, i) => a + (b - v.psd[s][i]) ** 2, 0) / psd[s].length), sol[s] - v.sol[s]]);
    // range of L that raises the total misfit by one unit after scaling to the scatter actually found
    const dof = Math.max(1, 2 * n), sc = Math.max(1, z.J / dof), rng = [1, -1].map(d => { let L = z.L; for (let i = 0; i < 400 && at(L).J < z.J + sc && L > 0.2 && L < 20; i++) L *= 1 + d * 0.005; return L; });
    return { L: z.L, Ls, Lf: v.cfs ? v.cfs / v.F - 1 : null, lo: rng[1], hi: rng[0], psd, sol, adj, neg, wsump: v.F * ((1 + z.L) * z.w[1] - z.w[0] - z.L * z.w[2]), wmill: v.F * z.L * (z.w[2] - z.w[4]), J: z.J };
  }

  // Between survey sieves and the 36 classes of the plant model
  function toModel(sizes, c, t, w) { const f = x => { const n = sizes.length; if (x >= sizes[0]) { const u = sizes[0] * 1.42; return x >= u ? 100 : c[0] + (100 - c[0]) * Math.log(x / sizes[0]) / Math.log(1.42); } if (x <= sizes[n - 1]) return c[n - 1] * (x / sizes[n - 1]) ** 0.35; let i = 1; while (sizes[i] > x) i++; return c[i] + (c[i - 1] - c[i]) * Math.log(x / sizes[i]) / Math.log(sizes[i - 1] / sizes[i]); }; const m = new Float64Array(P.NS); for (let i = 0; i < P.NS; i++) m[i] = Math.max(0, (f(P.S[i]) - (i === P.NS - 1 ? 0 : f(P.S[i + 1]))) / 100 * t); const s = m.reduce((a, b) => a + b, 0); for (let i = 0; i < P.NS; i++) m[i] *= t / s; return { m, t, w, cu: 0 }; }
  const toSieve = (sizes, s) => sizes.map(x => P.passing(s, x) * 100), wt = (t, s) => t * (100 - s) / s;
  const geo = v => { const c = v.cyc; return { Dc: c.Dc, Di: c.Di, Do: c.Do / c.Dc * 100, Du: c.Du / c.Dc * 100, h: c.Lc + (c.Dc - c.Du) / 2 / Math.tan(c.cone * Math.PI / 360), Lc: c.Lc, cone: c.cone }; }, mp = v => ({ n: 1, D: v.mill.D, LD: v.mill.L / v.mill.D, cs: v.mill.cs, Jb: v.mill.J, ball: v.mill.ball }), H = v => ({ Mib: v.ore.mib || v.ore.bwi * 1.25, rho: v.ore.rho }), EFF = 0.95;
  const K0 = { kb: 1, km: 1, ka: 0, kw: 1 };
  function nm(f, x0, st) { const n = x0.length; let S = [x0, ...x0.map((_, i) => x0.map((v, j) => v + (i === j ? st[i] : 0)))].map(x => [f(x), x]); for (let it = 0; it < 90 * n; it++) { S.sort((a, b) => a[0] - b[0]); if (S[n][0] - S[0][0] < 1e-9 * (1 + S[0][0])) break; const c = x0.map((_, j) => S.slice(0, n).reduce((a, s) => a + s[1][j], 0) / n), at = k => { const x = c.map((v, j) => v + k * (S[n][1][j] - v)); return [f(x), x]; }; let r = at(-1); if (r[0] < S[0][0]) { const e = at(-2); S[n] = e[0] < r[0] ? e : r; } else if (r[0] < S[n - 1][0]) S[n] = r; else { const k = at(r[0] < S[n][0] ? -0.5 : 0.5); if (k[0] < S[n][0]) S[n] = k; else S = S.map((s, i) => i ? (x => [f(x), x])(s[1].map((v, j) => (v + S[0][1][j]) / 2)) : s); } } S.sort((a, b) => a[0] - b[0]); return S[0]; }
  const err = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

  // Model fit, one machine at a time, on the balanced data
  function fit(v, b) {
    const Z = v.sizes, k = { ...K0, ...(v.ore.t10 ? { t10: v.ore.t10 } : {}) }, L = b.L, F = v.F, cf = toModel(Z, b.psd.cf, F * (1 + L), wt(F * (1 + L), b.sol.cf)), uf = toModel(Z, b.psd.uf, F * L, wt(F * L, b.sol.bd)), g = geo(v), h = H(v), E = P.E.ball, use = Z.map((x, i) => i).filter(i => Z[i] >= 0.037), sel = a => use.map(i => a[i]), bnd = (x, a, c) => x < a ? (a - x) ** 2 * 1e4 : x > c ? (x - c) ** 2 * 1e4 : 0;
    const wu = F * L * (100 - b.sol.uf) / b.sol.uf / cf.w, cz = x => ({ KD: 2.5e-5 * Math.exp(x[0]), al: 2 * Math.exp(x[1]), KW: 10 * Math.exp(x[2]), KQ: k.KQ });
    k.KQ = 500; k.KD = 2.5e-5; k.KW = 10; k.al = 2; k.KQ *= v.P ? Math.sqrt(P.cyclone(cf, g, h.rho, v.cyc.n, k).P / v.P) : 1;
    const fc = nm(x => { const z = cz(x), c = P.cyclone(cf, g, h.rho, v.cyc.n, z); return err(sel(toSieve(Z, c.o)), sel(b.psd.of)) + err(sel(toSieve(Z, c.u)), sel(b.psd.uf)) + ((c.u.t / cf.t - L / (1 + L)) * 400) ** 2 + ((c.Rf - wu) * 200) ** 2 + x.reduce((s, q) => s + bnd(q, -3, 3), 0); }, [0, 0, 0], [0.3, 0.2, 0.3]); Object.assign(k, cz(fc[1]));
    const p = mp(v), kW = v.kW ? v.kW * EFF : P.pTum(p, E); if (v.kW) k.kw = kW / P.pTum(p, E); const mz = x => ({ kb: Math.exp(x[0]), km: Math.exp(x[1]), ka: x[2], ...(k.t10 ? { t10: k.t10 } : {}) }), tgt = sel(b.psd.bd);
    const fm = nm(x => err(sel(toSieve(Z, P.grind(uf, E, p, h, null, { ...mz(x), kW }).s)), tgt) + x[2] ** 2 * 4 + bnd(x[0], -3, 3) + bnd(x[1], -2.5, 2.5), [0, 0, 0], [0.3, 0.3, 0.2]); Object.assign(k, mz(fm[1]));
    return { k, rc: Math.sqrt(fc[0] / 2 / use.length), rm: Math.sqrt(fm[0] / use.length) };
  }

  // Closed circuit from the new feed, machine sizes and water only. Water additions are taken from the survey balance.
  function predict(v, k, b, raw = true) {
    const Z = v.sizes, F = v.F, h = H(v), E = P.E.ball, p = mp(v), g = geo(v), nf = toModel(Z, raw ? v.psd.nf : b.psd.nf, F, wt(F, b.sol.nf)), Ws = b.wsump, Wm = b.wmill; let u = { m: new Float64Array(P.NS), t: 0, w: 0 }, c, z, cf, ok = false;
    for (let i = 0; i < 1500; i++) { const f = { m: u.m, t: u.t, w: Math.max(0, u.w + Wm), cu: 0 }; z = u.t > 0 ? P.grind(f, E, p, h, null, k) : { kw: P.pTum(p, E) * k.kw, s: f }; const m = nf.m.map((q, j) => q + z.s.m[j]); cf = { m, t: m.reduce((a, q) => a + q, 0), w: Math.max(1, nf.w + z.s.w + Ws), cu: 0 }; c = P.cyclone(cf, g, h.rho, v.cyc.n, k); const e = Math.abs(c.o.t - F) / F; u = { m: u.m.map((q, j) => q + 0.6 * (c.u.m[j] - q)), t: 0, w: u.w + 0.6 * (c.u.w - u.w) }; u.t = u.m.reduce((a, q) => a + q, 0); if (i > 20 && e < 1e-6) { ok = true; break; } if (u.t > F * 40) break; }
    const S = { nf, cf, bd: z.s, of: c.o, uf: c.u }, psd = {}, sol = {}; for (const s of ST) { psd[s] = toSieve(Z, S[s]); sol[s] = S[s].t / (S[s].t + S[s].w) * 100; } return { ok, L: c.u.t / F, cfs: cf.t, P: c.P, d50: c.d50, kW: z.kw / EFF, psd, sol, p80: ps(Z, psd.of) * 1000 };
  }
  // The surveyed circuit as a plant: its tonnage, ore, ball mill, cyclones and pulp, with the rest of the starting plant scaled to the tonnage
  function asPlant(v, b, k, ore) {
    let d = P.design(ore); const lim = (x, r) => Math.min(r[3], Math.max(r[2], x)), rnd = (x, r) => +(Math.round(lim(x, r) / r[4]) * r[4]).toFixed(3), f0 = d.feed.t, FV = P.FV, sc = Math.min(6000, Math.max(20, v.F)) / f0; d.feed.t = lim(v.F, FV.t); d.feed.Mib = lim(H(v).Mib, FV.Mib); if (v.ore.axb) d.feed.Mia = lim(379 * v.ore.axb ** -0.8, FV.Mia);
    for (const q of ['R', 'S', 'C', 'RC']) if (d.s[q].p.v) { const e = P.E[d.s[q].e].p; d.s[q].p.v = lim(+(d.s[q].p.v * sc).toPrecision(2), e.v); } for (const q of ['ct', 'tt']) d.s[q].p.D = rnd(d.s[q].p.D * Math.sqrt(sc), P.E[d.s[q].e].p.D);
    if (d.s.m1.e === 'none') d.s.m1 = P.def('none'); d.s.m2 = P.def('ball'); d.s.cl = P.def('cyclone'); d = P.autosize(d); const m = P.E.ball.p, c = P.E.cyclone.p, x = v.mill, y = v.cyc;
    d.s.m2.p = { ...d.s.m2.p, D: lim(x.D, m.D), LD: lim(+(x.L / x.D).toFixed(3), m.LD), n: 1, Jb: lim(x.J, m.Jb), cs: lim(x.cs, m.cs), ball: lim(x.ball, m.ball) }; d.s.cl.p = { ...d.s.cl.p, Dc: lim(y.Dc, c.Dc), Do: lim(+(y.Do / y.Dc * 100).toFixed(1), c.Do), Du: lim(+(y.Du / y.Dc * 100).toFixed(1), c.Du), n: lim(Math.round(y.n), c.n), fs: lim(Math.round(b.sol.cf), c.fs) };
    const q = d.s.cl.p, r = predict(v, k, b); d.fit = { ...k, t10: k.t10 || 20, name: v.name, Dc: q.Dc, Do: q.Do, Du: q.Du, D: d.s.m2.p.D, ms: Math.min(0.85, b.sol.bd / 100), sol: b.sol.cf, P: r.P };
    // The survey states the water added; the plant model asks for cyclone feed solids instead, so pick the value that gives the surveyed overflow solids
    let best = null; for (let fs = Math.max(c.fs[2], q.fs - 3); fs <= Math.min(c.fs[3], q.fs + 3); fs++) { q.fs = fs; const x = P.run(d), o = x.stop ? null : x.U.cl.facts.find(f => f[0] === 'Fines solids'); if (!o) continue; const e = Math.abs(parseFloat(o[1]) - b.sol.of); if (!best || e < best[0]) best = [e, fs]; } q.fs = best ? best[1] : lim(Math.round(b.sol.cf), c.fs); return d;
  }
  return { asPlant, DATA, ST, NM, K0, balance, fit, predict, ps, ret, cum, geo, toModel, toSieve, H, mp };
})();
if (typeof module !== 'undefined') module.exports = Survey;
