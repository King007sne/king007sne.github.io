// Lets Python run the simulator. One JSON request per line in, one JSON answer per line out.
// {"ore": "lead", "p": {numbers of the mineral}, "x": [[head, zinc or null], ...]} gives [[recovery %, grade], ...]
// {"plant": "lead", "site": "Ying", "t": 0.9, "head": 3} gives every flotation bank and every stream of that plant
const path = require('path'), root = path.join(__dirname, '..');
const M = global.Model = require(path.join(root, 'model.js')), P = global.Plant = require(path.join(root, 'plant.js')), F = global.Flow = require(path.join(root, 'flow.js')), B = require(path.join(root, 'pybank.js'));
const base = {};
const plant = q => {
  const D = P.design(q.plant); if (q.site) D.feed.site = q.site; if (q.head) D.feed.head = q.head; if (q.t) D.feed.t *= q.t;
  const G = F.fromPlant(D), r = F.solve(G), io = [], s = v => ({ solids: v.t, water: v.w, metal: v.cu, sizes: [...v.m] }), end = r.leaves.map(l => s(l.s));
  for (const n of G.n) { const u = r.U[n.id]; if (u && u.in.length) io.push({ name: F.E[n.e].n, kind: F.E[n.e].k, in: u.in.map(v => s(v[1])), out: [...u.out.map(v => s(v[1])), ...(u.io.held ? [s(u.io.held)] : [])], added: u.io.add, returned: u.io.rec }); }
  return { stopped: r.stop.length > 0, banks: r.stop.length ? [] : B.of(G, r), machines: io, feed: s(r.F), end };
};
const out = q => {
  if (q.sites) return Object.keys(P.sites(q.sites)); if (q.plant) return plant(q);
  const o = M.ORES[q.ore], D0 = base[q.ore] ??= JSON.stringify(P.design(q.ore));
  if (q.ore === 'coal') Object.assign(P.WASH, q.p, { sites: {} });
  else { const v = JSON.parse(D0) && o.vars; P._base(q.ore, { ...P.FF.copper, ...q.p, sites: {}, ref: { collector: v.collector.base, ph: (v.ph || {}).base || 10.2, p80: v.p80.base } }); }
  return q.x.map(([h, zn]) => { const D = JSON.parse(D0); D.feed.head = h; delete D.feed.site; if (zn != null) D.feed.zn = zn; const r = P.run(D);
    if (q.ore !== 'coal') return [r.kpi.rec * 100, r.kpi.grade * o.gr.k];
    const u = r.U.R, a = u.in[0][1], c = u.out[0][1]; return [c.cu / a.cu * 100, (1 - c.cu / c.t) * 100]; });
};
require('readline').createInterface({ input: process.stdin }).on('line', l => { let a; try { a = out(JSON.parse(l)); } catch (e) { a = { error: String(e) }; } process.stdout.write(JSON.stringify(a) + '\n'); });
