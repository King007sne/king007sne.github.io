/* Writes the flotation banks of a solved circuit as plain data, so that python/flotation.py can work them out again. */
const PyBank = (() => {
  const N_ = typeof Plant === 'undefined', P = N_ ? require('./plant.js') : Plant, M = N_ ? require('./model.js') : Model, F_ = N_ ? require('./flow.js') : Flow, E = F_.E, sum = a => a.reduce((s, v) => s + v, 0);
  function of(G, r) {
    return M.withOre(G.ore, o => { P.feedStream(G, o); return G.n.filter(q => E[q.e].k === 'fl' && r.U[q.id]?.wk?.c && r.U[q.id].wk.s.t > 1e-6).map(q => {
      const k = r.U[q.id].wk, b = k.b, f = b.f, p = b.p, F = b.Q.F, W = F || b.Q.W, z = P.floatBank(b, k.c, k.w, M.RHO.slice(0, 4), o), n = f.tau ? p.nc : f.mix || p.nc, vol = f.tau ? 0 : p.v * p.nc / n;
      return { name: q.nm || E[q.e].n, id: q.id, ore: G.ore, X: [...P.X], rho: M.RHO.slice(0, 4), G: o.G, G1: P.mid(o), cells: n, volume: vol, tau: f.tau || 0, area: f.tau ? 0 : p.v * p.nc / n / (f.H || 6 * (Math.min(300, p.v || 100) / 300) ** 0.31) * (f.mix ? n : 1),
        jg: b.h.jg, froth: b.h.hf, frother: b.x.frother, collector: b.x.collector / o.cs, bubble: f.d, cell: f.k, coarse: f.z1, ent: f.ent || 0, bed: !!f.bed, rb: W.rb, ec: W.ec, en: b.Q.en, kc: b.Q.kc, P: [...b.Q.P], z: [...b.Q.z], gl: b.gl, load: F ? { a: F.aL, b: F.bL, cx: F.cx } : null,
        feed: k.c.map(v => [...v]), water: k.w, simulator: { tails: z.L.map(v => [...v]), minutes: z.tau, recovery: z.prof.at(-1) } };
    }); });
  }
  // Every machine with its streams, for python/balance.py
  function streams(G, r) {
    const s = v => ({ solids: v.t, water: v.w, metal: v.cu });
    return { machines: G.n.filter(q => r.U[q.id]?.in.length).map(q => { const u = r.U[q.id]; return { name: q.nm || E[q.e].n, in: u.in.map(v => s(v[1])), out: [...u.out.map(v => s(v[1])), ...(u.io.held ? [s(u.io.held)] : [])], added: u.io.add, returned: u.io.rec }; }), feed: s(r.F), products: r.leaves.map(l => s(l.s)) };
  }
  // Crushers, screens, mills, cyclones, thickeners, filters and coal washers with their settings, for python/machines.py
  const KIND = /^(crush|screen|desl|sag|tumble|stir|class|thick|filter|coal|small|leach|mag|scrub|dryer)$/, flat = s => ({ t: s.t, w: s.w, cu: s.cu, m: [...s.m] });
  function machines(G, r) {
    return M.withOre(G.ore, o => { P.oreFor(o, G.feed); const f = G.feed, coal = !!o.coal, K = P._h.C(); return { X: [...P.X], S: [...P.S], list: G.n.filter(q => { const u = r.U[q.id]; return KIND.test(E[q.e].k) && u?.wk?.s?.t > 1e-6 && u.out.length && !(/^(screen|desl|class|coal|small)$/.test(E[q.e].k) && u.out.length < 2); }).map(q => {
      const e = E[q.e], k = e.k, u = r.U[q.id], w = u.wk, z = w.z || {}, s = w.s, p = { ...q.p }, sz = k === 'crush' && e.sz[Math.min(p.size, e.sz.length - 1)], fit = q.fit === 0 ? null : G.fit, ep = k === 'coal' ? e.ep : k === 'small' ? x => x < e.lo ? 0.6 : e.ep : null;
      const c = k === 'crush' ? { ...e.m, by: e.m.by || 0, ref: e.ref, rate: sz[2], kw: sz[3], rock: !!e.rock && u.out.length > 1 } : k === 'tumble' || k === 'stir' ? { ...e.f, rho: e.f.rho || 7.8 } : k === 'thick' ? { u: e.u, fx: e.fx, usual: M.ECON.tsol } : k === 'filter' ? { mo: e.mo, kwh: e.kwh, bowl: !!e.bowl } : k === 'leach' ? (typeof Leach === 'undefined' ? require('./leach.js') : Leach).BASE : k === 'mag' ? { hi: !!e.hi, k: z.k || 0, P5: f.P5 || 60, G: o.G } : k === 'dryer' ? { eff: e.eff, max: e.max, gas: e.gas } : ep ? { ep: P.X.map(ep), kwh: e.kwh } : { eff: e.eff };
      return { name: q.nm || e.n, id: q.id, e: q.e, k, p, c, K, ore: { Mia: f.Mia, Mib: f.Mib ?? 18.8, clay: f.clay, coal, rho: coal ? 1.55 : 1 / (0.95 / o.rho[2] + 0.05 / o.rho[1]) }, in: flat(s), out: u.out.map(v => flat(v[1])), kw: u.kw, closed: !!w.closed, dry: w.dry ?? true, damp: w.damp ?? 1, J: z.J, z: k === 'scrub' ? { time: z.time, free: z.free } : k === 'dryer' ? { Q: z.Q } : k === 'leach' && z.r ? { S: z.r.S, last: z.r.last, loaded: z.r.loaded, cn: z.r.cnEnd } : null, n: z.n, P: z.P, d50: z.d50, Rf: z.Rf, fit: fit && (q.e === 'cyclone' && fit.KD || q.e === 'ball' && !w.comp0 && fit.kb) ? fit : null };
    }) }; });
  }
  // Pumped slurry lines of the P&ID, for python/pipes.py
  const pipes = D => [...D.lines, ...D.svc].filter(l => l[4]?.q).map(l => ({ tag: l[0], dn: l[4].dn, speed: l[4].v, limit: l[4].l, flow: l[4].q[0], d50: l[4].q[1], cv: l[4].q[2], s: l[4].q[3] }));
  return { of, streams, machines, pipes };
})();
if (typeof module !== 'undefined') module.exports = PyBank;
