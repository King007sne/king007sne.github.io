// Runs the cost and time models of the page for python/check_plant.py
const path = require('path'), r = f => require(path.join(__dirname, '..', f)); const M = global.Model = r('model.js'), P = global.Plant = r('plant.js'); global.Leach = r('leach.js'); global.Magnet = r('magnet.js'); global.Extra = r('extra.js'); const F = global.Flow = r('flow.js'), C = r('cost.js'), T = r('time.js');
const run = {
  list: () => Object.keys(M.ORES).flatMap(o => F.readyFor(o).map(([k]) => [o, k])), def: () => [C.DEF, C.MINE, C.SUP, T.DEF],
  read: ([o, k, t]) => { const G = F.READY[k][1](o); if (t) G.feed.t = t; const q = F.solve(G); return q.stop.length || !q.money ? null : C.read(G, q, F.E); },
  cost: ([x, s]) => { const q = C.run(x, s); return [q.capex, q.opex, q.people, q.npv, q.irr || 0, q.direct]; },
  table: async ([o, k, hold]) => { const G = F.READY[k][1](o); return T.table(G, hold, M, F); },
  year: ([c, z, seed, days]) => { const q = T.year(c, z.sur, z.base, seed, days); return [[q.run, q.use, q.rec, q.share, ...['slow', 'ore', 'mill', 'reline', 'full'].map(k => q.lost[k] / z.base.t + 1)], Math.max(...Object.values(q.bal))]; }
};
let last = Promise.resolve(); require('readline').createInterface({ input: process.stdin }).on('line', l => last = last.then(async () => { const [f, q] = JSON.parse(l); let a; try { a = await run[f](q); } catch (e) { a = { error: String(e.stack) }; } process.stdout.write(JSON.stringify(a) + '\n'); }));
