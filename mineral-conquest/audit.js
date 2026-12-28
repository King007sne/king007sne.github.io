/* An independent check of the mass balance. It uses only the streams, not the solver: what enters each machine is added up again and compared with what leaves it.
   Audit.run(G, r) returns {rows, plant, two, n, bad}. */
const Audit = (() => {
  const N_ = typeof Plant === 'undefined', P = N_ ? require('./plant.js') : Plant, M = N_ ? require('./model.js') : Model, F_ = N_ ? require('./flow.js') : Flow, E = F_.E, NS = P.NS, sum = a => { let t = 0; for (const v of a) t += v; return t; }, TOL = 1e-3;
  const BREAK = { crush: 1, sag: 1, tumble: 1, stir: 1, scrub: 1 };
  const total = L => { const s = { t: 0, w: 0, cu: 0, m: new Float64Array(NS), c: L.length && L.every(v => v.c || !(v.t > 1e-9)) && L.some(v => v.c) ? [0, 1, 2, 3, 4, 5].map(() => 0) : null }; for (const v of L) { s.t += v.t; s.w += v.w; s.cu += v.cu; for (let i = 0; i < NS; i++) s.m[i] += v.m[i]; if (s.c && v.c) for (let j = 0; j < 6; j++) s.c[j] += sum(v.c[j]); } return s; };
  function run(G, r) {
    return M.withOre(G.ore, o => {
      const rows = [], bad = [], ft = r.F.t, fc = r.F.cu; let n = 0;
      const same = (id, what, a, b, base) => { n++; const d = Math.abs(a - b) / Math.max(base, 1e-9); if (!(d <= TOL)) bad.push([id, what, a, b, d]); return d; }, must = (id, what, ok, v) => { n++; if (!ok) bad.push([id, what, v, 0, 1]); };
      for (const q of G.n) {
        const e = E[q.e], u = r.U[q.id]; if (e.k === 'feed' || !u || !u.in.length) continue; const A = total(u.in.map(v => v[1])); if (!(A.t > 1e-6)) continue; const io = u.io, outs = [...u.out.map(v => v[1]), ...(io.held ? [io.held] : [])], B = total(outs), row = { id: q.id, k: e.k, A, B, add: io.add, rec: io.rec };
        row.t = same(q.id, 'solids', A.t, B.t, Math.max(A.t, ft * 0.01)); row.cu = same(q.id, 'metal', A.cu, B.cu, Math.max(A.cu, fc * 0.01)); row.w = same(q.id, 'water', A.w + io.add, B.w + io.rec, Math.max(A.w + io.add, ft * 0.01)); row.x = 0;
        if (BREAK[e.k]) { let a = 0, b = 0; for (let i = 0; i < NS; i++) { a += A.m[i]; b += B.m[i]; n++; const over = (b - a) / A.t; row.x = Math.max(row.x, over); if (over > TOL) bad.push([q.id, 'grains grew', b, a, over]); } }
        else for (let i = 0; i < NS; i++) row.x = Math.max(row.x, same(q.id, 'size ' + (i + 1), A.m[i], B.m[i], A.t));
        if (A.c && B.c && !BREAK[e.k]) row.junk = same(q.id, 'contaminant', A.c[2], B.c[2], A.t);
        for (const s of outs) { must(q.id, 'sizes add up', Math.abs(sum(s.m) - s.t) <= TOL * Math.max(s.t, ft * 1e-3), s.t); must(q.id, 'nothing negative', s.t >= 0 && s.w >= -1e-6 && s.cu >= -1e-9 && s.m.every(v => v >= -1e-9), s.t); must(q.id, 'metal fits in the solids', s.cu <= s.t * 1.0001 + 1e-9, s.cu); }
        rows.push(row);
      }
      const L = r.leaves.map(l => ({ id: l.id, nm: l.nm, end: l.end, s: l.s })), Z = total(L.map(l => l.s)), add = rows.reduce((a, q) => a + q.add, 0), rec = rows.reduce((a, q) => a + q.rec, 0), plant = { L, Z, add, rec, F: r.F, t: same(0, 'solids', ft, Z.t, ft), cu: same(0, 'metal', fc, Z.cu, fc), w: same(0, 'water', r.F.w + add, Z.w + rec, Math.max(add, r.F.w, 1)) };
      // Two-product formula: recovery from the three grades alone, compared with metal out over metal in
      const two = []; for (const q of G.n) if (E[q.e].k === 'fl') { const u = r.U[q.id]; if (!u.out.length || !(u.out[0][1].t > 1e-6) || !(u.out[1][1].t > 1e-6)) continue; const [a, b] = u.out.map(v => v[1]), A = total(u.in.map(v => v[1])), f = A.cu / A.t, c = a.cu / a.t, t = b.cu / b.t; if (Math.abs(c - t) < 1e-9) continue; const R = c * (f - t) / (f * (c - t)), D = a.cu / A.cu; two.push({ id: q.id, f, c, t, R, D }); same(q.id, 'two-product recovery', R, D, 1); }
      return { rows, plant, two, n, bad };
    });
  }
  /* Data reconciliation. meas = {F, C, T, f, c, t}, each [value, error % of the value] or null. Finds the balanced set nearest to the measurements, weighted by their errors:
     F = C + T and F f = C c + T t. Returns null when there are too few numbers. */
  const KEYS = ['F', 'C', 'T', 'f', 'c', 't'];
  function reconcile(meas) {
    const has = k => meas[k] && meas[k][0] > 0 && meas[k][1] > 0, got = KEYS.filter(has); if (!has('F') && !has('C') && !has('T') || got.length < 4 || !has('f') || !has('c')) return null;
    const v = k => meas[k][0]; let F = has('F') ? v('F') : has('C') && has('T') ? v('C') + v('T') : has('t') ? (has('C') ? v('C') * (v('c') - v('t')) / (v('f') - v('t')) : v('T') * (v('c') - v('t')) / (v('c') - v('f'))) : 0, y = has('t') ? (v('f') - v('t')) / (v('c') - v('t')) : has('C') ? v('C') / F : has('T') ? 1 - v('T') / F : 0; if (!(F > 0)) return null; y = Math.min(0.98, Math.max(1e-4, y || 0.05));
    let x = [Math.log(F), Math.log(y / (1 - y)), Math.log(v('f')), Math.log(v('c'))]; const at = x => { const F = Math.exp(x[0]), y = 1 / (1 + Math.exp(-x[1])), f = Math.exp(x[2]), c = Math.exp(x[3]), C = F * y; return { F, C, T: F - C, f, c, t: (f - y * c) / (1 - y) }; }, res = x => { const s = at(x); return got.map(k => (s[k] - v(k)) / (v(k) * meas[k][1] / 100)); }, ss = r => r.reduce((a, b) => a + b * b, 0);
    let r = res(x), lam = 1e-3; for (let it = 0; it < 200; it++) { const J = x.map((_, j) => { const z = x.slice(); z[j] += 1e-5; const q = res(z); return q.map((a, i) => (a - r[i]) / 1e-5); }), A = J.map((a, i) => [...J.map((b, j) => a.reduce((s, u, k) => s + u * b[k], 0) * (i === j ? 1 + lam : 1) + (i === j ? 1e-9 : 0)), -a.reduce((s, u, k) => s + u * r[k], 0)]);
      for (let i = 0; i < 4; i++) { let p = i; for (let k = i + 1; k < 4; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < 4; k++) if (k !== i) { const m = A[k][i] / A[i][i]; for (let j = i; j < 5; j++) A[k][j] -= m * A[i][j]; } } const d = A.map((a, i) => a[4] / a[i]); if (!d.every(Number.isFinite)) return null; const z = x.map((u, i) => u + d[i]), q = res(z); if (ss(q) <= ss(r)) { const g = ss(r) - ss(q); x = z; r = q; lam = Math.max(1e-9, lam / 5); if (g < 1e-12) break; } else if ((lam *= 6) > 1e12) break; }
    const s = at(x); if (!(s.t >= 0 && s.T > 0)) return null; return { s, got, pull: Object.fromEntries(got.map((k, i) => [k, r[i]])), R: s.C * s.c / (s.F * s.f), raw: has('t') ? v('c') * (v('f') - v('t')) / (v('f') * (v('c') - v('t'))) : null, direct: has('F') && has('C') ? v('C') * v('c') / (v('F') * v('f')) : null };
  }
  return { run, reconcile, TOL, KEYS };
})();
if (typeof module !== 'undefined') module.exports = Audit;
