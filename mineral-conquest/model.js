/* Steady-state flotation circuit model. Plain script: works in the page and in Node.
   Units: Jg cm/s, froth depth cm, d32 mm, Sb 1/s, time min, flow t/h, grade as mass fraction. */
const Model = (() => {
  const VARS = {
    collector: { name: 'Collector dosage', unit: 'g/t', min: 4, max: 80, step: 1, base: 22, dp: 0 },
    jg:        { name: 'Air rate (Jg)', unit: 'cm/s', min: 0.6, max: 2.8, step: 0.05, base: 1.4, dp: 2 },
    froth:     { name: 'Froth depth', unit: 'cm', min: 5, max: 40, step: 1, base: 16, dp: 0 },
    frother:   { name: 'Frother concentration', unit: 'ppm', min: 3, max: 30, step: 1, base: 12, dp: 0 },
    ph:        { name: 'Pulp pH', unit: '', min: 8, max: 12, step: 0.1, base: 10.2, dp: 1 },
    p80:       { name: 'Grind size (P80)', unit: 'µm', min: 50, max: 220, step: 2, base: 120, dp: 0 },
    feed:      { name: 'Throughput', unit: 't/h', min: 800, max: 2400, step: 25, base: 1500, dp: 0 },
    head:      { name: 'Head grade', unit: '% Cu', min: 0.3, max: 1.6, step: 0.05, base: 0.8, dp: 2 }
  };
  const OPER = ['collector', 'jg', 'froth', 'frother', 'ph', 'p80'];
  const base = () => Object.fromEntries(Object.entries(VARS).map(([k, v]) => [k, v.base]));

  // Banks: cells, cell volume m3, cell depth m, target feed solids (null = no dilution water), air and froth-depth
  // multipliers, impeller power kW/m3
  const BANKS = {
    R:  { name: 'Rougher',   n: 6, v: 300, z: 6.0, sol: null, a: 1,    f: 1,   kw: 0.85 },
    S:  { name: 'Scavenger', n: 4, v: 300, z: 6.0, sol: null, a: 1.15, f: 0.7, kw: 0.85 },
    C:  { name: 'Cleaner',   n: 5, v: 100, z: 4.2, sol: 0.22, a: 0.75, f: 1.6, kw: 1.1 },
    RC: { name: 'Recleaner', n: 4, v: 40,  z: 3.2, sol: 0.18, a: 0.7,  f: 1.7, kw: 1.4 }
  };
  const FEED_SOLIDS = 0.35;            // cyclone overflow, mass fraction
  const DUTY = { airLoss: 20, blower: 0.65, head: 18, pump: 0.65, motor: 0.93 };
  // Whole concentrator. Solids fractions by mass, sizes in um, heads in m. K1 and K2 are Morrell's circuit factors.
  const PLANT = { rom: 5e5, sagFeed: 1e5, transfer: 2000, moisture: 0.03, pebble: 0.25, pebF: 52500, pebP: 12000, K1: 0.95, K2: 1.19,
                  sagSol: 0.72, load: 2.5, under: 0.75, millSol: 0.72, conThick: 0.60, cake: 0.09,
                  heads: { cyclone: 25, tailings: 40, process: 40, ret: 60 } };
  // Where each bank sends its concentrate (c) and tailings (t)
  const CIRCUITS = {
    r:    { name: 'Rougher only', order: ['R'], to: { R: { c: 'con', t: 'tail' } } },
    rc:   { name: 'Rougher + cleaner', order: ['R', 'C'], to: { R: { c: 'C', t: 'tail' }, C: { c: 'con', t: 'R' } } },
    rsc:  { name: 'Rougher + scavenger + cleaner', order: ['R', 'S', 'C'],
            to: { R: { c: 'C', t: 'S' }, S: { c: 'R', t: 'tail' }, C: { c: 'con', t: 'R' } } },
    rscc: { name: 'Full circuit with recleaner', order: ['R', 'S', 'C', 'RC'],
            to: { R: { c: 'C', t: 'S' }, S: { c: 'R', t: 'tail' }, C: { c: 'RC', t: 'R' }, RC: { c: 'con', t: 'C' } } }
  };
  const ECON = { price: 11900, payable: 0.965, minDeduct: 0.01, tc: 0, rc: 0, freight: 60,
                 collector: 3.0, frother: 3.5, lime: 0.15, power: 0.09,
                 Mia: 19.4, Mib: 18.8, Mic: 7.2, tsol: 0.58, ret: 0.4 };

  // What is being processed. G: content of the floating mineral as a mass fraction (metal, or combustible matter for coal).
  // rho: density of mineral, contaminant and gangue. cf: contaminant share of feed. lib: grind scale for liberation, with locked and middling levels.
  // cs: collector scale against copper. ph: where alkali starts to depress the mineral and the contaminant (0: contaminant ignores pH and floats by itself).
  // P: floatabilities. gr, eu, mu: how grade, energy per product and metal flow are shown. v: cell volumes for the four banks, m3.
  const OZ = 32150.7;                  // troy ounces per tonne
  const ORES = {
    copper: { name: 'Copper', metal: 'copper', sym: 'Cu', mineral: 'chalcopyrite', junk: 'Pyrite', G: 0.346, rho: [4.2, 5.0, 2.7], cf: 0.04, lib: [106, 0.03, 0.14], cs: 1, ph: [12.2, 9.7], P: [3.4e-4, 0.75e-4, 2.6e-4, 2.5e-6],
      gr: { k: 100, u: '% Cu', dp: 1 }, eu: { k: 1, u: 'kWh/t Cu', per: 'tonne of copper', dp: 0 }, mu: { k: 1, u: 't/h', dp: 2 }, price: { u: '/t', min: 5000, max: 15000, step: 100, base: 11900, k: 1 }, target: [18, 30, 0.5, 24], v: [300, 300, 100, 40], vars: {}, econ: {} },
    gold: { name: 'Gold', metal: 'gold', sym: 'Au', mineral: 'gold-bearing pyrite', junk: 'Carbon and talc', G: 48e-6, rho: [5.0, 2.7, 2.7], cf: 0.012, lib: [80, 0.05, 0.13], cs: 2.6, ph: [10.4, 0], P: [2.9e-4, 0.7e-4, 0.5e-4, 2.5e-6],
      gr: { k: 1e6, u: ' g/t Au', dp: 1 }, eu: { k: 1 / OZ, u: 'kWh/oz Au', per: 'ounce of gold', dp: 0 }, mu: { k: 1e6, u: 'g/h', dp: 0 }, price: { u: '/oz', min: 1500, max: 6000, step: 25, base: 3600, k: OZ }, target: [20, 44, 1, 32], v: [130, 130, 40, 16],
      vars: { collector: { min: 10, max: 200, base: 60, step: 2 }, ph: { min: 6.5, max: 11, base: 8 }, p80: { min: 40, max: 180, base: 75, step: 5 }, feed: { min: 200, max: 1000, base: 500, step: 10 }, head: { unit: 'g/t Au', min: 1, max: 8, base: 2.5, step: 0.1, dp: 1 } }, econ: { payable: 0.92, minDeduct: 0, tc: 100 } },
    silver: { name: 'Silver', metal: 'silver', sym: 'Ag', mineral: 'silver sulphides', junk: 'Pyrite', G: 9e-3, rho: [5.2, 5.0, 2.7], cf: 0.05, lib: [90, 0.05, 0.14], cs: 1.6, ph: [11.8, 8.7], P: [3.1e-4, 0.7e-4, 2.4e-4, 2.5e-6],
      gr: { k: 1e6, u: ' g/t Ag', dp: 0 }, eu: { k: 1 / OZ, u: 'kWh/oz Ag', per: 'ounce of silver', dp: 1 }, mu: { k: 1e3, u: 'kg/h', dp: 1 }, price: { u: '/oz', min: 15, max: 90, step: 0.5, base: 41.5, k: OZ }, target: [2000, 7000, 100, 4500], v: [70, 70, 24, 10],
      vars: { collector: { min: 6, max: 130, base: 36 }, ph: { min: 7, max: 11.5, base: 9.2 }, p80: { min: 40, max: 180, base: 80, step: 5 }, feed: { min: 100, max: 600, base: 300, step: 10 }, head: { unit: 'g/t Ag', min: 60, max: 600, base: 200, step: 10, dp: 0 } }, econ: { payable: 0.95, minDeduct: 0, tc: 150 } },
    platinum: { name: 'Platinum group', metal: 'platinum group metals', sym: '4E', mineral: 'platinum-bearing sulphides', junk: 'Talc', G: 4.2e-4, rho: [4.8, 2.8, 3.3], cf: 0.03, lib: [75, 0.08, 0.16], cs: 3, ph: [11.3, 0], P: [3e-4, 0.6e-4, 0.16e-4, 2e-6],
      gr: { k: 1e6, u: ' g/t 4E', dp: 0 }, eu: { k: 1 / OZ, u: 'kWh/oz 4E', per: 'ounce of platinum group metals', dp: 0 }, mu: { k: 1e6, u: 'g/h', dp: 0 }, price: { u: '/oz', min: 700, max: 4000, step: 25, base: 1650, k: OZ }, target: [60, 250, 5, 130], v: [160, 160, 40, 16],
      vars: { collector: { min: 12, max: 240, base: 80, step: 2 }, ph: { min: 7.5, max: 11, base: 9 }, p80: { min: 40, max: 160, base: 75, step: 5 }, feed: { min: 200, max: 1200, base: 600, step: 10 }, head: { unit: 'g/t 4E', min: 1.5, max: 8, base: 4, step: 0.1, dp: 1 } }, econ: { payable: 0.85, minDeduct: 0, tc: 150 } },
    nickel: { name: 'Nickel', metal: 'nickel', sym: 'Ni', mineral: 'pentlandite', junk: 'Pyrrhotite', G: 0.345, rho: [4.8, 4.6, 2.9], cf: 0.15, lib: [80, 0.09, 0.17], cs: 2, ph: [11.8, 9.6], P: [2.7e-4, 0.65e-4, 4e-4, 2.5e-6],
      gr: { k: 100, u: '% Ni', dp: 1 }, eu: { k: 1, u: 'kWh/t Ni', per: 'tonne of nickel', dp: 0 }, mu: { k: 1, u: 't/h', dp: 2 }, price: { u: '/t', min: 8000, max: 30000, step: 100, base: 14800, k: 1 }, target: [6, 18, 0.5, 10], v: [180, 180, 60, 24],
      vars: { collector: { min: 8, max: 160, base: 46, step: 2 }, p80: { min: 40, max: 180, base: 80, step: 5 }, ph: { min: 8, max: 11.5, base: 9.6 }, feed: { min: 300, max: 1500, base: 800 }, head: { unit: '% Ni', min: 0.4, max: 3.5, base: 1.4, step: 0.05 } }, econ: { payable: 0.75, minDeduct: 0, tc: 0 } },
    zinc: { name: 'Zinc', metal: 'zinc', sym: 'Zn', mineral: 'sphalerite', junk: 'Pyrite', G: 0.6, rho: [4.0, 5.0, 2.7], cf: 0.08, lib: [85, 0.04, 0.09], cs: 2, ph: [12.6, 9.9], P: [3e-4, 0.55e-4, 2.2e-4, 2.5e-6],
      gr: { k: 100, u: '% Zn', dp: 1 }, eu: { k: 1, u: 'kWh/t Zn', per: 'tonne of zinc', dp: 0 }, mu: { k: 1, u: 't/h', dp: 2 }, price: { u: '/t', min: 1500, max: 6000, step: 5, base: 3565, k: 1 }, target: [40, 57, 0.5, 50], v: [90, 90, 40, 20],
      vars: { collector: { min: 8, max: 160, base: 46, step: 2 }, ph: { min: 8.5, max: 12, base: 10.8 }, p80: { min: 40, max: 180, base: 80, step: 5 }, feed: { min: 150, max: 800, base: 400, step: 10 }, head: { unit: '% Zn', min: 1.5, max: 12, base: 5.5, step: 0.1, dp: 1 } }, econ: { payable: 0.85, minDeduct: 0.08, tc: 80 } },
    lead: { name: 'Lead', metal: 'lead', sym: 'Pb', mineral: 'galena', junk: 'Pyrite', G: 0.866, rho: [7.5, 5.0, 2.7], cf: 0.06, lib: [85, 0.04, 0.1], cs: 1.6, ph: [11.6, 8.6], P: [3.4e-4, 0.65e-4, 2.2e-4, 2.5e-6],
      gr: { k: 100, u: '% Pb', dp: 1 }, eu: { k: 1, u: 'kWh/t Pb', per: 'tonne of lead', dp: 0 }, mu: { k: 1, u: 't/h', dp: 2 }, price: { u: '/t', min: 1000, max: 4000, step: 5, base: 1855, k: 1 }, target: [45, 78, 0.5, 62], v: [70, 70, 24, 10],
      vars: { collector: { min: 6, max: 130, base: 36 }, ph: { min: 7.5, max: 11.5, base: 9.4 }, p80: { min: 40, max: 180, base: 80, step: 5 }, feed: { min: 100, max: 600, base: 300, step: 10 }, head: { unit: '% Pb', min: 1, max: 10, base: 4, step: 0.1, dp: 1 } }, econ: { payable: 0.95, minDeduct: 0.03, tc: 50 } },
    coal: { name: 'Coal', metal: 'coal', sym: 'ash', mineral: 'clean coal', junk: 'Pyrite', coal: true, G: 0.96, G1: 0.65, rho: [1.32, 5.0, 2.5], cf: 0.015, lib: [250, 0.02, 0.138], en: 0.736, cs: 32, ph: [9.6, 8.5], P: [2.2e-4, 0.39e-4, 0.35e-4, 2.5e-6], size: [60, 520], ent: 260, sol: 0.08, circ: 'r', raw: 0.2, tsol: [0.2, 0.5, 0.35],
      gr: { k: 100, u: '% ash', dp: 1 }, eu: { k: 1, u: 'kWh/t clean coal', per: 'tonne of clean coal', dp: 1 }, mu: { k: 1, u: 't/h', dp: 1 }, price: { u: '/t', min: 60, max: 450, step: 5, base: 255, k: 1 }, target: [6, 20, 0.5, 10], v: [60, 60, 30, 20],
      vars: { collector: { min: 150, max: 2500, base: 700, step: 25, name: 'Collector (diesel) dosage' }, ph: { min: 6, max: 10, base: 7.4 }, froth: { base: 22 }, p80: { min: 100, max: 500, base: 250, step: 5, name: 'Fines size (P80)' }, feed: { min: 100, max: 450, base: 250, step: 5, name: 'Fines to flotation' }, head: { unit: '% ash', min: 12, max: 45, base: 25, step: 0.5, dp: 1, name: 'Ash in feed' } }, econ: { collector: 1.1, freight: 25, tc: 0, ashBase: 0.10, ashCut: 1.5 } }
  };
  const SP = [], RHO = [], VARS0 = JSON.parse(JSON.stringify(VARS)), ECON0 = { ...ECON }, CAP = s => s[0].toUpperCase() + s.slice(1);
  const DEPTH = v => v >= 300 ? 6 : v === 100 ? 4.2 : v === 40 ? 3.2 : +(6 * (v / 300) ** 0.31).toFixed(1);   // m, deeper for larger cells
  let O_ = null, id_ = '', G1 = 0, scale = 1;
  // Switches every setting to one mineral. Copper is the default. Objects are changed in place so that callers keep their references.
  function use(id) {
    if (!Object.hasOwn(ORES, id)) id = 'copper'; if (id === id_) return O_;
    const o = O_ = ORES[id]; id_ = id; o.id = id;
    for (const k in VARS) { const v = o.vars[k] || {}; for (const p in VARS0[k]) VARS[k][p] = p in v ? v[p] : VARS0[k][p]; }
    for (const k in ECON) delete ECON[k]; Object.assign(ECON, ECON0, o.econ, { price: o.price.base * o.price.k }); if (o.tsol) ECON.tsol = o.tsol[2];
    ['R', 'S', 'C', 'RC'].forEach((k, i) => { BANKS[k].v = o.v[i]; BANKS[k].z = DEPTH(o.v[i]); BANKS[k].sol = i < 2 ? null : o.coal ? 0.06 : [0.22, 0.18][i - 2]; });
    RHO.splice(0, 4, o.rho[0], o.coal ? 1.6 : 1 / (0.25 / o.rho[0] + 0.75 / o.rho[2]), o.rho[1], o.rho[2]);
    SP.splice(0, 4, o.coal ? 'Clean coal' : 'Liberated ' + o.mineral, 'Middlings', o.junk, o.coal ? 'Shale and clay' : 'Gangue');
    G1 = o.G1 || o.G * 0.25; scale = o.coal ? 1 : 0.346 / o.G;
    if (!o.eScale) { o.eScale = 40; if (id !== 'copper') { const r = run(base(), o.circ || 'rscc').energy.perCu; o.eScale = r * 40 / 3259; } }
    return O_;
  }
  const withOre = (id, f) => { const was = id_; use(id); try { return f(O_); } finally { use(was); } };
  const headOf = x => O_.coal ? 1 - x.head / 100 : x.head / O_.gr.k;              // mass fraction from the slider value
  const shown = g => (O_.coal ? 1 - g : g) * O_.gr.k, unshown = v => O_.coal ? 1 - v / 100 : v / O_.gr.k;
  const show = (g, dp = O_.gr.dp) => shown(g).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + O_.gr.u;

  const vol = m => m[0] / RHO[0] + m[1] / RHO[1] + m[2] / RHO[2] + m[3] / RHO[3];

  // Morrell size-reduction energy, kWh/t: W = 4 Mi (x2^f(x2) - x1^f(x1)), f(x) = -(0.295 + x/1e6), sizes in um
  const morrell = (Mi, x2, x1) => 4 * Mi * (x2 ** -(0.295 + x2 / 1e6) - x1 ** -(0.295 + x1 / 1e6));
  function comminution(p80, e = ECON) {
    if (O_.coal) return { primary: 10 * 11.4 * (1 / Math.sqrt(5e4) - 1 / Math.sqrt(3e5)), pebble: 0, coarse: 0, fine: 0, sag: 0, ball: 0, total: 10 * 11.4 * (1 / Math.sqrt(5e4) - 1 / Math.sqrt(3e5)) };   // Bond, 300 mm to 50 mm
    const p = PLANT, Sc = 55 * (p.rom * p.sagFeed) ** -0.2;
    const primary = p.K2 * Sc * morrell(e.Mic, p.sagFeed, p.rom), pebble = p.K2 * morrell(e.Mic, p.pebP, p.pebF) * p.pebble;
    const coarse = p.K1 * morrell(e.Mia, 750, p.sagFeed), fine = morrell(e.Mib, p80, 750), sag = p.K1 * morrell(e.Mia, p.transfer, p.sagFeed);
    return { primary, pebble, coarse, fine, sag, ball: coarse + fine - sag, total: primary + pebble + coarse + fine };
  }
  // Blower shaft power, kW, for Q m3/s at inlet conditions raised by dp kPa: adiabatic compression of air
  const blow = (Q, dp, p1 = 101.3) => 1.4 / 0.4 * p1 * Q * ((1 + dp / p1) ** (0.4 / 1.4) - 1) / DUTY.blower;
  const pump = (s, head) => (s.t + s.w) / 3.6 * 9.81 * head / 1000 / DUTY.pump / DUTY.motor;

  function feedOf(x) {
    const s = x.p80 / O_.lib[0], u = O_.coal ? x.head / 25 : 1;
    const locked = (O_.lib[1] + 0.03 * s * (O_.coal ? 0.3 : 1)) * u, mid = Math.min(0.5, O_.lib[2] * s ** (O_.coal ? 0.6 : 1.3) * u), lib = 1 - locked - mid;
    const cu = headOf(x), m = [cu * lib / O_.G, cu * mid / G1, O_.cf, 0];
    m[3] = 1 - m[0] - m[1] - m[2];
    return { m, g: [O_.G, G1, 0, cu * locked / m[3]], lib, mid, locked };
  }

  function floatability(x, flat) {
    const hill = (c, h, n) => c ** n / (h ** n + c ** n);
    const c = x.collector / O_.cs, k = O_.P, z = O_.size || (id_ === 'copper' ? [38, 260] : [25, 220]);
    const cp = hill(c, 9, 1.6) / (1 + Math.exp((x.ph - O_.ph[0]) * 2.5));
    const py = O_.ph[1] ? hill(c, 42, 1.8) * (0.05 + 0.95 / (1 + Math.exp((x.ph - O_.ph[1]) * 1.9))) : 1;
    const size = flat ? 1 : 1 / (1 + (z[0] / x.p80) ** 3) / (1 + (x.p80 / z[1]) ** 4);
    return [k[0] * cp * size, k[1] * cp * size, k[2] * py, k[3] * (1 + c / 40)];
  }

  function hydro(x, a = 1, f = 1) {
    const jg = x.jg * a, hf = x.froth * f;
    const d32 = (0.9 + 1.9 * Math.exp(-x.frother / 6)) * (0.62 + 0.36 * jg);
    const sb = 6 * (jg / 100) / (d32 / 1000);
    const beta = 0.034 * (1 + 0.5 * Math.exp(-x.frother / 5)) * (1 + (x.collector / O_.cs / 120) ** 2);
    const rf = Math.exp(-beta * hf / jg) / (1 + Math.exp((jg - 2.6) * 4));
    const boil = 1 / (1 + Math.exp((2.45 - jg) * 4));               // froth surface breaks up at high air
    const rw = Math.min(0.3, (1 + 2 * boil) * 0.05 * (jg / 1.4) ** 1.3 * (16 / hf) ** 0.7 * (0.55 + 0.45 * x.frother / 12));
    const ent = 1.0 * Math.exp(-x.p80 / (O_.ent || 95));
    return { jg, hf, d32, sb, rf, rw, ent };
  }

  // One bank of perfectly mixed cells. m: solids by component t/h, w: water t/h
  function bank(m, w, b, P, h) {
    const left = [1, 1, 1, 1], e1 = h.ent * h.rw; let wl = 1, tau = 0;
    for (let i = 0; i < b.n; i++) {
      const q = (m[0] * left[0] / RHO[0] + m[1] * left[1] / RHO[1] + m[2] * left[2] / RHO[2] + m[3] * left[3] / RHO[3] + w * wl) / 60;   // m3/min
      const tc = Math.min(60, b.v * 0.85 / Math.max(q, 1e-9)); tau += tc;
      for (let j = 0; j < 4; j++) {
        const e = j === 3 ? e1 : e1 * 0.6, kt = P[j] * h.sb * 60 * tc * h.rf * (1 - h.rw);
        left[j] *= (1 - h.rw) / (kt + (1 - h.rw) + e);                // 1 - R, collection plus entrainment
      }
      wl *= 1 - h.rw;
    }
    return { frac: [1 - left[0], 1 - left[1], 1 - left[2], 1 - left[3], 1 - wl], tau };
  }

  const tot = m => m.reduce((p, c) => p + c, 0);
  const cuOf = (m, g) => m.reduce((p, c, i) => p + c * g[i], 0);

  // econ.adj lets one part of the plant be changed on its own. Multipliers on the rate constant (kf), froth recovery (rf),
  // bubble size (d32), entrainment (ent), rougher cell volume (vol) and ore hardness (W); rougher cells, feed solids, pump lift (m) and efficiency as values.
  function run(x, circuit = 'rscc', econ = ECON) {
    const A = econ.adj || {}, BK = A.cells || A.vol ? { ...BANKS, R: { ...BANKS.R, n: A.cells || BANKS.R.n, v: BANKS.R.v * (A.vol || 1) } } : BANKS, sol = A.sol ? A.sol * (O_.sol || FEED_SOLIDS) / FEED_SOLIDS : O_.sol || FEED_SOLIDS;
    if (A.W) econ = { ...econ, Mia: econ.Mia * A.W, Mib: econ.Mib * A.W, Mic: econ.Mic * A.W };
    const F = feedOf(x), P = floatability(x).map(v => v * (A.kf || 1)), C = CIRCUITS[circuit], O = C.order, n = O.length;
    const fresh = F.m.map(v => v * x.feed); fresh.push(x.feed * (1 - sol) / sol);   // 4 solids + water
    const h = O.map(k => { const q = hydro(x, BANKS[k].a, BANKS[k].f); if (A.d32) { q.d32 *= A.d32; q.sb /= A.d32; } if (A.rf) q.rf = Math.min(1, q.rf * A.rf); if (A.ent) q.ent = Math.min(1, q.ent * A.ent); return q; });
    const ci = O.map(k => O.indexOf(C.to[k].c)), ti = O.map(k => O.indexOf(C.to[k].t));
    let into = O.map((k, i) => i ? [0, 0, 0, 0, 0] : fresh.slice()), dil = O.map(() => 0), it = 0, err = 1, last = 1, damp = 1;
    // Exact bank feeds for given split fractions: a linear solve for solids, then water with dilution where a bank needs it
    const balance = sp => {
      const next = O.map(() => [0, 0, 0, 0, 0]);
      for (let j = 0; j < 4; j++) {
        const A = O.map((k, i) => { const row = Array(n + 1).fill(0); row[i] = 1; row[n] = i ? 0 : fresh[j]; return row; });
        for (let i = 0; i < n; i++) { const f = sp[i].frac[j]; if (ci[i] >= 0) A[ci[i]][i] -= f; if (ti[i] >= 0) A[ti[i]][i] -= 1 - f; }
        for (let i = 0; i < n; i++) for (let q = 0; q < n; q++) if (q !== i && A[q][i]) { const z = A[q][i] / A[i][i]; for (let c = i; c <= n; c++) A[q][c] -= z * A[i][c]; }
        for (let i = 0; i < n; i++) next[i][j] = A[i][n] / A[i][i];
      }
      const need = O.map((k, i) => { const u = BANKS[k].sol; return u ? (next[i][0] + next[i][1] + next[i][2] + next[i][3]) * (1 - u) / u : 0; });
      const w = into.map(v => v[4]);
      for (let q = 0, e = 1; q < 2000 && e > 1e-10; q++) {
        e = 0;
        for (let i = 0; i < n; i++) {
          let v = i ? 0 : fresh[4];
          for (let p = 0; p < n; p++) { const f = sp[p].frac[4]; if (ci[p] === i) v += w[p] * f; if (ti[p] === i) v += w[p] * (1 - f); }
          dil[i] = Math.max(0, need[i] - v); v += dil[i]; e = Math.max(e, Math.abs(v - w[i]) / x.feed); w[i] = v;
        }
      }
      w.forEach((v, i) => next[i][4] = v);
      return next;
    };
    // Residence time depends on flow, so repeat with damping that tightens whenever the error stops falling
    let sp;
    for (; it < 200 && err > 1e-8; it++) {
      sp = O.map((k, i) => bank(into[i], into[i][4], BK[k], P, h[i]));
      const next = balance(sp); err = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const d = next[i][j] - into[i][j]; err = Math.max(err, Math.abs(d) / x.feed); into[i][j] += damp * d; }
      if (it > 2 && err > 0.6 * last) damp = Math.max(0.15, damp * 0.75);
      last = err;
    }
    into = balance(sp);
    const st = v => { const m = v.slice(0, 4), t = tot(m), c = cuOf(m, F.g), w = v[4]; return { m, t, w, cuT: c, cu: t ? c / t : 0, sol: t + w ? t / (t + w) : 0, q: vol(m) + w, rho: (t + w) / (vol(m) + w || 1) }; };
    const con5 = [0, 0, 0, 0, 0], tail5 = [0, 0, 0, 0, 0], banks = {};
    O.forEach((k, i) => {
      const s = sp[i], c = into[i].map((v, j) => v * s.frac[j]), t = into[i].map((v, j) => v - c[j]);
      banks[k] = { feed: st(into[i]), con: st(c), tail: st(t), dil: dil[i], tau: s.tau, h: h[i] };
      if (C.to[k].c === 'con') c.forEach((v, j) => con5[j] += v); if (C.to[k].t === 'tail') t.forEach((v, j) => tail5[j] += v);
    });
    const feed = st(fresh), con = st(con5), tail = st(tail5), dilution = dil.reduce((p, c) => p + c, 0);
    const recovery = con.cuT / feed.cuT, grade = con.cu, pull = con.t / feed.t;

    // Power draw, kW. Mill and impeller powers are at the shaft, so motor losses are added.
    const g = comminution(x.p80, econ), mo = DUTY.motor;
    const raw = O_.coal ? x.feed / O_.raw : x.feed;
    const kw = { crushing: (g.primary + g.pebble) * raw / mo, sag: g.sag * x.feed / mo, ball: g.ball * x.feed / mo, agitation: 0, air: 0, pumping: 0 };
    let floatPump = 0;
    O.forEach((k, i) => {
      const b = BK[k], air = h[i].jg / 100 * b.v / b.z * b.n;                                    // m3/s
      kw.agitation += b.kw * b.v * b.n / mo;
      kw.air += blow(air, banks[k].feed.rho * 9.81 * b.z * 0.85 + DUTY.airLoss) / mo;
      // Pumped: every concentrate, plus cleaner-stage tailings that return upstream
      for (const s of [banks[k].con, ...(k === 'C' || k === 'RC' ? [banks[k].tail] : [])]) floatPump += pump(s, A.lift || DUTY.head) * (A.eff ? DUTY.pump / A.eff : 1);
    });
    const plant = concentrator(x, econ, feed, con, tail, dilution);
    plant.kw = { cr: g.primary * raw / mo, pc: g.pebble * x.feed / mo, sag: kw.sag, bm: kw.ball, cy: O_.coal ? 0 : pump(plant.s.cycFeed, PLANT.heads.cyclone), sc: 0, dm: O_.coal ? pump({ t: plant.s.coarse.t, w: plant.s.coarse.t * 4 }, PLANT.heads.cyclone) : 0, fl: kw.agitation + kw.air + floatPump,
                 td: pump(plant.s.under, PLANT.heads.tailings) + pump(plant.s.ret, PLANT.heads.ret), pw: pump(plant.s.process, PLANT.heads.process) };
    kw.pumping = floatPump + plant.kw.cy + plant.kw.dm + plant.kw.td + plant.kw.pw;
    const kwT = Object.values(kw).reduce((a, b) => a + b, 0);
    const energy = { kw, total: kwT, perOre: kwT / raw, perCu: O_.coal ? kwT / (con.t + plant.s.clean.t) : con.cuT ? kwT / con.cuT : 0, comminution: g };

    // Net smelter return less operating costs that depend on the variables, $/t ore
    const pay = Math.max(0, Math.min(grade * econ.payable, grade - econ.minDeduct));
    const nsr = pull * (O_.coal ? econ.price * Math.max(0, 1 - econ.ashCut * (1 - grade - econ.ashBase)) - econ.freight : pay * (econ.price - econ.rc) - econ.tc - econ.freight);
    const cost = {
      reagents: x.collector / 1000 * econ.collector + x.frother * (feed.w + dilution) / x.feed / 1000 * econ.frother
                + econ.lime * 0.25 * Math.exp((x.ph - 8) * 0.75),
      energy: (O_.coal ? (plant.kw.fl + plant.kw.td) / x.feed : energy.perOre) * econ.power
    };
    const dif = (a, b) => Math.abs(a - b) / a;
    return { recovery, grade, pull, enrich: grade / headOf(x), feed, con, tail, banks, dilution, plant, energy, nsr, cost,
             margin: nsr - cost.reagents - cost.energy, F, P,
             pyrite: con.t ? con.m[2] / con.t : 0, gangue: con.t ? con.m[3] / con.t : 0, iterations: it, residual: err,
             closure: { solids: dif(feed.t, con.t + tail.t), water: dif(feed.w + dilution, con.w + tail.w), copper: dif(feed.cuT, con.cuT + tail.cuT) } };
  }

  // Solids, water and copper around every unit from the pit to the dam. All water that is not lost is reused.
  function concentrator(x, e, feed, con, tail, dilution) {
    const p = e.adj && e.adj.load ? { ...PLANT, load: e.adj.load } : PLANT, F = x.feed, cu = headOf(x), S = (t, sol, c = cu) => ({ t, w: t * (1 - sol) / sol, cuT: t * c }), W = w => ({ t: 0, w, cuT: 0 }), at = (a, sol) => ({ t: a.t, w: Math.min(a.w, a.t * (1 - sol) / sol), cuT: a.cuT });
    if (O_.coal) return colliery(x, e, feed, con, tail, dilution, S, W, at);
    const s = { ore: S(F, 1 - p.moisture) };
    s.pebbles = S(F * p.pebble, 1 - p.moisture); s.sagOut = S(F, p.sagSol); s.sagWater = W(s.sagOut.w - s.ore.w);
    s.cycUnder = S(F * p.load, p.under); s.millOut = S(F * p.load, p.millSol); s.millWater = W(s.millOut.w - s.cycUnder.w);
    s.over = { t: feed.t, w: feed.w, cuT: feed.cuT }; s.sump = W(s.over.w + s.cycUnder.w - s.sagOut.w - s.millOut.w);
    s.cycFeed = { t: F * (1 + p.load), w: s.over.w + s.cycUnder.w, cuT: F * (1 + p.load) * cu };
    s.dilution = W(dilution); s.con = { t: con.t, w: con.w, cuT: con.cuT }; s.tail = { t: tail.t, w: tail.w, cuT: tail.cuT };
    s.conUnder = at(s.con, p.conThick); s.conOver = W(s.con.w - s.conUnder.w); s.cake = at(s.conUnder, 1 - p.cake); s.filtrate = W(s.conUnder.w - s.cake.w);
    s.under = at(s.tail, e.tsol); s.tailOver = W(s.tail.w - s.under.w); s.ret = W(s.under.w * e.ret); s.dam = { t: tail.t, w: s.under.w - s.ret.w, cuT: tail.cuT };
    s.process = W(s.sagWater.w + s.millWater.w + s.sump.w + dilution); s.makeup = W(s.process.w - s.conOver.w - s.filtrate.w - s.tailOver.w - s.ret.w);
    const U = [
      ['cr', 'Primary crusher', [['Ore from the pit', s.ore]], [['Crushed ore', s.ore]]],
      ['sag', 'SAG mill', [['Crushed ore', s.ore], ['Crushed pebbles', s.pebbles], ['Water', s.sagWater]], [['Slurry to cyclones', s.sagOut], ['Pebbles', s.pebbles]]],
      ['pc', 'Pebble crusher', [['Pebbles', s.pebbles]], [['Crushed pebbles', s.pebbles]]],
      ['cy', 'Cyclones', [['SAG mill slurry', s.sagOut], ['Ball mill discharge', s.millOut], ['Sump water', s.sump]], [['Overflow to flotation', s.over], ['Underflow to ball mill', s.cycUnder]]],
      ['bm', 'Ball mill', [['Cyclone underflow', s.cycUnder], ['Water', s.millWater]], [['Mill discharge', s.millOut]]],
      ['fl', 'Flotation', [['Cyclone overflow', s.over], ['Dilution water', s.dilution]], [['Concentrate', s.con], ['Tailings', s.tail]]],
      ['ct', 'Concentrate thickener', [['Concentrate', s.con]], [['Thickened concentrate', s.conUnder], ['Water recovered', s.conOver]]],
      ['fi', 'Filter', [['Thickened concentrate', s.conUnder]], [['Filter cake to smelter', s.cake], ['Water recovered', s.filtrate]]],
      ['tt', 'Tailings thickener', [['Flotation tailings', s.tail]], [['Thickened tailings', s.under], ['Water recovered', s.tailOver]]],
      ['td', 'Tailings dam', [['Thickened tailings', s.under]], [['Stored solids with held or lost water', s.dam], ['Water returned', s.ret]]],
      ['pw', 'Process water tank', [['Make-up water', s.makeup], ['Tailings thickener', s.tailOver], ['Dam return', s.ret], ['Concentrate thickener', s.conOver], ['Filter', s.filtrate]], [['SAG mill', s.sagWater], ['Ball mill', s.millWater], ['Cyclone sump', s.sump], ['Flotation dilution', s.dilution]]]
    ].map(([id, name, i, o]) => ({ id, name, in: i, out: o }));
    return close(s, U, F, cu);
  }
  function close(s, U, F, cu) {
    const sum = (a, k) => a.reduce((q, [, v]) => q + v[k], 0), out = [s.cake, s.dam, ...(s.clean ? [s.clean, s.reject] : [])], gap = k => Math.abs(s.ore[k] + (k === 'w' ? s.makeup.w : 0) - out.reduce((q, v) => q + v[k], 0));
    const closure = Math.max(...U.flatMap(u => ['t', 'w', 'cuT'].map(k => Math.abs(sum(u.in, k) - sum(u.out, k)) / (F * (k === 'cuT' ? cu : 1)))),
      gap('t') / F, gap('w') / F, gap('cuT') / s.ore.cuT);
    return { s, units: U, closure, makeup: s.makeup.w / F, reuse: 1 - s.makeup.w / s.process.w };
  }

  // Coal preparation plant: only the fines are floated. Coarse coal goes to a dense-medium cyclone set to 10% ash and 92% combustible recovery.
  function colliery(x, e, feed, con, tail, dilution, S, W, at) {
    const F = x.feed, cu = headOf(x), R = F / O_.raw, s = { ore: S(R, 0.94) }, ct = (R - F) * cu * 0.92 / 0.9;
    s.coarse = S(R - F, 0.93); s.over = { t: feed.t, w: feed.w, cuT: feed.cuT }; s.sump = W(s.over.w + s.coarse.w - s.ore.w);
    s.clean = { ...S(ct, 0.92), cuT: ct * 0.9 }; s.reject = { ...S(R - F - ct, 0.88), cuT: s.coarse.cuT - ct * 0.9 }; s.rinse = W(s.clean.w + s.reject.w - s.coarse.w);
    s.dilution = W(dilution); s.con = { t: con.t, w: con.w, cuT: con.cuT }; s.tail = { t: tail.t, w: tail.w, cuT: tail.cuT };
    s.conUnder = at(s.con, 0.35); s.conOver = W(s.con.w - s.conUnder.w); s.cake = at(s.conUnder, 0.78); s.filtrate = W(s.conUnder.w - s.cake.w);
    s.under = at(s.tail, e.tsol); s.tailOver = W(s.tail.w - s.under.w); s.ret = W(s.under.w * e.ret); s.dam = { t: tail.t, w: s.under.w - s.ret.w, cuT: tail.cuT };
    s.process = W(s.sump.w + s.rinse.w + dilution); s.makeup = W(s.process.w - s.conOver.w - s.filtrate.w - s.tailOver.w - s.ret.w); s.sagWater = s.sump; s.millWater = s.rinse;
    const U = [
      ['cr', 'Crusher', [['Raw coal', s.ore]], [['Crushed coal', s.ore]]],
      ['sc', 'Desliming screen', [['Crushed coal', s.ore], ['Water', s.sump]], [['Fines to flotation', s.over], ['Coarse coal', s.coarse]]],
      ['dm', 'Dense-medium cyclone', [['Coarse coal', s.coarse], ['Rinse water', s.rinse]], [['Coarse clean coal', s.clean], ['Rejects', s.reject]]],
      ['fl', 'Flotation', [['Fines', s.over], ['Dilution water', s.dilution]], [['Fine clean coal', s.con], ['Tailings', s.tail]]],
      ['ct', 'Froth thickener', [['Fine clean coal', s.con]], [['Thickened clean coal', s.conUnder], ['Water recovered', s.conOver]]],
      ['fi', 'Filter', [['Thickened clean coal', s.conUnder]], [['Fine clean coal to stockpile', s.cake], ['Water recovered', s.filtrate]]],
      ['tt', 'Tailings thickener', [['Flotation tailings', s.tail]], [['Thickened tailings', s.under], ['Water recovered', s.tailOver]]],
      ['td', 'Tailings dam', [['Thickened tailings', s.under]], [['Stored solids with held or lost water', s.dam], ['Water returned', s.ret]]],
      ['pw', 'Process water tank', [['Make-up water', s.makeup], ['Tailings thickener', s.tailOver], ['Dam return', s.ret], ['Froth thickener', s.conOver], ['Filter', s.filtrate]], [['Desliming screen', s.sump], ['Dense-medium rinse', s.rinse], ['Flotation dilution', s.dilution]]]
    ].map(([id, name, i, o]) => ({ id, name, in: i, out: o }));
    return close(s, U, R, cu);
  }

  // Low-discrepancy sample of the operating window
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const PR = [2, 3, 5, 7, 11, 13];
  function sample(x, circuit, econ, n, keys = OPER) {
    const pts = [];
    for (let i = 1; i <= n; i++) {
      const y = { ...x };
      keys.forEach((k, j) => { const v = VARS[k]; y[k] = v.min + (v.max - v.min) * halton(i + 20, PR[j]); });
      const r = run(y, circuit, econ); pts.push({ x: y, recovery: r.recovery, grade: r.grade, margin: r.margin, perCu: r.energy.perCu });
    }
    return pts;
  }
  function front(pts) {
    let best = -1; return pts.slice().sort((a, b) => b.recovery - a.recovery).filter(p => p.grade > best ? (best = p.grade, true) : false);
  }

  // Pattern search from several starts, then moves in all variables at once.
  // goal: { by: 'margin' | 'energy' | 'recovery', grade: minimum, recovery: minimum }
  const GOALS = {
    margin:   { name: 'Highest margin', f: r => r.margin },
    energy:   { name: 'Lowest energy per unit of product', f: r => -r.energy.perCu / O_.eScale },
    recovery: { name: 'Highest recovery', f: r => r.recovery * 100 }
  };
  function optimise(x, circuit, econ, goal, keys = OPER) {
    const g = GOALS[goal.by].f, value = r => g(r) - (Math.max(0, goal.grade + 0.001 / scale - r.grade) * scale + Math.max(0, goal.recovery + 0.001 - r.recovery)) * 3000;
    const snap = y => { for (const k of keys) { const s = VARS[k].step; y[k] = +Math.min(VARS[k].max, Math.max(VARS[k].min, Math.round(y[k] / s) * s)).toFixed(2); } return y; };
    const score = y => value(run(y, circuit, econ)), mid = { ...x };
    for (const k of keys) mid[k] = VARS[k].base;
    const cand = [x, mid];
    for (let i = 1; i <= 80; i++) { const y = { ...x }; keys.forEach((k, j) => y[k] = VARS[k].min + (VARS[k].max - VARS[k].min) * halton(i + 20, PR[j])); cand.push(y); }
    const starts = cand.map(y => [score(y), y]).sort((a, b) => b[0] - a[0]).slice(0, 3);
    let best = null, bs = -Infinity;
    for (let [c, y] of starts) {
      for (let h = 0.16; h > 0.01;) {
        let moved = false;
        for (const k of keys) for (const d of [1, -1]) {
          const v = VARS[k], z = { ...y, [k]: Math.min(v.max, Math.max(v.min, y[k] + d * h * (v.max - v.min))) }, q = score(z);
          if (q > c + 1e-6) { y = z; c = q; moved = true; }
        }
        if (!moved) h /= 2;
      }
      if (c > bs) { bs = c; best = y; }
    }
    // Limits form ridges that single-variable moves cannot follow. Reuse the last useful direction to run along them.
    let dir = null;
    for (let i = 1, h = 0.12; i <= 500; i++) {
      const v = dir || keys.map((k, j) => (halton(i, PR[j]) - 0.5) * 2 * h), z = { ...best };
      keys.forEach((k, j) => { const r = VARS[k]; z[k] = Math.min(r.max, Math.max(r.min, best[k] + v[j] * (r.max - r.min))); });
      const q = score(z); if (q > bs + 1e-7) { best = z; bs = q; dir = v; h = Math.min(0.15, h * 1.15); } else { dir = null; h = Math.max(0.006, h * 0.985); }
    }
    // Round to settings an operator can enter, then polish on that grid
    best = snap(best); bs = score(best);
    for (let moved = true, n = 0; moved && n < 30; n++) {
      moved = false;
      const mv = []; keys.forEach((k, a) => { for (const d of [1, -1]) { mv.push([[k, d]]); for (const l of keys.slice(a + 1)) for (const e of [1, -1]) mv.push([[k, d], [l, e]]); } });
      for (const m of mv) { const z = { ...best }; for (const [k, d] of m) z[k] += d * VARS[k].step; snap(z); const q = score(z); if (q > bs + 1e-7) { best = z; bs = q; moved = true; } }
    }
    const r = run(best, circuit, econ);
    return { x: best, r, feasible: r.grade >= goal.grade && r.recovery >= goal.recovery };
  }

  // Batch kinetics: for a given k, R-infinity follows by linear least squares
  const KIN = {
    first:   { name: 'First order', f: (k, t) => 1 - Math.exp(-k * t) },
    klimpel: { name: 'Klimpel', f: (k, t) => t ? 1 - (1 - Math.exp(-k * t)) / (k * t) : 0 },
    second:  { name: 'Second order', f: (k, t) => k * t / (1 + k * t) }
  };
  function fit(data, id) {
    const f = KIN[id].f, d = data.filter(p => p.t > 0 && isFinite(p.r));
    const at = k => {
      let a = 0, b = 0; for (const p of d) { const v = f(k, p.t); a += v * p.r; b += v * v; }
      const R = Math.min(1, Math.max(0, a / b)); let s = 0; for (const p of d) s += (p.r - R * f(k, p.t)) ** 2;
      return { R, k, sse: s };
    };
    let best = null; for (let l = -2; l <= 1.7; l += 0.02) { const q = at(10 ** l); if (!best || q.sse < best.sse) best = q; }
    for (let h = 0.02; h > 1e-6; h /= 2) for (const s of [h, -h]) { const q = at(best.k * 10 ** s); if (q.sse < best.sse) best = q; }
    const mean = d.reduce((p, c) => p + c.r, 0) / d.length, sst = d.reduce((p, c) => p + (c.r - mean) ** 2, 0);
    return { id, R: best.R, k: best.k, rmse: Math.sqrt(best.sse / d.length), r2: sst ? 1 - best.sse / sst : 0, f: t => best.R * f(best.k, t) };
  }
  // Batch test on this feed, lab cell at Sb 45 1/s and froth recovery 0.75
  function batch(x, times) {
    const F = feedOf(x), P = floatability(x);
    return times.map(t => ({ t, r: [0, 1].reduce((s, j) => s + [F.lib, F.mid][j] * (1 - Math.exp(-P[j] * 45 * 60 * 0.75 * t)), 0) + F.locked * 0.02 }));
  }
  use('copper');
  return { ORES, use, withOre, ore: () => O_, show, shown, unshown, headOf, GOALS, DUTY, PLANT, RHO, morrell, comminution, blow, FEED_SOLIDS, VARS, OPER, BANKS, CIRCUITS, ECON, SP, base, run, hydro, sample, front, optimise, fit, batch, KIN, feedOf, floatability };
})();
if (typeof module !== 'undefined') module.exports = Model;
