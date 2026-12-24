/* Grinding energy worked out by several published methods for the same ore and duty, and the plant surveys they are tested on.
   Sizes: F80 in mm, T80 and P80 in µm. Energies in kWh/t of new feed. */
const Energy = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js'), W = (Mi, p, f) => f > p ? M.morrell(Mi, p, f) : 0, B = (wi, p, f) => f > p ? 10 * wi * (1 / Math.sqrt(p) - 1 / Math.sqrt(f)) : 0;
  // Hardness conversions, used only when the test itself was not entered
  const dwi = (ab, sg) => sg * 96.703 * ab ** -0.992, mia = ab => 390.87 * ab ** -0.81;
  // Mib from the Bond index. A Bond test closed at 150 µm is assumed, with a feed F80 of 2,250 µm and a product P80 of 114 µm
  const mib = bwi => { const p1 = 150, f = 2250, p = 114, g = (49.05 / (p1 ** 0.23 * (10 / Math.sqrt(p) - 10 / Math.sqrt(f)) * bwi)) ** (1 / 0.82), h = x => x ** -(0.295 + x / 1e6); return 18.18 / (p1 ** 0.295 * g * (h(p) - h(f))); };
  const abOf = Mia => (390.87 / Mia) ** (1 / 0.81);
  // SAG mill energy K F80^a DWi^b, fitted to the surveys below. The ball mill takes what is left of Morrell's total
  const FIT = { K: 1.676, a: 0.24, b: 0.36 };
  /* Each method: name, what it needs, source, and work(d) giving {sag, ball, peb, total}. sag and ball are null when the method gives only the total. */
  const pebble = d => d.peb > 0 ? d.peb * 1.19 * 55 * (52500 * 12000) ** -0.2 * W(7.2 * d.Mia / 19.4, 12000, 52500) : 0;
  const METHODS = {
    morrell: ['Morrell, total circuit', 'A×b and Bond ball index', 'gmg', d => { const f = d.F80 * 1000, pc = pebble(d); return { total: (d.peb > 0 ? 0.95 : 1) * W(d.Mia, 750, f) + W(d.Mib, d.P80, 750) + pc, peb: pc }; }],
    split: ['Morrell, split at the transfer size', 'A×b, Bond ball index and T80', 'mdpi', d => { const f = d.F80 * 1000, k = d.peb > 0 ? 0.95 : 1, t = d.T80, pc = pebble(d), sag = k * W(d.Mia, Math.max(t, 750), f) + W(d.Mib, t, 750); return { sag, ball: k * W(d.Mia, 750, t) + W(d.Mib, d.P80, Math.min(t, 750)), peb: pc }; }],
    fitted: ['Morrell, SAG share fitted here', 'A×b, density and Bond ball index', 'own', d => { const sag = FIT.K * d.F80 ** FIT.a * d.DWi ** FIT.b, total = METHODS.morrell[3](d).total, pc = pebble(d); return { sag, ball: Math.max(0, total - sag - pc), peb: pc }; }],
    bond: ['Bond, three stages', 'Crushing, rod and ball mill indices', 'omc', d => { const f = d.F80 * 1000; return d.CWi > 0 && d.RWi > 0 ? { total: B(d.CWi, 12700, f) + B(d.RWi, 2100, 12700) + B(d.BWi, d.P80, 2100) } : null; }],
    barratt: ['Barratt', 'Crushing, rod and ball mill indices, and T80', 'omc', d => { if (!(d.CWi > 0 && d.RWi > 0)) return null; const f = d.F80 * 1000; const all = 1.25 * (B(d.CWi, 12700, f) + B(d.RWi, 2100, 12700) + B(d.BWi, 110, 2100)), sag = all - B(d.BWi, 110, d.T80); return { sag, ball: B(d.BWi, d.P80, d.T80) }; }],
    spi: ['SPI and Bond, as in CEET', 'SAG power index and T80', 'omc', d => d.SPI > 0 ? { sag: 5.59 * (d.SPI / Math.sqrt(d.T80)) ** 0.55, ball: B(d.BWi, d.P80, d.T80) } : null],
    design: ['SAGDesign', 'SAGDesign mill turns and charge, and T80', 'omc', d => d.rev > 0 ? { sag: d.rev * (d.ms + 16000) / (447.3 * d.ms) + (d.T80 < 1700 ? B(d.BWi, d.T80, 1700) : -B(d.BWi, 1700, d.T80)), ball: B(d.BWi, d.P80, d.T80) } : null]
  };
  const full = d => ({ T80: 2000, peb: 0.2, SPI: 0, rev: 0, ms: 7000, CWi: 0, RWi: 0, ...d, DWi: d.DWi || dwi(d.Axb, d.SG), Mia: d.Mia || mia(d.Axb), Mib: d.Mib || mib(d.BWi) });
  function run(d0) { const d = full(d0), out = {}; for (const k in METHODS) { const r = METHODS[k][3](d); if (r) { if (r.total === undefined) r.total = r.sag + r.ball + (r.peb || 0); out[k] = r; } } return { d, out }; }
  // Measured surveys of SABC circuits: SAG mill, ball mill and total kWh/t
  const PLANTS = [
    ['Gruyere, Australia', 'Dec 2019', { t: 984, Axb: 56.7, SG: 2.59, BWi: 11.8, F80: 121, P80: 113, peb: 13 / 984 }, 11.9, 13.7, 25.7, 'gru'], ['Gruyere, Australia', 'Mar 2020', { t: 1272, Axb: 44.1, SG: 2.61, BWi: 13.2, F80: 117, P80: 136, peb: 149 / 1272 }, 10.0, 10.6, 20.8, 'gru'],
    ['Gruyere, Australia', 'Nov 2020', { t: 1082, Axb: 32.5, SG: 2.68, BWi: 16.2, F80: 76, P80: 108, peb: 158 / 1082 }, 12.3, 12.9, 25.4, 'gru'], ['Gruyere, Australia', 'Oct 2021', { t: 1191, Axb: 37.5, SG: 2.69, BWi: 16.7, F80: 101, P80: 139, peb: 188 / 1191 }, 10.5, 9.7, 20.4, 'gru'],
    ['Gruyere, Australia', 'Jun 2022', { t: 1138, Axb: 34.8, SG: 2.69, BWi: 17.1, F80: 83, P80: 120, peb: 173 / 1138 }, 11.3, 11.6, 23.1, 'gru'], ['Gruyere, Australia', 'Jun 2023', { t: 1286, Axb: 37.1, SG: 2.70, BWi: 18.7, F80: 98, P80: 153, peb: 298 / 1286 }, 11.0, 10.4, 21.8, 'gru'],
    ['Cadia, Australia', '2008, open pit', { t: 2308, Axb: 33, SG: 2.7, BWi: 17.5, F80: 110, P80: 175 }, 8.1, 8.5, 16.6, 'cad'], ['Cadia, Australia', '2008, Cadia East', { t: 1482, Axb: 27, SG: 2.7, BWi: 21.4, F80: 80, P80: 140 }, 10.6, 13.2, 23.8, 'cad'],
    ['Carrapateena, Australia', 'survey', { t: 540, Axb: 39.8, SG: 2.7, BWi: 16.8, F80: 95.4, P80: 89, peb: 70 / 540 }, 10.8, 11.5, 22.4, 'car'], ['Huckleberry, Canada', 'survey', { t: 792, Axb: 31.3, SG: 2.7, BWi: 21.7, F80: 60, P80: 158, T80: 3114 }, 8.68, 9.61, 18.3, 'huc']
  ];
  // SAG power index surveys at Los Bronces, 2003: feed F80 in inches, SPI, transfer size, model of the authors, measured. Circuits that crush pebbles to the ball mill
  const SPI = [[1, 81, 5200, 5.79, 4.51], [2, 72, 3950, 5.87, 3.39], [3, 67, 3300, 5.93, 3.61], [4, 76, 2800, 6.63, 3.88], [5, 90, 5750, 5.98, 5.23]];
  return { METHODS, PLANTS, SPI, FIT, run, full, dwi, mia, mib, abOf, W, B, pebble };
})();
if (typeof module !== 'undefined') module.exports = Energy;
