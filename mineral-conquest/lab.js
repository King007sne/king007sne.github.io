/* Problem lab logic without any page code, so it can be tested in Node.
   Lab.LINK: how a problem's figures change the circuit model. Lab.table: reading and matching imported tables. */
const Lab = (() => {
  const M = Model, B = M.base(), VB = Object.fromEntries(Object.keys(B).map(k => [k, B[k]])); let ore = 'copper';
  const rat = (v, o, k) => v[k] / o[k];
  // Each link returns {x: model settings, adj: changes to one part, econ: prices}. `from` gives the reference case where it is not simply the original figures.
  const cells = (v, o) => Math.max(1, Math.round(6 * v / o)), W = (v, o) => rat(v, o, 'W');
  const LINK = {
    lime: ['The final pH becomes the pulp pH.', 'fl', v => ({ x: { ph: v.b0 } })],
    testtime: ['Flotation rates in the plant change in the same proportion as the rate constant.', 'fl', (v, o) => ({ adj: { kf: rat(v, o, 'k') } })],
    twoproduct: ['The feed assay becomes the head grade.', 'fl', v => ({ x: { head: v.f } })],
    ratio: ['The feed assay becomes the head grade.', 'fl', v => ({ x: { head: v.f } })],
    trust: ['The feed assay becomes the head grade.', 'fl', v => ({ x: { head: v.f } })],
    density: ['The solids content you calculate becomes the feed to flotation. Thinner pulp spends less time in the cells.', 'fl', v => ({ adj: { sol: M_sol(v) } })],
    pump: ['The total head and efficiency are used for every pump inside the flotation circuit.', 'fl', v => ({ adj: { lift: v.H + v.hf, eff: v.e / 100 } })],
    series: ['The number of rougher cells, their size and the flotation rate change in proportion.', 'fl', (v, o) => ({ adj: { cells: cells(v.K, o.K), vol: rat(v, o, 't'), kf: rat(v, o, 'k') } })],
    scaleup: ['A larger scale-up factor means slower flotation in the plant. Rougher cells change in proportion.', 'fl', (v, o) => ({ adj: { kf: o.kt / v.kt, cells: cells(v.K, o.K) } })],
    dropback: ['Froth recovery changes in proportion in every bank, up to 100%.', 'fl', (v, o) => ({ adj: { rf: rat(v, o, 'f') } })],
    collision: ['Flotation rates change in proportion to the collision probability.', 'fl', (v, o, f) => ({ adj: { kf: f(v) / f(o) } })],
    entrain: ['Entrainment of fine waste changes in proportion.', 'fl', (v, o) => ({ adj: { ent: rat(v, o, 'e') } })],
    klimpel: ['Flotation rates change in proportion to the rate constant.', 'fl', (v, o) => ({ adj: { kf: rat(v, o, 'k') } })],
    chain: ['Air rate is used directly. Floatability, bubble size, froth recovery, cell time and cell count change in proportion.', 'fl', (v, o) => ({ x: { jg: v.jg }, adj: { kf: rat(v, o, 'P'), d32: rat(v, o, 'd'), rf: rat(v, o, 'F'), vol: rat(v, o, 't'), cells: cells(v.K, o.K) } })],
    gas: ['The air rate, tube length over fill time, is used directly. Bubble size changes in proportion.', 'fl', (v, o) => ({ x: { jg: v.L / v.t }, adj: { d32: rat(v, o, 'd') } })],
    millgrind: ['The grind you calculate becomes the flotation feed size. Ore hardness and throughput change in proportion.', 'gr', (v, o, f) => ({ x: { p80: f(v), feed: B.feed * rat(v, o, 'F') }, adj: { W: W(v, o) } })],
    bondpower: ['The product size becomes the flotation feed size. Ore hardness and throughput change in proportion.', 'gr', (v, o) => ({ x: { p80: v.q, feed: B.feed * rat(v, o, 'F') }, adj: { W: W(v, o) } })],
    coarser: ['The comparison runs the plant at the present grind and at the proposed one.', 'gr', (v, o) => ({ x: { p80: v.a2, feed: v.F }, adj: { W: W(v, o) } }), (v, o) => ({ x: { p80: v.a1, feed: v.F }, adj: { W: W(v, o) } })],
    tailsloss: ['The copper price is used directly. Throughput changes in proportion.', 'fl', (v, o) => ({ x: { feed: B.feed * rat(v, o, 'F') }, econ: { price: v.P } })],
    dosing: ['The dose becomes the collector dosage and the feed becomes the throughput.', 'fl', v => ({ x: { collector: v.d, feed: v.F } })],
    circload: ['The fresh feed becomes the throughput. The recycle flows then follow from the model.', 'fl', v => ({ x: { feed: v.F } })],
    thickener: ['The comparison runs the plant at the present underflow and at the target.', 'tt', v => ({ econ: { tsol: v.a2 / 100 } }), v => ({ econ: { tsol: v.a1 / 100 } })],
    settle: ['The underflow solids are used for the tailings thickener. Settling rate changes the area, not the water balance.', 'tt', v => ({ econ: { tsol: v.u / 100 } })],
    celldown: ['The comparison runs the rougher with all cells and with one stopped.', 'fl', (v, o) => ({ adj: { cells: cells(v.K, o.K + 1) } }), () => ({ adj: { cells: 6 } })],
    order: ['Rougher cells and cell size follow the order. Throughput changes with the flow.', 'fl', (v, o, f) => ({ x: { feed: B.feed * rat(v, o, 'Q') }, adj: { cells: cells(Math.ceil(f(v) - 1e-9), Math.ceil(f(o) - 1e-9)), vol: rat(v, o, 'V') } })],
    cyclone: ['The circulating load is used in the grinding circuit. It changes the cyclone pumps and mill water, not the grind.', 'gr', (v, o, f) => ({ adj: { load: f(v) / 100 } })],
    nsr: ['Copper price, head grade and concentrate charges are used directly. Recovery and grade come from the model.', 'fl', v => ({ x: { head: v.f }, econ: { price: v.P, tc: v.c, freight: 0, rc: 0 } })],
    onechange: ['Every figure is a setting of the circuit.', 'fl', v => ({ x: { ...v } })],
    circuit: ['Every figure is a setting of the circuit.', 'fl', v => { const { price, power, ...x } = v; return { x, econ: { price: price * M.ORES[ore].price.k, power } }; }]
  };
  const NONE = {
    clean: 'It converts an assay to a mineral content. The circuit model works from the copper assay itself.',
    stokes: 'It covers bubbles far smaller than the 1 to 2 mm used in plant cells.',
    closed: 'Its stage recoveries are results of the circuit model, not settings.',
    angle: 'The model describes surface chemistry through collector dosage and pH, not contact angle.',
    young: 'The model describes surface chemistry through collector dosage and pH, not surface tensions.',
    critical: 'The model takes grinding energy from ore hardness and size, not from mill speed.',
    equal: 'The model uses one grind size for all minerals.',
    gy: 'Sampling error affects what you measure, not what the plant does.',
    lip: 'The model does not limit how much froth a lip can carry.'
  };
  const M_sol = v => (1 / 1000 - 1 / v.q) / (1 / 1000 - 1 / v.s);
  const LIM = { sol: [0.15, 0.55, 'Feed solids'], kf: [0.05, 20, 'Flotation rate'], rf: [0.02, 10, 'Froth recovery'], d32: [0.3, 4, 'Bubble size'], ent: [0.05, 10, 'Entrainment'], vol: [0.1, 5, 'Cell size'], cells: [1, 20, 'Rougher cells'], W: [0.3, 3, 'Ore hardness'], lift: [1, 100, 'Pump head'], eff: [0.1, 0.95, 'Pump efficiency'], load: [0.3, 8, 'Circulating load'], tsol: [0.4, 0.75, 'Underflow solids'], price: [0, 50000, 'Copper price'], tc: [-300, 500, 'Charges'], power: [0, 1, 'Electricity price'], freight: [0, 500, 'Freight'], rc: [-1000, 1000, 'Refining charge'] };
  // The problems are written for copper. For another mineral their changes are passed on in proportion to that plant's own settings.
  const MILL = ['millgrind', 'bondpower', 'coarser', 'cyclone'], coal = () => ore === 'coal', link = id => coal() && MILL.includes(id) ? null : LINK[id];
  const none = id => coal() && MILL.includes(id) ? 'A coal plant has no grinding mill or cyclone circuit, so this problem has nothing to change there.' : NONE[id] || '';
  const setOre = id => ore = Object.hasOwn(M.ORES, id) ? id : 'copper';
  function convert(ch) {
    const b = M.base(), o = M.ore(), x = {}, econ = {}, X = ch.x || {}, E = ch.econ || {};
    for (const k in X) x[k] = k === 'jg' || k === 'frother' ? X[k] : k === 'ph' || k === 'froth' ? b[k] + X[k] - VB[k] : k === 'head' && o.coal ? b[k] * VB[k] / X[k] : b[k] * X[k] / VB[k];
    if ('price' in E) econ.price = M.ECON.price * E.price / 11900; if ('power' in E) econ.power = E.power; if ('tsol' in E) econ.tsol = o.coal ? E.tsol * M.ECON.tsol / 0.58 : E.tsol;
    return { x, econ, adj: ch.adj };
  }
  // Runs the plant for one set of changes. `held` names anything kept at a model limit.
  function plant(ch, native) { return M.withOre(ore, o => {
    if (!native && ore !== 'copper') ch = convert(ch);
    const LM = { ...LIM, tsol: o.coal ? [0.2, 0.6, 'Underflow solids'] : LIM.tsol, price: [0, 50000 * o.price.k, 'Price'] }, held = [], cl = (v, a, b, n) => { if (!isFinite(v)) { held.push(n); return a; } if (v < a - 1e-9 || v > b + 1e-9) held.push(n); return Math.min(b, Math.max(a, v)); };
    const x = M.base(), adj = {}, econ = { ...M.ECON };
    for (const k in ch.x || {}) x[k] = cl(ch.x[k], M.VARS[k].min, M.VARS[k].max, M.VARS[k].name);
    for (const k in ch.adj || {}) adj[k] = cl(ch.adj[k], ...LM[k]); for (const k in ch.econ || {}) econ[k] = cl(ch.econ[k], ...LM[k]);
    return { r: M.run(x, o.circ || 'rscc', { ...econ, adj }), x, held };
  }); }
  function effect(q, v) { const l = link(q.id), nat = q.id === 'circuit'; if (!l) return null; const c = u => l[2](u, q.v, q.f), a = plant(l[3] ? l[3](v, q.v, q.f) : c(q.v), nat), b = plant(c(v), nat); return { a: a.r, b: b.r, x: b.x, held: [...new Set([...a.held, ...b.held])], say: l[0] + (ore === 'copper' || nat ? '' : ` The problem is written for copper, so its changes are passed to the ${M.ORES[ore].name.toLowerCase()} plant in proportion.`), unit: l[1], pair: !!l[3] }; }

  // The whole circuit as one more problem
  const SYM = { collector: 'D', jg: 'J_g', froth: 'H_f', frother: 'c_f', ph: '\\mathrm{pH}', p80: 'P_{80}', feed: 'F', head: 'f' };
  const whole = () => M.withOre(ore, o => { const V = M.VARS; return { id: 'circuit', topic: 'circuit', title: 'The whole flotation circuit', story: (o.coal ? 'A coal washery that cleans coarse coal in a dense-medium cyclone and floats the fines in one bank of cells.' : `A ${o.id === 'platinum' ? 'platinum' : o.metal} concentrator with rougher, scavenger, cleaner and recleaner banks.`) + ' Set the operating conditions and the model solves the whole plant.', ask: `How do recovery, ${o.coal ? 'ash' : 'grade'}, margin and energy respond?`, unit: '%', given: [], words: [], pic: ['flow', o.coal ? 'Fines' : 'Ore', o.coal ? 'Clean coal' : 'Concentrate', 'Tailings'], law: o.coal ? 'R = \\frac{C\\,(100 - c)}{F\\,(100 - f)}' : 'R = \\frac{C\\,c}{F\\,f}', steps: [],
    v: { ...M.base(), price: o.price.base, power: M.ECON.power }, f: v => plant(LINK.circuit[2](v), true).r.recovery * 100,
    x: [...Object.keys(V).map(k => [k, SYM[k], V[k].name.replace(/ \((Jg|P80)\)/, ''), V[k].unit, V[k].min, V[k].max, V[k].step]), ['price', 'p', o.coal ? 'Clean coal price' : o.id === 'platinum' ? 'Basket price' : o.name + ' price', '$' + o.price.u, o.price.min, o.price.max, o.price.step], ['power', 'p_e', 'Electricity price', '$/kWh', 0.03, 0.3, 0.01]], out: [rec(o), '%'] }; });
  const rec = o => o.coal ? 'Coal recovery' : o.id === 'platinum' ? 'PGM recovery' : o.name + ' recovery';
  // Plant results for the chosen mineral: name, unit, value, decimals
  const out = () => { const o = M.ORES[ore], c = o.coal, t = c ? 't raw coal' : 't ore'; return [[rec(o), '%', r => r.recovery * 100, 1], [c ? 'Clean coal ash' : 'Concentrate grade', c ? '%' : o.gr.u.trim(), r => (c ? 1 - r.grade : r.grade) * o.gr.k, o.gr.dp], ['Margin', c ? '$/t fines' : '$/t ore', r => r.margin, 2], ['Energy', 'kWh/' + t, r => r.energy.perOre, c ? 2 : 1], ['Make-up water', 'm³/' + t, r => r.plant.makeup, 2], [c ? 'Fine clean coal' : 'Concentrate', 't/h', r => r.con.t, 1]]; };

  // Is a figure usable in the equation? Returns a reason, or ''
  const whole_ = x => x[2].startsWith('Cells') || x[2] === 'Cells running';
  function refuse(x, v) { if (typeof v !== 'number' || !isFinite(v)) return 'is not a number'; if (v < 0) return 'is negative'; if (v === 0 && x[4] > 0) return 'is zero'; if (/^%/.test(x[3]) && v > 100) return 'is above 100%'; if (whole_(x) && !Number.isInteger(v)) return 'must be a whole number'; return ''; }
  const unusual = (x, v) => v < x[4] - 1e-9 || v > x[5] + 1e-9;

  // ---- tables. A cell is {v: number | string | null, pct: shown as a percentage in Excel, e: error text}
  function number(s, comma) {
    let t = String(s).trim().replace(/[\u00a0\u202f ]/g, '').replace(/[−–]/g, '-').replace(/^[$€£R]\s*(?=[\d.,-])/, ''), pct = /%$/.test(t); if (pct) t = t.slice(0, -1);
    if (comma) t = t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ''); else if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
    return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? { v: +t, text: pct } : null;
  }
  function parseText(src) {
    src = src.replace(/^\ufeff/, ''); const head = src.split(/\r?\n/).slice(0, 10).join('\n'), cnt = c => head.split(c).length - 1, sep = cnt('\t') ? '\t' : cnt(';') ? ';' : ',', rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < src.length; i++) { const c = src[i]; if (q) { if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"' && !cur) q = true; else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += c; }
    if (cur || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
    const comma = sep !== ',' && rows.some(r => r.some(c => /^\s*-?\d+,\d+\s*%?\s*$/.test(c))) && !rows.some(r => r.some(c => /^\s*-?\d+\.\d{1,2}\s*$/.test(c)));
    return rows.map(r => r.map(c => { const t = c.trim(); if (!t) return { v: null }; const k = number(t, comma); return k ? { v: k.v } : { v: t }; }));
  }
  const blank = c => !c || c.v === null || c.v === undefined || c.v === '';
  // Finds the heading row and returns {cols: [{name, i}], rows: [{n: row number in the file, c: cells}]}
  function table(grid) {
    const num = r => r.filter(c => !blank(c) && typeof c.v === 'number').length, txt = r => r.filter(c => !blank(c) && typeof c.v === 'string').length;
    let h = -1; for (let i = 0; i < Math.min(grid.length, 30); i++) if (txt(grid[i]) && txt(grid[i]) >= num(grid[i])) { let j = i + 1; while (j < grid.length && !grid[j].some(c => !blank(c))) j++; if (j < grid.length && num(grid[j])) { h = i; break; } }
    const w = grid.reduce((m, r) => Math.max(m, r.length), 0), rows = grid.map((c, i) => ({ n: i + 1, c })).slice(h + 1).filter(r => r.c.some(c => !blank(c)));
    const cols = Array.from({ length: w }, (_, i) => ({ i, name: h >= 0 && !blank(grid[h][i]) ? String(grid[h][i].v) : `Column ${letter(i)}` })).filter(c => rows.some(r => typeof r.c[c.i]?.v === 'number'));
    return { cols, rows };
  }
  const letter = i => (i > 25 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
  const norm = s => s.toLowerCase().replace(/[([].*?[)\]]/g, ' ').replace(/,.*$/, ' ').replace(/[^a-z0-9₀-₉∞θμµρφσγ]+/g, ' ').trim().split(' ').map(w => ({ conc: 'concentrate', tail: 'tailings', tails: 'tailings', grade: 'assay', dia: 'diameter', tonnage: 'throughput' })[w] || w).join(' ');
  // Best column for each input, by name, then symbol. Each column is used once.
  function match(xs, cols, plain) {
    const score = (x, c) => { const a = norm(c.name), b = norm(x[2]), s = norm(plain(x[1])), k = x[0].toLowerCase(); if (!a) return 0; if (a === b) return 10; if (c.name.trim() === plain(x[1])) return 9; if (a === s || a === k) return 8; const A = a.split(' '), Bw = b.split(' '), hit = Bw.filter(w => w.length > 2 && A.includes(w)).length; return hit === Bw.length ? 6 : hit && hit >= Bw.length / 2 ? 3 + hit / 10 : 0; };
    const all = []; xs.forEach((x, i) => cols.forEach(c => { const s = score(x, c); if (s) all.push([s, i, c.i]); })); all.sort((a, b) => b[0] - a[0]);
    const map = {}, used = new Set(); for (const [, i, c] of all) if (!(xs[i][0] in map) && !used.has(c)) { map[xs[i][0]] = c; used.add(c); }
    const m = cols.find(c => !used.has(c.i) && /\b(measured|actual|observed|plant result|lab result)\b/i.test(c.name)); return { map, measured: m ? m.i : -1 };
  }
  // 100 when a percentage column was typed as fractions, otherwise 1
  function factor(x, col, rows) { if (!/^%/.test(x[3]) || x[4] < 1.5) return 1; const v = rows.map(r => r.c[col]).filter(c => c && typeof c.v === 'number' && !c.pct).map(c => c.v); return v.length && v.every(a => a >= 0 && a <= 1) ? 100 : 1; }
  // Works through every row. map: input -> column, fac: input -> multiplier, cur: values for inputs with no column
  function compute(q, t, map, fac, cur, measured = -1) {
    const linked = !!link(q.id), out = [];
    for (const r of t.rows) {
      const v = { ...q.v, ...cur }, bad = [], odd = [];
      for (const x of q.x) { if (!(x[0] in map)) continue; const c = r.c[map[x[0]]]; if (c && c.e) { bad.push(`${x[2]} holds ${c.e}`); continue; } if (blank(c)) { bad.push(`${x[2]} is empty`); continue; }
        const val = typeof c.v === 'number' ? +(c.v * (c.pct && (/^%/.test(x[3]) || x[3] === 'points') ? 100 : 1) * (c.pct ? 1 : fac[x[0]] || 1)).toPrecision(14) : NaN, why = refuse(x, val); if (why) bad.push(`${x[2]} ${why}`); else { v[x[0]] = val; if (unusual(x, val)) odd.push(x[2]); } }
      const mc = measured >= 0 ? r.c[measured] : null, meas = mc && typeof mc.v === 'number' ? mc.v * (mc.pct && /^%/.test(q.out[1]) ? 100 : 1) : NaN;
      let y = NaN, e = null; if (!bad.length) { if (q.id === 'circuit' && odd.length) bad.push(`${odd.join(', ')} outside the model's range`); else { y = q.f(v); if (!isFinite(y) || y < 0) { y = NaN; bad.push('No physical answer for these figures'); } } }
      if (!bad.length && linked) { e = effect(q, v).b; }
      out.push({ n: r.n, v, y, e, odd, bad, meas });
    }
    const ok = out.filter(o => !o.bad.length), ys = ok.map(o => o.y), pr = ok.filter(o => isFinite(o.meas)), d = pr.map(o => o.y - o.meas);
    return { rows: out, ok, stats: ys.length ? { min: Math.min(...ys), max: Math.max(...ys), mean: ys.reduce((a, b) => a + b, 0) / ys.length } : null, fit: d.length ? { n: d.length, bias: d.reduce((a, b) => a + b, 0) / d.length, rmse: Math.sqrt(d.reduce((a, b) => a + b * b, 0) / d.length) } : null };
  }
  // Example rows: the present figures with two inputs stepped across their usual range
  function example(q, k = 8) { return Array.from({ length: k }, (_, i) => q.x.map((x, j) => { const p = j === 0 ? i / (k - 1) * 0.8 + 0.1 : j === 1 ? ((i * 3) % k) / (k - 1) * 0.6 + 0.2 : null; if (p === null) return q.v[x[0]]; return +(x[4] + Math.round(p * (x[5] - x[4]) / x[6]) * x[6]).toFixed(6); })); }
  return { LINK, NONE, link, none, setOre, out, whole, plant, effect, refuse, unusual, parseText, number, table, match, factor, compute, example, blank, letter };
})();
if (typeof module !== 'undefined') module.exports = Lab;
