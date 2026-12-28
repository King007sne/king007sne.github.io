/* The whole plant hour by hour: crusher, ore stockpile, mills, flotation, concentrate tank and filters, with breakdowns, liner changes, start-ups and ore that changes from day to day.
   The steady solver gives the recovery at each hardness and grade; this file moves the plant between those points. No page code here, so Python can repeat it. */
const Time = (() => {
  // Same random numbers in Python: Park-Miller, one stream for each cause so that changing one part does not disturb the others
  const rnd = seed => { let z = Math.max(1, Math.floor(seed) % 2147483647); for (let i = 0; i < 5; i++) z = z * 16807 % 2147483647; return () => (z = z * 16807 % 2147483647) / 2147483647; };
  const norm = r => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r()), LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const gamma = x => { x -= 1; let a = 0.99999999999980993; const t = x + 7.5; for (let i = 0; i < 8; i++) a += LG[i] / (x + i + 1); return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a; };
  const SH = 1.12, SG = 0.9;                              // shape of the time between stops (fitted to the Jajarm crushers) and spread of the repair times (assumption)
  const life = (r, m) => m / gamma(1 + 1 / SH) * Math.pow(-Math.log(r()), 1 / SH), fix = (r, m) => m * Math.exp(SG * norm(r) - SG * SG / 2);
  const DT = 0.25;
  // Hours unless named. Crusher stops: Jajarm bauxite. Liner change: 324 h a year, van Rooyen 2023. Mill stops are set so that the mills run about 92% of the time
  const DEF = { over: 1.35, stock: 16, cb: 20, cr: 2.74, mb: 120, mr: 5, every: 13, reline: 80, tank: 24, fover: 1.4, fb: 40, fr: 5, settle: 1.5, tau: 1, cvg: 12, cvw: 8, mem: 5, hold: 'grind' };
  const WHY = { run: 'Running', slow: 'Hard ore or starting up', ore: 'No ore: stockpile empty', mill: 'Mill breakdown', reline: 'Liner change', full: 'Concentrate tank full', off: 'Stopped by you' };

  /* sur = {W: hardness points, G: grade points, rate[w][g], rec[w][g], con[w][g]} for one way of running. Between points the values are read by straight lines */
  function read(sur, w, g) {
    const at = (L, v) => { v = Math.min(L[L.length - 1], Math.max(L[0], v)); let i = 0; while (i < L.length - 2 && v > L[i + 1]) i++; return [i, (v - L[i]) / (L[i + 1] - L[i])]; }, [i, a] = at(sur.W, w), [j, b] = at(sur.G, g);
    const z = T => (T[i][j] * (1 - b) + T[i][j + 1] * b) * (1 - a) + (T[i + 1][j] * (1 - b) + T[i + 1][j + 1] * b) * a; return { rate: z(sur.rate), rec: z(sur.rec), con: z(sur.con) };
  }
  /* c = settings, sur = table above, base = {t design t/h, head grade as a fraction} */
  function make(c, sur, base, seed) {
    const R = [11, 23, 37, 53, 71, 97, 113].map(k => rnd(seed * 1009 + k)), [rc, rcf, rm, rmf, rf, rff, ro] = R, T = base.t, cap = T * c.stock, conT = read(sur, 1, 1), con0 = conT.rate * base.head * conT.rec / conT.con, tank = con0 * c.tank;
    const s = { h: 0, stock: cap * 0.6, sg: 1, sw: 1, og: 0, ow: 0, cUp: true, cLeft: life(rc, c.cb), cFix: 0, cOn: true, mUp: true, mLeft: life(rm, c.mb), mFix: 0, rl: 0, fUp: true, fLeft: life(rf, c.fb), fFix: 0, fOn: true, phi: 1, up: 9, cs: T * c.tau, cm: T * c.tau * base.head, tank: tank * 0.3, off: false, dg: 0, dw: 0, full: false, empty: false };
    const S = { ore: 0, mined: 0, metal: 0, tail: 0, tailM: 0, con: 0, conM: 0, ship: 0, fedM: 0, hrs: 0, why: { run: 0, slow: 0, ore: 0, mill: 0, reline: 0, full: 0, off: 0 }, lost: { slow: 0, ore: 0, mill: 0, reline: 0, full: 0, off: 0 }, stops: 0, crushDown: 0 }, s0 = { stock: s.stock, cs: s.cs, cm: s.cm, tank: s.tank };
    const kd = Math.exp(-DT / 24 / c.mem), ks = Math.sqrt(1 - kd * kd);
    function step() {
      const now = {}; s.h += DT;
      // Ore from the mine: grade and hardness wander, and each day looks like the day before
      s.og = s.og * kd + ks * norm(ro); s.ow = s.ow * kd + ks * norm(ro); const g = Math.max(0.2, 1 + c.cvg / 100 * s.og + s.dg), w = Math.max(0.5, 1 + c.cvw / 100 * s.ow + s.dw);
      // Crusher: stops when the pile is full and starts again at 90%
      if (!s.cUp) { s.cFix -= DT; S.crushDown += DT; if (s.cFix <= 0) { s.cUp = true; s.cLeft = life(rc, c.cb); } }
      if (s.stock >= cap * 0.999) s.cOn = false; else if (s.stock < cap * 0.9) s.cOn = true; let fc = 0;
      if (s.cUp && s.cOn && !s.off) { fc = Math.min(T * c.over, (cap - s.stock) / DT); s.cLeft -= DT; if (s.cLeft <= 0) { s.cUp = false; s.cFix = fix(rcf, c.cr); } }
      const inn = fc * DT; if (inn > 0) { s.sg = (s.sg * s.stock + g * inn) / (s.stock + inn); s.sw = (s.sw * s.stock + w * inn) / (s.stock + inn); s.stock += inn; } S.mined += inn;
      // Mills
      let why = 'run'; const every = c.every * 168; if (every > 0 && Math.floor(s.h / every) > Math.floor((s.h - DT) / every)) s.rl = c.reline;
      if (s.rl > 0) { s.rl -= DT; why = 'reline'; } else if (!s.mUp) { why = 'mill'; }
      if (!s.mUp) { s.mFix -= DT; if (s.mFix <= 0) { s.mUp = true; s.mLeft = life(rm, c.mb); } }
      if (s.off) why = 'off'; else if (why === 'run') { if (s.tank >= tank * 0.999) s.full = true; else if (s.tank < tank * 0.85) s.full = false; if (s.stock < T * DT * 1.01) s.empty = true; else if (s.stock > Math.min(cap * 0.5, T * 2)) s.empty = false; if (s.full) why = 'full'; else if (s.empty) why = 'ore'; }
      const q = read(sur, s.sw, s.sg); let ft = 0;
      if (why === 'run') { if (s.up === 0) S.stops++; s.up += DT; ft = q.rate * Math.min(1, s.up); s.phi += (1 - s.phi) * (1 - Math.exp(-DT / Math.max(c.settle, 0.01))); s.mLeft -= DT; if (s.mLeft <= 0) { s.mUp = false; s.mFix = fix(rmf, c.mr); } if (ft < T * 0.97) why = 'slow'; }
      else { s.up = 0; s.phi *= Math.exp(-DT / 2); }
      // Flotation holds pulp; solids and metal leave as concentrate and tailings
      const f = ft * DT, fm = f * base.head * s.sg; s.stock -= f; S.ore += f; S.fedM += fm; s.cs += f; s.cm += fm; const k = ft > 0 ? 1 - Math.exp(-DT / c.tau) : 0, os = s.cs * k, om = s.cm * k, rm_ = om * q.rec * s.phi, con = rm_ / q.con; s.cs -= os; s.cm -= om; S.metal += rm_; S.con += con; S.tail += os - con; S.tailM += om - rm_; s.tank += con;
      // Filters empty the concentrate tank
      if (!s.fUp) { s.fFix -= DT; if (s.fFix <= 0) { s.fUp = true; s.fLeft = life(rf, c.fb); } } if (s.tank < tank * 0.02) s.fOn = false; else if (s.tank > tank * 0.1) s.fOn = true; let fl = 0;
      if (s.fUp && s.fOn) { fl = Math.min(con0 * c.fover, s.tank / DT); s.tank -= fl * DT; S.ship += fl * DT; s.fLeft -= DT; if (s.fLeft <= 0) { s.fUp = false; s.fFix = fix(rff, c.fr); } }
      S.hrs += DT; S.why[why] += DT; if (why !== 'run') S.lost[why] += Math.max(0, T - ft) * DT; else S.lost.slow += Math.max(0, T - ft) * DT;
      return Object.assign(now, { h: s.h, why, crush: fc, mill: ft, stock: s.stock / cap, tank: s.tank / tank, rec: os > 0 ? rm_ / om : 0, g: s.sg, w: s.sw, filt: fl, cUp: s.cUp, fUp: s.fUp, cfix: s.cFix, mfix: s.rl > 0 ? s.rl : s.mFix, con: con / DT });
    }
    // Everything fed in must be in a product or still in the plant
    const balance = () => ({ ore: Math.abs(S.mined + s0.stock - S.ore - s.stock) / Math.max(S.ore, 1), solids: Math.abs(s0.cs + S.ore - S.con - S.tail - s.cs) / Math.max(S.ore, 1), metal: Math.abs(s0.cm + S.fedM - S.metal - S.tailM - s.cm) / Math.max(S.fedM, 1e-12), con: Math.abs(s0.tank + S.con - S.ship - s.tank) / Math.max(S.con, 1e-9) });
    return { s, S, step, cap, tank, T, con0, balance };
  }
  // One year, with the answers in one object
  function year(c, sur, base, seed, days = 365) { const p = make(c, sur, base, seed), N = Math.round(days * 24 / DT); for (let i = 0; i < N; i++) p.step(); return sum(p, sur, base); }
  function sum(p, sur, base) { const S = p.S, b = read(sur, 1, 1), H = S.hrs, ideal = p.T * H, best = ideal * base.head * b.rec; return { run: (S.why.run + S.why.slow) / H, use: S.ore / ideal, tonnes: S.ore, rec: S.metal / Math.max(S.fedM, 1e-12), rec0: b.rec, metal: S.metal, best, share: S.metal / best, why: S.why, lost: S.lost, stops: S.stops, bal: p.balance(), H, days: H / 24 }; }

  /* Solves the drawing at three hardnesses and three grades. hold = 'grind' feeds hard ore more slowly, 'tonnes' keeps the feed and lets the grind coarsen */
  const W3 = [0.75, 1, 1.25], G3 = [0.6, 1, 1.4];
  async function table(G0, hold, M, Flow, nap) {
    const cp = v => JSON.parse(JSON.stringify(v)), sur = { W: W3, G: G3, rate: [], rec: [], con: [] }, T = G0.feed.t, h0 = M.withOre(G0.ore, () => Flow.solve(G0)).F, head = h0.cu / h0.t;
    for (const w of W3) { const a = [], b = [], c = []; for (const g of G3) {
      let t = hold === 'grind' ? T * Math.min(1.05, 1 / w) : T, r = null; for (let i = 0; i < 9; i++) { const G = cp(G0); G.feed.t = t; G.feed.head *= g; for (const k of ['Mia', 'Mib', 'Mic']) if (G.feed[k]) G.feed[k] *= w; r = Flow.solve(G); if (nap) await nap(); if (!r.stop.length && r.kpi.grade > 0) break; r = null; t *= 0.93; }
      if (!r) return null; a.push(t); b.push(r.kpi.rec); c.push(r.kpi.grade); } sur.rate.push(a); sur.rec.push(b); sur.con.push(c); }
    return { sur, base: { t: T, head } };
  }
  return { rnd, norm, gamma, life, fix, DT, SH, SG, DEF, WHY, read, make, year, sum, table, W3, G3 };
})();
if (typeof module !== 'undefined') module.exports = Time;
