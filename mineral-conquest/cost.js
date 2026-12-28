/* What a plant costs to build and run, and whether it pays.
   Building cost: US Bureau of Mines curves (IC 9143, 1984 dollars), DOE/NETL and Arfania price data, brought to 2023 with the CEPCI, then one factor for each area fitted to published plants.
   Running cost: power, balls, liners, reagents, labour, repair parts and tailings, each on its own line. No page code here, so Python can check it. */
const Cost = (() => {
  // Chemical Engineering Plant Cost Index, yearly averages
  const CE = { 1984: 322.7, 1989: 355.4, 1998: 389.5, 2004: 444.2, 2005: 468.2, 2013: 567.3, 2018: 603.1, 2019: 607.5, 2022: 816.0, 2023: 797.9 }, YR = 2023, up = (v, a, b = YR) => v * CE[b] / CE[a];
  // Area factors fitted to published plants (python/fit_cost.py). Small plant sections have no plant to fit, so 2 is an assumption
  const K = { grind: 1.21, float: 4.7, water: 5.4, gyra: 4.9, haul: 65e6, other: 2 };
  const pow = Math.pow;
  /* ---------- published curves, each in the dollars of its own year ---------- */
  const C = {
    ball: kw => 4457.437 * pow(kw / 0.32771, 0.806),                                    // base case 7.865 kWh/t, so 1 t/d is 0.3277 kW
    sag: kw => Math.max(47897.164 * pow(kw / 0.435, 0.467), 563.836 * pow(kw / 0.435, 0.972)),     // base case 10.44 kWh/t; two curves, the higher is used
    stage: X => 2392.492 * pow(X, 0.775) / 3,                                          // the curve is for three stages, so one stage takes a third
    gyra: kw => 253600 * pow(kw / 111.9, 1.274),                                       // price of the machine alone, 1998
    cell: V => 16200 + 4970 * pow(V, 0.8),                                             // price of one cell, 2013
    col: D => 55057 + 70939 * D,                                                       // price of one column, 2013
    thick: A => 5465.673 * pow(A / 0.77, 0.625),                                       // 0.77 m2 for each t/d
    filt: X => 5716.967 * pow(X, 0.650),                                               // at 490 kg/m2 h
    dry: X => X > 400 ? 47412.206 * pow(X, 0.370) : 64759.148 * pow(X, 0.333),
    cip: X => 85471 * pow(X, 0.617), lims: X => 4597 * pow(X, 0.668), hgms: X => 515.411 * pow(X, 0.970), spiral: X => 1481.236 * pow(X, 0.738), jig: X => 1820.196 * pow(X, 0.740), dms: X => 3763.892 * pow(X, 0.742), wash: X => 12518.812 * pow(X, 0.353), dam: X => 599.252 * pow(X, 0.630)
  };
  /* One machine of the drawing. m = {k kind, id, n number, kw drawn, mk motor kW each, X t/d through it, V m3 a cell, nc cells, A m2, D m, first} gives {area, usd, fx, note} */
  function machine(m) {
    const n = m.n || 1, X = m.X, r = (area, raw, yr, f, src, note) => ({ area, raw, yr, f, usd: up(raw, yr) * f, src, note });
    if (!(X > 0)) return null;
    switch (m.k) {
      case 'crush': if (m.id === 'gyratory') return r('Crushing', n * C.gyra(m.mk), 1998, K.gyra, 'netl', 'price against motor power, times the fitted factor for the station around it');
        return r('Crushing', C.stage(X) * (m.id === 'hpgr' ? 2 : 1), 1984, K.other, 'ic9143', m.id === 'hpgr' ? 'one stage of the crushing curve, doubled for the rolls (assumption)' : 'one stage of the crushing curve');
      case 'sag': return r('Grinding', n * C.sag(m.kw / n), 1984, K.grind, 'ic9143', 'mill curve rewritten against power');
      case 'tumble': case 'stir': return r('Grinding', n * C.ball(m.kw / n), 1984, K.grind, 'ic9143', m.k === 'stir' ? 'ball mill curve at the same power, as no stirred mill curve was found' : 'mill curve rewritten against power, cyclones and pumps included');
      case 'fl': if (m.id === 'column') return r('Flotation', n * m.nc * C.col(2 * Math.sqrt(m.V / 12 / Math.PI)), 2013, K.float, 'arfania', 'price against diameter, 12 m tall');
        if (m.id === 'jameson') return r('Flotation', C.cell(100) * m.nc * Math.max(1, X / 15000), 2013, K.float, 'arfania', 'priced as one 100 m³ cell for each 15,000 t/d and stage (assumption)');
        return r('Flotation', n * m.nc * C.cell(m.V), 2013, K.float, 'arfania', 'price against cell volume');
      case 'grav': return m.id === 'flash' ? r('Flotation', C.cell(50), 2013, K.float, 'arfania', 'priced as one 50 m³ cell (assumption)') : r('Other', C.jig(X * m.cut / 100), 1984, K.other, 'ic9143', 'jig curve, as no curve for centrifugal machines was found');
      case 'cond': return r('Flotation', C.cell(X / 24 / 0.5 * 3 / 60), 2013, K.float, 'arfania', 'priced as a cell that holds the pulp for three minutes');
      case 'thick': return r('Dewatering', n * C.thick(m.A), 1984, K.water * (m.id === 'thpaste' ? 1.5 : 1), 'ic9143', 'thickener curve rewritten against area');
      case 'filter': return r('Dewatering', C.filt(X) * (m.press ? 1.71 : 1), 1984, K.water, 'ic9143', m.press ? 'filter curve with the published factor of 1.71 for pressure filters' : 'filter curve');
      case 'dryer': return r('Dewatering', C.dry(X), 1984, K.other, 'ic9143', 'dryer curve');
      case 'leach': return r('Leaching', C.cip(X) * (m.cil ? 0.75 : 1), 1984, K.other, 'ic9143', X > 2200 ? 'carbon-in-pulp curve, used far above its limit of 2,200 t/d' : 'carbon-in-pulp curve');
      case 'mag': return r('Other', (m.id === 'wlims' ? C.lims : C.hgms)(X), 1984, K.other, 'ic9143', 'magnetic separation curve');
      case 'scrub': case 'screen': case 'desl': return m.id === 'grizzly' ? null : m.k === 'screen' && !m.alone ? null : r('Other', C.wash(X), 1984, K.other, 'ic9143', 'washing and screening curve');
      case 'pre': case 'coal': return r('Other', (m.id === 'jig' ? C.jig : C.dms)(X), 1984, K.other, 'ic9143', m.id === 'sorter' ? 'dense-medium curve, as no curve for sorters was found' : 'gravity curve');
      case 'small': return r('Other', C.spiral(X), 1984, K.other, 'ic9143', 'spiral curve');
      case 'tail': return r('Tailings', C.dam(X), 1984, K.other, 'ic9143', 'tailings transport curve. The dam wall itself is in the running cost');
    }
    return null;
  }
  // Coarse ore stockpile and conveyors: fitted to three plants that differ by a factor of ten
  const haul = X => K.haul * pow(X / 150000, 0.7);

  /* ---------- wear ---------- */
  // Steel lost for each kWh the mill draws, kg. Ball rule from plant practice (0.0944), taken down 15% towards the use in the Casino study; liners as a share of the balls; crusher liners after Bond
  const wear = { ball: Ai => 0.080 * pow(Math.max(Ai, 0.005), 0.299), liner: 0.11, crush: Ai => (Ai + 0.22) / 11 * 0.4536 };
  // People: hours a day from the labour curves, which already hold repair work
  const HRS = { crush: X => 187.2 * pow(X, 0.279) / 16.54, grind: X => 144.5 * pow(X, 0.301) / 15.33, float: X => (X > 250 ? 483.344 + 0.026 * X : 9.807 * pow(X, 0.757)) / 14.44, thick: X => (33.289 + 0.005 * X) / 14.89, filter: X => 18.964 * pow(X, 0.470) / 16.22, dry: X => 48.296 * pow(X, 0.237) / 15.33, leach: X => 14.002 * pow(X, 0.617) / 16.81, mag: X => 5.985 * pow(X, 0.496) / 15.34, small: X => 18.456 * pow(X, 0.438) / 14.89, heavy: X => 80.029 * pow(X, 0.310) / 16.10, tail: X => 0.728 * pow(X, 0.682) / 15.05, general: X => 4.041 * pow(X, 0.692) / 16.13, office: X => 43.589 * pow(X, 0.488) / 17.93 };
  const SEC = { crush: 'crush', sag: 'grind', tumble: 'grind', stir: 'grind', fl: 'float', thick: 'thick', filter: 'filter', dryer: 'dry', leach: 'leach', mag: 'mag', small: 'small', pre: 'heavy', coal: 'heavy', tail: 'tail' };
  /* Mining and overheads at real mines, US$ a tonne of ore treated, in the money of each report: [mine, ores, how it is mined, value, source, note] */
  const MINES = [
    ['Copper Mountain, Canada', 'copper', 'open pit', 8.5, 'coppermtn', '2023 plan'],
    ['Fosterville, Australia', 'gold', 'underground', 144, 'fostercost', '2019 plan, A$200 at 1.39'], ['Ixtaca, Mexico', 'gold silver', 'open pit', 16.3, 'ixtaca', '2022 plan'],
    ['Greens Creek, Alaska', 'silver', 'underground', 160, 'greens', '2021 result, surface work included'], ['Keno Hill, Canada', 'silver', 'underground, very small', 210, 'keno', '2024 plan'], ['Juanicipio, Mexico', 'silver', 'underground', 38.3, 'juanicipio', '2017 plan'],
    ['Rustenburg, South Africa', 'platinum', 'underground, narrow reef', 95, 'ssw', '2021 result, R1,643 less R235 for the plant, at 14.8'], ['Waterberg, South Africa', 'platinum', 'underground, thick reef', 32, 'waterberg', '2019 plan'],
    ['Nova, Australia', 'nickel', 'underground', 70, 'igo', 'Year to June 2023, A$104 at 0.67'], ['Kambalda, Australia', 'nickel', 'underground', 105, 'mincor', '2020 plan, A$150 at 0.70'],
    ['Neves-Corvo, Portugal', 'zinc lead', 'underground', 45, 'neves', 'Plan for 2023 to 2032, €43 at 1.05'], ['El Porvenir, Peru', 'zinc lead', 'underground', 46.8, 'nexa', '2023 plan'], ['Atacocha, Peru', 'zinc lead', 'open pit', 31.4, 'nexa', '2023 plan'], ['777, Canada', 'zinc', 'underground', 73.4, 'flinflon', '2012 plan, C$73.4 at 1.00'],
    ['Buchanan, Virginia', 'coal', 'underground', 40.5, 'buchanan', '2024 plan, $82.27 a tonne sold at 49.3% yield'], ['Logan, West Virginia', 'coal', 'underground and surface', 48, 'logan', '2024 plan, $90.64 a tonne sold at 52.9% yield'],
    ['United Taconite, Minnesota', 'magnetite', 'open pit', 8.8, 'utac', '2021 plan'], ['Tilden, Michigan', 'hematite', 'open pit', 8.5, 'tilden', '2021 plan']
  ];
  // Starting value for each ore: the geometric mean of its mines, as the values differ by a factor and not by a fixed sum. Chromite has no source and is an assumption
  const MINE = Object.fromEntries(['copper', 'gold', 'silver', 'platinum', 'nickel', 'zinc', 'lead', 'coal', 'magnetite', 'hematite'].map(o => { const L = MINES.filter(m => m[1].split(' ').includes(o)); return [o, +Math.exp(L.reduce((a, m) => a + Math.log(m[3]), 0) / L.length).toPrecision(2)]; })); MINE.chromite = 30;
  // Reagents beyond the collector and frother, flocculant and daily supplies, $ a tonne. Fitted to eight plants that are not copper plants (python/fit_cost.py). Large copper plants need none on top. Coal, iron and chromite were not tested
  const SUP = { gold: 8.3, silver: 8.3, platinum: 8.3, nickel: 8.3, zinc: 8.3, lead: 8.3 };
  const TAIL = { dam: 0.6, pdep: 1.0, stack: 3.56, fill: 5 };
  const DEF = { avail: 92, price: 100, power: 0.09, balls: 1.4, liners: 3.5, wage: 45, parts: 3, mine: 8.5, sup: 0, tailc: 0.6, site: 30, ind: 32, cont: 20, own: 5, sust: 1.5, life: 15, tax: 27, disc: 8, build: 2, ramp: 1, haul: 1, out: 43 };
  const RAMP = [[1, 1, 1], [0.68, 0.86, 0.96], [0.85, 1, 1]];

  /* x = {ore, t feed t/h, ms machines, nsr $/t, reag $/t, heat $/t, kwh kWh/t}. s = settings as in DEF. */
  function run(x, s) {
    const h = 87.6 * s.avail, T = x.t * h, Xd = x.t * 24, L = x.ms.map(m => ({ m, c: machine(m) })).filter(v => v.c), area = {}; for (const v of L) area[v.c.area] = (area[v.c.area] || 0) + v.c.usd;
    if (s.haul && x.ms.some(m => m.k === 'crush') && x.ms.some(m => /sag|tumble/.test(m.k))) area['Stockpile and conveyors'] = haul(Xd);
    const equip = Object.values(area).reduce((a, b) => a + b, 0), site = equip * s.site / 100, direct = equip + site, ind = direct * s.ind / 100, own = direct * s.own / 100, cont = (direct + ind + own) * s.cont / 100, plant = direct + ind + own + cont, outside = plant * s.out / 100, capex = plant + outside;
    // Running cost, $ a tonne of ore
    let balls = 0, lin = 0, cl = 0; const once = {}; for (const m of x.ms) { if (!(m.X > 0)) continue; const w = wear.ball(x.Ai); if (/sag|tumble/.test(m.k)) { const b = m.kw / x.t * w; if (m.steel) balls += b; lin += b * wear.liner; } if (m.k === 'stir') balls += m.kw / x.t * w * 0.5; if (m.k === 'crush') cl += m.kw / x.t * wear.crush(x.Ai); const k = SEC[m.k]; if (k) once[k] = Math.max(once[k] || 0, k === 'crush' || k === 'grind' ? Math.min(m.X, Xd) : m.X); }
    let hrs = HRS.general(Xd) + HRS.office(Xd); for (const k in once) hrs += HRS[k](once[k]); const people = hrs * 365 / 1900;
    const op = { Power: x.kwh * s.power, 'Grinding balls': balls * s.balls, 'Liners and crusher wear': (lin + cl) * s.liners, Reagents: x.reag, 'Other reagents and supplies': s.sup, Labour: people * 1900 * s.wage / T, 'Repair parts': direct * s.parts / 100 / T, Tailings: s.tailc }; if (x.heat) op['Heat for drying'] = x.heat;
    const opex = Object.values(op).reduce((a, b) => a + b, 0), nsr = x.nsr * s.price / 100, work = (opex + s.mine) * T * 10 / 52, cash = flow({ T, nsr, cost: opex + s.mine, capex, work }, s);
    return { T, h, L, area, equip, site, direct, ind, own, cont, plant, outside, capex, op, opex, kg: { balls, lin, cl }, people, nsr, work, full: nsr - opex - s.mine, ...cash };
  }
  /* Year by year. Money is spent before start-up, production climbs, tax is paid on profit after equal yearly write-off over ten years (or the life if shorter) */
  function flow(q, s) {
    const N = Math.round(s.life), B = Math.round(s.build), split = [[1], [0.4, 0.6], [0.2, 0.45, 0.35]][B - 1], R = RAMP[s.ramp], rows = [], Dn = Math.min(10, N); let loss = 0, cum = 0;
    split.forEach((v, i) => rows.push({ y: i - B + 1, rev: 0, cost: 0, cap: q.capex * v + (i === B - 1 ? q.work : 0), tax: 0 }));
    for (let y = 1; y <= N; y++) {
      const r = y <= 3 ? R[y - 1] : 1, rev = q.nsr * q.T * r, cost = q.cost * q.T * (0.35 + 0.65 * r), sus = q.capex * s.sust / 100 * (y < N ? 1 : 0), dep = y <= Dn ? q.capex / Dn : 0, inc = rev - cost - dep - sus, use = Math.min(loss, Math.max(0, inc)); loss = loss - use + Math.max(0, -inc);
      rows.push({ y, r, rev, cost, cap: sus - (y === N ? q.work : 0), tax: Math.max(0, inc - use) * s.tax / 100 });
    }
    for (const r of rows) { r.net = r.rev - r.cost - r.cap - r.tax; cum += r.net; r.cum = cum; }
    const npv = d => rows.reduce((a, r, i) => a + r.net / pow(1 + d, i), 0); let irr = null; if (npv(0) > 0) { let a = 0, b = 5; for (let i = 0; i < 80; i++) { const c = (a + b) / 2; npv(c) > 0 ? a = c : b = c; } irr = a; }
    let pay = null; const st = rows.filter(r => r.y >= 1); let was = rows.filter(r => r.y < 1).reduce((a, r) => a + r.net, 0); for (const r of st) { if (was < 0 && was + r.net >= 0) { pay = r.y - 1 - was / r.net; break; } was += r.net; }
    return { rows, npv: npv(s.disc / 100), irr, pay, curve: d => npv(d) };
  }
  // Product price, in % of the starting price, at which the net present value is zero
  function even(x, s) { let a = 0, b = 2000; if (run(x, { ...s, price: b }).npv < 0) return null; for (let i = 0; i < 50; i++) { const c = (a + b) / 2; run(x, { ...s, price: c }).npv < 0 ? a = c : b = c; } return b; }

  /* Reads a solved drawing. E is Flow.E */
  function read(G, r, E, o) {
    const ms = []; let tailc = 0;
    for (const q of G.n) {
      const e = E[q.e], u = r.U[q.id], s = u && u.wk && u.wk.s; if (!s || !(s.t > 0)) continue; const p = q.p, k = e.k, wk = u.wk, m = { id: q.e, q: q.id, k, X: s.t * 24, kw: u.kw, n: 1 };
      if (k === 'crush') { const z = e.sz[Math.min(p.size, e.sz.length - 1)], cap = z[2] * (p.css / e.ref) * (G.ore === 'coal' ? 0.75 : 1); m.n = p.n || Math.max(1, Math.ceil(s.t / cap - 1e-6)); m.mk = z[3]; }
      if (/sag|tumble|stir/.test(k)) { m.n = p.n || 1; m.steel = !/^(ag|pebm)$/.test(q.e); }
      if (k === 'fl') { m.nc = p.nc; m.V = p.v || 100; }
      if (k === 'grav') m.cut = p.cut;
      if (k === 'thick') { m.n = wk.n || p.n || 1; m.A = Math.PI * p.D * p.D / 4; }
      if (k === 'filter') m.press = !!e.press;
      if (k === 'leach') m.cil = !p.nL;
      if (k === 'screen') m.alone = !G.n.some(v => /crush|sag|tumble/.test(E[v.e].k));
      if (k === 'tail') tailc += TAIL[q.e] * s.t / r.F.t;
      ms.push(m);
    }
    return { ore: G.ore, t: r.F.t, Ai: G.feed.Ai || 0.1, ms, nsr: r.money.nsr, reag: r.money.reag, heat: r.money.heat || 0, kwh: r.kpi.energy, tailc: tailc || 0 };
  }
  return { CE, YR, up, K, C, machine, haul, wear, HRS, SEC, MINE, MINES, SUP, TAIL, DEF, RAMP, run, flow, even, read };
})();
if (typeof module !== 'undefined') module.exports = Cost;
