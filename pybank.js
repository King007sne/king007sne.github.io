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
  return { of, streams };
})();
if (typeof module !== 'undefined') module.exports = PyBank;
