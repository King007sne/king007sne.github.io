/* Daily problem bank. Each template takes pick() and returns numbers, wording and a worked answer.
   Same date + level always gives the same problem. Needs model.js for the simulator questions. */
const Problems = (() => {
  // While a problem is rebuilt from typed figures, inputs are printed as typed and results to five significant figures,
  // so that every printed line can still be checked from the numbers in it
  let typed = null;
  const digits = (v, d) => { if (!typed || !v || !isFinite(v)) return d; const a = Math.abs(v); for (const t of typed) for (const q of [1, 100, 1000]) if (Math.abs(a * q - t) <= 1e-12 * t) { for (let k = 0; k < 9; k++) if (Math.abs(+a.toFixed(k) - a) <= 1e-12 * a) return Math.max(d, k); }
    return Math.min(14, Math.max(d, 4 - Math.floor(Math.log10(a)))); };
  const n = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits(v, d) });
  const $ = v => '$' + n(Math.round(v));
  const TOPICS = { balance: 'Mass balance', kinetics: 'Kinetics and scale-up', fluids: 'Fluids and bubbles', surface: 'Surface chemistry', energy: 'Grinding energy', circuit: 'Circuits and operation' };
  const SYMBOL = { P80: 'P_{80}', Jg: 'J_g', Sb: 'S_b', d32: 'd_{32}', pH: '\\mathrm{pH}' };
  const LEVELS = {
    foundation: { name: 'Foundation', who: 'Years 1 and 2', sub: 'Balances, kinetics, fluids' },
    advanced:   { name: 'Advanced', who: 'Years 3 and 4', sub: 'Scale-up, circuits, surfaces' },
    mine:       { name: 'Mine', who: 'Graduates and plant teams', sub: 'Decisions from the shift' }
  };
  const WORDS = {
    grade: 'Mass fraction of the valuable metal or mineral in a stream.',
    recovery: 'Fraction of the metal in the feed that reports to the concentrate.',
    concentrate: 'The enriched product, carried over the lip with the froth.',
    tailings: 'The stream left after flotation.',
    gangue: 'Minerals of no value in the ore, such as quartz and other silicates.',
    pulp: 'Ground ore suspended in water, also called slurry.',
    slurry: 'Ground ore suspended in water, also called pulp.',
    cell: 'A stirred, aerated tank, often modelled as a perfect mixer.',
    collector: 'A surfactant, such as a xanthate, that makes chosen mineral surfaces hydrophobic.',
    frother: 'A surfactant that keeps bubbles small and stabilises the froth.',
    depressant: 'A reagent that keeps a mineral hydrophilic. Lime does this to pyrite.',
    'first-order rate': 'Rate proportional to the floatable mineral remaining in the pulp.',
    'residence time': 'Volume available to the pulp divided by its volumetric flow.',
    'froth recovery': 'Fraction of the particles entering the froth on bubbles that reach the concentrate.',
    'drop-back': 'Particles that detach in the froth and return to the pulp.',
    entrainment: 'Unselective carry-over of fine particles with water between the bubbles.',
    'contact angle': 'Angle between the solid and the bubble surface, measured through the liquid. Larger means more hydrophobic.',
    'collision efficiency': 'Chance that a particle in the path swept by a bubble actually meets it.',
    'Reynolds number': 'Ratio of inertial to viscous forces: ⟦Re = \\dfrac{\\rho v d}{\\mu}⟧',
    P80: 'Size that 80% of the mass passes.',
    'work index': 'Bond\'s measure of ore hardness, in kWh/t.',
    'circulating load': 'Recycled flow relative to fresh feed.',
    Jg: 'Superficial gas velocity: air flow divided by cell area, ⟦J_g = \\dfrac{Q_g}{A}⟧',
    Sb: 'Bubble surface area flux: ⟦S_b = \\dfrac{6 J_g}{d_{32}}⟧',
    d32: 'Sauter mean bubble diameter: ⟦d_{32} = \\dfrac{\\sum d_i^3}{\\sum d_i^2}⟧',
    pH: 'Acidity on a logarithmic scale: ⟦\\mathrm{pH} = -\\log_{10} a_{\\mathrm{H^+}}⟧'
  };

  // Text may hold maths between ⟦ and ⟧, written in TeX. A step is [explanation, TeX equation].
  // v = the inputs, f(v) = an independent solution used by the explorer and by the automatic checks,
  // x = explorer sliders: [key, symbol, name, unit, min, max, step]
  const r = String.raw, N = (v, d = 0) => n(v, d).replace(/,/g, '{,}'), D = v => '\\$' + N(Math.round(v)), sci = (v, d = 3) => { const [a, b] = v.toExponential(typed ? d + 2 : d).split('e'); return `${+a} \\times 10^{${+b}}`; };
  const cap = s => s[0].toUpperCase() + s.slice(1), rad = d => d * Math.PI / 180;

  const foundation = [
    p => { const [nm, fx, M, k] = p([['chalcopyrite', 'CuFeS_2', 183.5, 1], ['bornite', 'Cu_5FeS_4', 501.7, 5], ['chalcocite', 'Cu_2S', 159.1, 2]]), w = k * 63.5 / M, g = p([22, 24, 26, 28]), a = g / w, F = r`\mathrm{${fx}}`;
      return { id: 'clean', topic: 'balance', title: 'How clean is this concentrate?', story: `A concentrate assays ${g}% Cu. Microscopy shows that all the copper is present as ${nm}, ⟦${F}⟧.`, ask: `What percentage of the concentrate mass is ${nm}?`, unit: '%', ans: a, dp: 1,
        pic: ['share', a, cap(nm), 'Pyrite and gangue'], given: [['Copper assay', g + '%', 'g'], ['Molar mass of Cu', '63.5 g/mol', r`M_{\mathrm{Cu}}`], ['Molar mass of mineral', M + ' g/mol', 'M']], words: ['concentrate', 'grade', 'gangue'],
        law: r`w_{\mathrm{mineral}} = \frac{g}{\nu_{\mathrm{Cu}} M_{\mathrm{Cu}} / M}`,
        wrong: [[g * w, 'You multiplied by the copper fraction. The mineral mass must be larger than the copper mass.'], [w * 100, 'That is the copper content of the pure mineral. Compare the assay with it.'], ...(k > 1 ? [[g / (63.5 / M), `The formula holds ${k} copper atoms.`]] : [])],
        hints: ['Find the mass fraction of copper in the pure mineral.', r`Copper fraction ⟦= \dfrac{${k} \times 63.5}{${M}}⟧`, 'Divide the assay by that fraction.'],
        steps: [[`Copper in pure ${nm}`, r`w_{\mathrm{Cu}} = \frac{${k} \times 63.5}{${M}} = ${N(w, 4)}`], [`${cap(nm)} in the concentrate`, r`\frac{${g}\%}{${N(w, 4)}} = ${N(a, 1)}\%`]],
        why: 'Converting assays to minerals shows what is diluting the concentrate. The rest here is pyrite, gangue or both, and each needs a different fix.', talk: 'Which extra assays would let you separate pyrite from silicate gangue?',
        v: { g, M, k }, f: v => v.g * v.M / (63.5 * v.k), x: [['g', 'g', 'Copper assay', '%', 5, Math.floor(w * 100), 0.5]], out: [cap(nm) + ' content', '%'] }; },
    p => { const a0 = p([7.5, 8, 8.5]), b0 = p([10, 10.5, 11]), Q = p([1500, 2000, 3000]), c = x => 10 ** (x - 14), dc = c(b0) - c(a0), a = dc * 1000 * Q / 2 * 74.1 / 1000;
      return { id: 'lime', topic: 'surface', title: 'The least lime that could work', story: r`A stream of ${n(Q)} m³/h must be raised from pH ${n(a0, 1)} to pH ${n(b0, 1)} with hydrated lime, ⟦\mathrm{Ca(OH)_2}⟧. Assume 25 °C, full dissociation and no buffering.`, ask: 'What is the minimum lime addition?', unit: 'kg/h', ans: a, dp: 1,
        pic: ['ph', a0, b0], given: [['Flow', n(Q) + ' m³/h', 'Q'], ['Molar mass of lime', '74.1 g/mol', 'M'], ['Ionic product of water', r`⟦1.0 \times 10^{-14}⟧`, 'K_w']], words: ['pH', 'depressant'],
        law: r`\dot m = \frac{Q M}{2}\left(10^{\,\mathrm{pH}_2-14} - 10^{\,\mathrm{pH}_1-14}\right)`,
        wrong: [[a * 2, 'Each mole of lime supplies two moles of hydroxide.'], [a / 2, 'Lime supplies two moles of hydroxide per mole, so divide by 2 only once.']],
        hints: [r`⟦[\mathrm{OH^-}] = 10^{\,\mathrm{pH}-14}⟧ mol/L`, r`Find the change in ⟦[\mathrm{OH^-}]⟧, then multiply by the flow in litres.`, r`Halve the moles of ⟦\mathrm{OH^-}⟧ to get moles of lime.`],
        steps: [['Change in hydroxide concentration', r`\Delta[\mathrm{OH^-}] = 10^{${n(b0 - 14, 1)}} - 10^{${n(a0 - 14, 1)}} = ${sci(dc)}\ \mathrm{mol/L}`], ['Hydroxide needed each hour', r`${sci(dc)} \times ${N(Q * 1000)} = ${N(dc * 1e3 * Q, 1)}\ \mathrm{mol/h}`], ['Lime, at two hydroxides per mole', r`\dot m = \frac{${N(dc * 1e3 * Q, 1)}}{2} \times \frac{74.1}{1000} = ${N(a, 1)}\ \mathrm{kg/h}`]],
        why: 'Real plants use many times this amount. Bicarbonate, dissolved metals and oxidising sulphides all consume hydroxide, so lime demand is found by titrating plant water and ore.', talk: 'Which reactions in a sulphide pulp consume the most hydroxide?',
        v: { a0, b0, Q }, f: v => Q && 0.5 * 0.0741 * v.Q * 1000 * (Math.exp(Math.LN10 * (v.b0 - 14)) - Math.exp(Math.LN10 * (v.a0 - 14))), x: [['b0', r`\mathrm{pH}_2`, 'Final pH', '', 9.5, 12, 0.1], ['a0', r`\mathrm{pH}_1`, 'Starting pH', '', 7, 9, 0.1], ['Q', 'Q', 'Flow', 'm³/h', 500, 4000, 50]], out: ['Lime addition', 'kg/h'] }; },
    p => { const R = p([88, 90, 92, 94]), k = p([0.35, 0.45, 0.6, 0.8]), T = p([75, 80, 85]), a = -Math.log(1 - T / R) / k;
      return { id: 'testtime', topic: 'kinetics', title: 'How long should the test run?', story: r`A batch test follows first-order kinetics, ⟦R = R_\infty\left(1 - e^{-kt}\right)⟧.`, ask: `How long does it take to reach ${T}% recovery?`, unit: 'min', ans: a, dp: 2,
        pic: ['curve', R, k, Math.min(7.6, a), '?'], given: [['Ultimate recovery', R + '%', r`R_\infty`], ['Rate constant', k + ' min⁻¹', 'k'], ['Target recovery', T + '%', 'R']], words: ['recovery', 'first-order rate'],
        law: r`t = -\frac{1}{k}\ln\!\left(1 - \frac{R}{R_\infty}\right)`,
        wrong: [[-Math.log(1 - T / 100) / k, r`Use the fraction of what can float, ⟦R/R_\infty⟧.`], [T / R / k, 'The rate falls as material floats, so use the logarithm.'], [-Math.log10(1 - T / R) / k, 'Use the natural logarithm.']],
        hints: [r`Rearrange for ⟦e^{-kt}⟧.`, r`⟦e^{-kt} = 1 - \dfrac{${T}}{${R}} = ${N(1 - T / R, 4)}⟧`, r`Take natural logarithms and divide by ⟦k⟧.`],
        steps: [['Fraction of floatable mineral left', r`e^{-kt} = 1 - \frac{${T}}{${R}} = ${N(1 - T / R, 4)}`], ['Solve for time', r`t = -\frac{\ln ${N(1 - T / R, 4)}}{${k}} = ${N(a, 2)}\ \mathrm{min}`]],
        why: r`The closer the target is to ⟦R_\infty⟧, the faster the time grows. That is the case for scavenging only when the last few points pay for the volume.`, talk: r`What physical reasons keep ⟦R_\infty⟧ below 100%?`,
        v: { R, k, T }, f: v => v.T < v.R ? Math.log(v.R / (v.R - v.T)) / v.k : NaN, x: [['T', 'R', 'Target recovery', '%', 40, 87, 1], ['k', 'k', 'Rate constant', 'min⁻¹', 0.1, 1.5, 0.05], ['R', r`R_\infty`, 'Ultimate recovery', '%', 86, 99, 1]], out: ['Time needed', 'min'] }; },
    p => { const f = p([0.8, 1, 1.2]), c = p([20, 24, 25, 28]), t = p([0.08, 0.1, 0.12]), y = (f - t) / (c - t), a = y * c / f * 100;
      return { id: 'twoproduct', topic: 'balance', title: 'Recovery from assays alone', story: 'The concentrate weightometer has failed. You have only the copper assays of the feed, concentrate and tailings.', ask: 'What is the copper recovery?', unit: '%', ans: a, dp: 1,
        pic: ['flow', `f = ${n(f, 1)}% Cu`, `c = ${c}% Cu`, `t = ${n(t, 2)}% Cu`], given: [['Feed', n(f, 1) + '%', 'f'], ['Concentrate', c + '%', 'c'], ['Tailings', n(t, 2) + '%', 't']], words: ['recovery', 'tailings'],
        law: r`R = \frac{c\,(f - t)}{f\,(c - t)}`,
        wrong: [[y * 100, r`That is the mass pull, ⟦C/F⟧. Multiply by ⟦c/f⟧ for copper.`], [(f - t) / f * 100, 'This treats the tailings mass as equal to the feed mass.']],
        hints: [r`Balance total mass, ⟦F = C + T⟧, and copper, ⟦Ff = Cc + Tt⟧.`, r`Eliminate ⟦T⟧: ⟦\dfrac{C}{F} = \dfrac{f - t}{c - t}⟧`, r`⟦R = \dfrac{C}{F} \cdot \dfrac{c}{f}⟧`],
        steps: [['Mass pull', r`\frac{C}{F} = \frac{${n(f, 1)} - ${n(t, 2)}}{${c} - ${n(t, 2)}} = ${N(y, 5)}`], ['Recovery', r`R = ${N(y, 5)} \times \frac{${c}}{${n(f, 1)}} = ${N(a, 1)}\%`]],
        why: 'The two-product formula needs only assays, but it assumes steady state and representative samples.', talk: 'How would you extend the method to two metals and three products?',
        v: { f, c, t }, f: v => 100 * (1 - (v.t / v.f) * (v.c - v.f) / (v.c - v.t)), x: [['t', 't', 'Tailings assay', '% Cu', 0.02, 0.4, 0.01], ['f', 'f', 'Feed assay', '% Cu', 0.5, 2, 0.05], ['c', 'c', 'Concentrate assay', '% Cu', 5, 34, 1]], out: ['Recovery', '%'] }; },
    p => { const d = p([50, 60, 70, 80, 90]), dr = p([998]), mu = p([1]), v = dr * 9.81 * (d * 1e-6) ** 2 / (18e-3 * mu), a = v * 1000, Re = 998 * v * d * 1e-6 / 1e-3 / mu;
      return { id: 'stokes', topic: 'fluids', title: 'Terminal velocity of a microbubble', story: `A ${d} µm bubble rises in still water at low Reynolds number. Surfactant makes its surface behave as if rigid, so Stokes' law applies.`, ask: 'What is its terminal rise velocity?', unit: 'mm/s', ans: a, dp: 2,
        pic: ['rise', d + ' µm'], given: [['Diameter', d + ' µm', 'd'], ['Density difference', n(dr) + ' kg/m³', r`\Delta\rho`], ['Viscosity', r`⟦${mu.toFixed(1)} \times 10^{-3}⟧ Pa·s`, r`\mu`], ['Gravity', '9.81 m/s²', 'g']], words: ['Reynolds number', 'frother'],
        law: r`v = \frac{\Delta\rho\, g\, d^2}{18\,\mu}`,
        wrong: [[a / 1000, 'That is in m/s.', 'u'], [a / 4, r`It looks as if you used the radius. In ⟦v = \Delta\rho\,g\,d^2/18\mu⟧, ⟦d⟧ is the diameter.`]],
        hints: [r`Balance buoyancy, ⟦\tfrac{\pi}{6}d^3\Delta\rho\,g⟧, against Stokes drag, ⟦3\pi\mu d v⟧.`, r`⟦v = \dfrac{\Delta\rho\, g\, d^2}{18\,\mu}⟧`, r`Use ⟦d⟧ in metres, then convert to mm/s.`],
        steps: [['Stokes\' law', r`v = \frac{${N(dr)} \times 9.81 \times \left(${d} \times 10^{-6}\right)^2}{18 \times ${mu.toFixed(1)} \times 10^{-3}} = ${sci(v)}\ \mathrm{m/s}`], ['In the units asked for', r`v = ${N(a, 2)}\ \mathrm{mm/s}`], ['Check the assumption', r`Re = \frac{\rho v d}{\mu} = ${N(Re, 2)}`], [Re < 1 ? 'Below 1, so Stokes\' law is a fair estimate.' : 'Above 1, so Stokes\' law overstates the speed here. Use a drag correlation instead.']],
        why: r`At 1 to 2 mm, the size plants use, ⟦Re⟧ is in the hundreds and Stokes' law fails badly. Always check ⟦Re⟧ after using it.`, talk: 'Why does a clean bubble rise faster than one coated with frother?',
        v: { d, dr, mu }, f: v => v.dr * 9.81 * v.d * v.d * 1e-12 / (18 * v.mu * 1e-3) * 1e3, x: [['d', 'd', 'Bubble diameter', 'µm', 20, 110, 5], ['mu', r`\mu`, 'Viscosity', 'mPa·s', 0.5, 3, 0.1], ['dr', r`\Delta\rho`, 'Density difference', 'kg/m³', 800, 1300, 10]], out: ['Rise velocity', 'mm/s'] }; },
    p => { const s = p([2700, 2800, 3000]), q = p([1200, 1250, 1300, 1350]), a = s * (q - 1000) / (q * (s - 1000)) * 100, vol = (q - 1000) / (s - 1000) * 100;
      return { id: 'density', topic: 'fluids', title: 'Reading a pulp density scale', story: `A one-litre sample of pulp weighs ${n(q)} g. The dry solids have a density of ${n(s)} kg/m³.`, ask: 'What is the solids content by mass?', unit: '%', ans: a, dp: 1,
        pic: ['share', a, 'Solids', 'Water'], given: [['Pulp density', n(q) + ' kg/m³', r`\rho`], ['Solids density', n(s) + ' kg/m³', r`\rho_s`], ['Water density', '1,000 kg/m³', r`\rho_w`]], words: ['pulp'],
        law: r`x = \frac{\rho_s\,(\rho - \rho_w)}{\rho\,(\rho_s - \rho_w)}`,
        wrong: [[vol, 'That is percent solids by volume. Convert it to mass.']],
        hints: [r`Specific volumes add: ⟦\dfrac{1}{\rho} = \dfrac{x}{\rho_s} + \dfrac{1 - x}{\rho_w}⟧`, r`Rearrange for ⟦x⟧.`, r`⟦x = \dfrac{\rho_s(\rho - \rho_w)}{\rho(\rho_s - \rho_w)}⟧`],
        steps: [['Solids by mass', r`x = \frac{${N(s)} \times (${N(q)} - 1{,}000)}{${N(q)} \times (${N(s)} - 1{,}000)} = ${N(a, 1)}\%`], ['Compare with solids by volume', r`\phi = \frac{\rho - \rho_w}{\rho_s - \rho_w} = ${N(vol, 1)}\%`]],
        why: 'Operators take this reading every hour. Error in the assumed solids density carries straight through when the ore type changes.', talk: 'If the pulp holds trapped air, which way will the reading be wrong?',
        v: { q, s }, f: v => 100 * (1 / 1000 - 1 / v.q) / (1 / 1000 - 1 / v.s), x: [['q', r`\rho`, 'Pulp density', 'kg/m³', 1050, 1700, 10], ['s', r`\rho_s`, 'Solids density', 'kg/m³', 2500, 4500, 50]], out: ['Solids by mass', '%'] }; },
    p => { const Q = p([720, 1080, 1440, 1800]), H = p([10, 12, 15]), hf = p([3, 4, 6]), q = p([1200, 1250]), e = p([0.6, 0.65, 0.7]), a = q * 9.81 * Q / 3600 * (H + hf) / e / 1000;
      return { id: 'pump', topic: 'fluids', title: 'Specify the concentrate pump', story: `A pump moves ${n(Q)} m³/h of pulp up a static lift of ${H} m. Pipe and fittings add ${hf} m of head loss.`, ask: 'What shaft power does the pump need?', unit: 'kW', ans: a, dp: 1,
        pic: ['lift', `${H} m + ${hf} m loss`], given: [['Pulp density', n(q) + ' kg/m³', r`\rho`], ['Efficiency', n(e * 100) + '%', r`\eta`], ['Gravity', '9.81 m/s²', 'g']], words: ['pulp'],
        law: r`P = \frac{\rho\, g\, Q\,(H_s + h_f)}{\eta}`,
        wrong: [[a * e, 'That is hydraulic power. Divide by efficiency.'], [a * H / (H + hf), 'Include the friction head.'], [a * 1000 / q, 'Use the pulp density, not that of water.']],
        hints: [r`Total head is static lift plus losses, ⟦H = H_s + h_f⟧.`, r`Hydraulic power is ⟦\rho g Q H⟧, with ⟦Q⟧ in m³/s.`, r`Divide by the efficiency, ⟦\eta⟧.`],
        steps: [['Flow in SI units and total head', r`Q = \frac{${N(Q)}}{3600} = ${N(Q / 3600, 2)}\ \mathrm{m^3/s}, \qquad H = ${H} + ${hf} = ${H + hf}\ \mathrm{m}`], ['Hydraulic power', r`\rho g Q H = ${N(q)} \times 9.81 \times ${N(Q / 3600, 2)} \times ${H + hf} = ${N(a * e, 1)}\ \mathrm{kW}`], ['Shaft power', r`P = \frac{${N(a * e, 1)}}{${n(e, 2)}} = ${N(a, 1)}\ \mathrm{kW}`]],
        why: 'Froth pumps are chosen larger than this. Trapped air cuts both head and efficiency.', talk: 'How would the friction head change if the flow rose by 20%?',
        v: { Q, H, hf, q, e: e * 100 }, f: v => (v.Q * v.q / 3.6e6) * 9.81 * (v.H + v.hf) * 100 / v.e, x: [['Q', 'Q', 'Flow', 'm³/h', 300, 2400, 30], ['H', 'H_s', 'Static lift', 'm', 4, 30, 1], ['hf', 'h_f', 'Friction head', 'm', 0, 15, 1], ['e', r`\eta`, 'Efficiency', '%', 40, 85, 1], ['q', r`\rho`, 'Pulp density', 'kg/m³', 1000, 1600, 10]], out: ['Shaft power', 'kW'] }; },
    p => { const K = p([4, 5, 6, 8]), k = p([0.2, 0.3, 0.4]), t = p([1.5, 2, 2.5, 3]), R = p([90, 92, 95]), l = (1 + k * t) ** -K, a = R * (1 - l), pf = R * (1 - Math.exp(-k * t * K));
      return { id: 'series', topic: 'kinetics', title: 'Mixed tanks in series', story: `A bank has ${K} perfectly mixed cells. Each gives ${n(t, 1)} minutes of residence time. The floatable mineral follows first-order kinetics.`, ask: 'What recovery does the bank reach?', unit: '%', ans: a, dp: 1,
        pic: ['tanks', K, n(t, 1) + ' min'], given: [['Rate constant', k + ' min⁻¹', 'k'], ['Ultimate recovery', R + '%', r`R_\infty`], ['Time in each cell', n(t, 1) + ' min', r`\tau`], ['Cells', String(K), 'N']], words: ['cell', 'first-order rate', 'residence time'],
        law: r`R = R_\infty\left[1 - \frac{1}{(1 + k\tau)^N}\right]`,
        wrong: [[pf, 'That is plug flow. Mixed cells let some pulp leave early.'], [a / R * 100, r`Multiply by ⟦R_\infty⟧. Some mineral never floats.`], [R * (1 - 1 / (1 + k * t * K)), 'That treats the bank as one large mixed cell.']],
        hints: [r`One mixed cell leaves behind the fraction ⟦\dfrac{1}{1 + k\tau}⟧.`, r`⟦N⟧ cells in series leave ⟦\left(\dfrac{1}{1 + k\tau}\right)^{N}⟧.`, r`Subtract from 1 and multiply by ⟦R_\infty⟧.`],
        steps: [['Fraction left after the bank', r`\frac{1}{(1 + ${k} \times ${n(t, 1)})^{${K}}} = \frac{1}{${N(1 + k * t, 3)}^{${K}}} = ${N(l, 4)}`], ['Recovery', r`R = ${R}\% \times (1 - ${N(l, 4)}) = ${N(a, 1)}\%`], ['For comparison, plug flow', r`R_\infty\left(1 - e^{-kN\tau}\right) = ${N(pf, 1)}\%`]],
        why: 'Splitting the same volume into more cells moves the bank closer to plug flow. That is why plants use banks rather than one giant tank.', talk: 'Past what number of cells does the gain stop being worth the cost?',
        v: { K, k, t, R }, f: v => v.R - v.R * Math.exp(-v.K * Math.log1p(v.k * v.t)), x: [['K', 'N', 'Cells', '', 1, 12, 1], ['k', 'k', 'Rate constant', 'min⁻¹', 0.05, 1, 0.05], ['t', r`\tau`, 'Time in each cell', 'min', 0.5, 6, 0.25], ['R', r`R_\infty`, 'Ultimate recovery', '%', 70, 99, 1]], out: ['Bank recovery', '%'] }; },
    p => { const W = p([10, 12, 14, 16]), F = p([400, 600, 800]), f8 = p([2000, 2500, 3000]), q = p([75, 106, 150]), w = 10 * W * (1 / Math.sqrt(q) - 1 / Math.sqrt(f8)), a = w * F;
      return { id: 'bondpower', topic: 'energy', title: 'Size a ball mill from Bond', story: `Ore with a work index of ${n(W, 2)} kWh/t is ground from an 80% passing size of ${n(f8)} µm to ${n(q, 1)} µm at ${n(F, 1)} t/h.`, ask: 'What mill power does Bond\'s equation give, before any efficiency factors?', unit: 'kW', ans: a,
        pic: ['mill', `${n(F, 1)} t/h`, `${n(q, 1)} µm`], given: [['Work index', n(W, 2) + ' kWh/t', 'W_i'], ['Feed size', n(f8) + ' µm', 'F_{80}'], ['Product size', n(q, 1) + ' µm', 'P_{80}'], ['Throughput', n(F, 1) + ' t/h', 'T']], words: ['work index', 'P80'],
        law: r`P = 10\,W_i\,T\left(\frac{1}{\sqrt{P_{80}}} - \frac{1}{\sqrt{F_{80}}}\right)`,
        wrong: [[w, 'That is the energy per tonne. Multiply by throughput.', 'u'], [a / 10, 'Bond\'s equation has a factor of 10.'], [10 * W * F / Math.sqrt(q), 'Subtract the feed size term.']],
        hints: ['Work out one over the square root of each size, in micrometres.', r`⟦\dfrac{1}{\sqrt{${N(q, 1)}}} - \dfrac{1}{\sqrt{${N(f8)}}} = ${N(1 / Math.sqrt(q) - 1 / Math.sqrt(f8), 5)}⟧`, 'Multiply by ten, the work index and the throughput.'],
        steps: [['Specific energy', r`W = 10 \times ${N(W, 2)} \times \left(\frac{1}{\sqrt{${N(q, 1)}}} - \frac{1}{\sqrt{${N(f8)}}}\right) = ${N(w, 4)}\ \mathrm{kWh/t}`], ['Mill power', r`P = ${N(w, 4)} \times ${N(F, 1)} = ${N(a)}\ \mathrm{kW}`]],
        why: 'Grinding takes most of the electricity in a concentrator, so product size is a cost decision as well as a liberation one.', talk: 'Which correction factors would you apply before ordering this mill?',
        v: { W, F, f8, q }, f: v => v.F * v.W * 10 * (v.q ** -0.5 - v.f8 ** -0.5), x: [['q', 'P_{80}', 'Product size', 'µm', 50, 220, 1], ['W', 'W_i', 'Work index', 'kWh/t', 6, 22, 0.5], ['F', 'T', 'Throughput', 't/h', 200, 2400, 25], ['f8', 'F_{80}', 'Feed size', 'µm', 1000, 5000, 100]], out: ['Mill power', 'kW'] }; },
    p => { const f = p([0.6, 0.8, 1]), c = p([22, 25, 28]), t = p([0.06, 0.08, 0.1]), a = (c - t) / (f - t);
      return { id: 'ratio', topic: 'balance', title: 'Tonnes of ore for a tonne of concentrate', story: `Ore at ${n(f, 2)}% Cu gives concentrate at ${n(c, 1)}% Cu and tailings at ${n(t, 3)}% Cu.`, ask: 'How many tonnes of ore make one tonne of concentrate?', unit: 't/t', ans: a, dp: 1,
        pic: ['flow', `${n(f, 2)}% Cu`, `${n(c, 1)}% Cu`, `${n(t, 3)}% Cu`], given: [['Feed', n(f, 2) + '%', 'f'], ['Concentrate', n(c, 1) + '%', 'c'], ['Tailings', n(t, 3) + '%', 't']], words: ['concentrate', 'grade'],
        law: r`K = \frac{F}{C} = \frac{c - t}{f - t}`, wrong: [[1 / a, 'That is the mass pull. Turn it over.'], [c / f, 'That is the enrichment ratio. It ignores copper lost to tailings.']],
        hints: [r`Balance mass and copper: ⟦F = C + T⟧ and ⟦Ff = Cc + Tt⟧.`, r`Eliminate ⟦T⟧.`, r`⟦K = \dfrac{c - t}{f - t}⟧`],
        steps: [['Ratio of concentration', r`K = \frac{${N(c, 1)} - ${N(t, 3)}}{${N(f, 2)} - ${N(t, 3)}} = ${N(a, 1)}`]],
        why: 'This ratio sets the size of the concentrate thickener, filter and trucks.', talk: 'What happens to the ratio when the mine sends lower grade ore?',
        v: { f, c, t }, f: v => 1 + (v.c - v.f) / (v.f - v.t), x: [['f', 'f', 'Feed assay', '% Cu', 0.45, 1.6, 0.05], ['c', 'c', 'Concentrate assay', '% Cu', 10, 34, 0.5], ['t', 't', 'Tailings assay', '% Cu', 0.02, 0.3, 0.01]], out: ['Ratio of concentration', 't/t'] }; },
    p => { const g = p([65, 70, 72]), w = p([20, 25, 30, 35]), b = p([40, 45, 50, 55]), th = Math.acos((b - w) / g) * 180 / Math.PI;
      return { id: 'young', topic: 'surface', title: 'Contact angle from surface tensions', story: `A mineral has a solid–air tension of ${n(b, 1)} mN/m and a solid–water tension of ${n(w, 1)} mN/m. The water surface tension is ${n(g, 1)} mN/m.`, ask: 'What contact angle does Young\'s equation give?', unit: '°', ans: th, dp: 1,
        pic: ['angle', Math.round(th)], given: [['Solid–air', n(b, 1) + ' mN/m', r`\gamma_{sa}`], ['Solid–water', n(w, 1) + ' mN/m', r`\gamma_{sw}`], ['Water–air', n(g, 1) + ' mN/m', r`\gamma_{wa}`]], words: ['contact angle', 'collector'],
        law: r`\cos\theta = \frac{\gamma_{sa} - \gamma_{sw}}{\gamma_{wa}}`, wrong: [[90 - th, 'You used the sine. Young\'s equation uses the cosine.'], [th * Math.PI / 180, 'That is in radians.', 'u'], [180 - th, 'Take solid–water from solid–air, not the reverse.']],
        hints: ['Balance the three tensions along the solid surface.', r`⟦\cos\theta = ${N((b - w) / g, 4)}⟧`, 'Take the inverse cosine, in degrees.'],
        steps: [['Balance along the surface', r`\cos\theta = \frac{${N(b, 1)} - ${N(w, 1)}}{${N(g, 1)}} = ${N((b - w) / g, 4)}`], ['Contact angle', r`\theta = \cos^{-1}(${N((b - w) / g, 4)}) = ${N(th, 1)}^\circ`]],
        why: 'A collector lowers the solid–air tension relative to the solid–water tension. The angle grows and bubbles can hold the particle.', talk: 'Why are the two solid tensions hard to measure directly?',
        v: { b, w, g }, f: v => { const c = (v.b - v.w) / v.g; return Math.abs(c) > 1 ? NaN : (Math.PI / 2 - Math.asin(c)) * 180 / Math.PI; }, x: [['b', r`\gamma_{sa}`, 'Solid–air tension', 'mN/m', 5, 80, 1], ['w', r`\gamma_{sw}`, 'Solid–water tension', 'mN/m', 5, 60, 1], ['g', r`\gamma_{wa}`, 'Water surface tension', 'mN/m', 40, 73, 1]], out: ['Contact angle', '°'] }; },
    p => { const Dm = p([4, 5, 6, 7]), b = p([50, 60, 75]), s = p([70, 72, 75, 78]), nc = 42.3 / Math.sqrt(Dm - b / 1000), a = nc * s / 100;
      return { id: 'critical', topic: 'energy', title: 'How fast should the mill turn?', story: `A ball mill is ${n(Dm, 2)} m inside the liners and takes ${n(b, 1)} mm balls. It is to run at ${n(s, 1)}% of critical speed.`, ask: 'What is the mill speed?', unit: 'rev/min', ans: a, dp: 2,
        pic: ['mill', `${n(Dm, 2)} m`, `${n(s, 1)}%`], given: [['Mill diameter', n(Dm, 2) + ' m', 'D'], ['Ball diameter', n(b, 1) + ' mm', 'd'], ['Share of critical speed', n(s, 1) + '%', r`\phi`]], words: [],
        law: r`N = \phi\,\frac{42.3}{\sqrt{D - d}}`, wrong: [[nc, 'That is the critical speed itself. Take the given share of it.'], [42.3 * s / 100 / Dm, 'Take the square root of the diameter.']],
        hints: ['At critical speed the outer balls just stay against the shell all the way round.', 'Put both diameters in metres.', r`⟦N_c = ${N(nc, 3)}⟧ rev/min`],
        steps: [['Critical speed', r`N_c = \frac{42.3}{\sqrt{${N(Dm, 2)} - ${N(b / 1000, 4)}}} = ${N(nc, 3)}`], ['Operating speed', r`N = ${N(nc, 3)} \times \frac{${N(s, 1)}}{100} = ${N(a, 2)}`]],
        why: 'Too slow and the balls only slide. Too fast and they throw onto the liner or stay on the shell, so grinding falls and wear rises.', talk: 'What would you hear from the mill if it ran too fast for its load?',
        v: { D: Dm, b, s }, f: v => v.s / 100 * Math.sqrt(9.81 * 2 / (v.D - v.b / 1000)) / (2 * Math.PI) * 60 * 42.3 / (Math.sqrt(19.62) * 30 / Math.PI), x: [['s', r`\phi`, 'Share of critical speed', '%', 40, 100, 1], ['D', 'D', 'Mill diameter', 'm', 1, 9, 0.1], ['b', 'd', 'Ball diameter', 'mm', 20, 125, 5]], out: ['Mill speed', 'rev/min'] }; },
    p => { const h = p([5000, 7500, 4200]), l = p([2650, 2700]), dq = p([40, 50, 60, 75]), a = dq * Math.sqrt((h - 1000) / (l - 1000));
      return { id: 'equal', topic: 'fluids', title: 'Which grains leave together?', story: `In a classifier, small grains settle slowly by Stokes' law. A mineral of density ${n(h)} kg/m³ is treated with quartz of density ${n(l)} kg/m³ in water. Mineral grains are ${n(dq, 1)} µm.`, ask: 'What size of quartz settles at the same speed?', unit: 'µm', ans: a, dp: 1,
        pic: ['cyc', 'Fine', 'Coarse'], given: [['Mineral density', n(h) + ' kg/m³', r`\rho_m`], ['Quartz density', n(l) + ' kg/m³', r`\rho_q`], ['Mineral grain', n(dq, 1) + ' µm', 'd_m']], words: ['gangue'],
        law: r`\frac{d_q}{d_m} = \sqrt{\frac{\rho_m - \rho_w}{\rho_q - \rho_w}}`, wrong: [[dq / Math.sqrt((h - 1000) / (l - 1000)), 'The lighter grain must be larger, so the ratio is the other way up.'], [dq * (h - 1000) / (l - 1000), 'Settling speed goes with the square of size, so take the square root.'], [dq * Math.sqrt(h / l), 'Subtract the water density first.']],
        hints: [r`Stokes: ⟦v \propto d^2(\rho_s - \rho_w)⟧`, 'Set the two speeds equal.', 'Take the square root of the ratio of submerged densities.'],
        steps: [['Ratio of submerged densities', r`\frac{${N(h)} - 1{,}000}{${N(l)} - 1{,}000} = ${N((h - 1000) / (l - 1000), 4)}`], ['Quartz size, in µm', r`d_q = ${N(dq, 1)} \times \sqrt{${N((h - 1000) / (l - 1000), 4)}} = ${N(a, 1)}`]],
        why: 'Heavy minerals go to cyclone underflow at finer sizes than quartz, so they are often ground more than they need to be.', talk: 'How could overgrinding of the valuable mineral show up in flotation recovery?',
        v: { h, l, d: dq }, f: v => Math.sqrt(v.d ** 2 * (v.h - 1000) / (v.l - 1000)), x: [['d', 'd_m', 'Mineral grain size', 'µm', 10, 80, 1], ['h', r`\rho_m`, 'Mineral density', 'kg/m³', 2800, 8000, 100], ['l', r`\rho_q`, 'Gangue density', 'kg/m³', 2500, 3500, 50]], out: ['Gangue size', 'µm'] }; }
  ];

  const advanced = [
    p => { const Ri = p([90, 92, 95]), k = p([0.3, 0.4, 0.5, 0.6]), t2 = p([3, 4]), kt = p([1.5, 1.8, 2]), K = p([5, 6, 7]), r1 = +(Ri * (1 - Math.exp(-k))).toFixed(1), r2 = +(+(Ri * (1 - Math.exp(-k * t2))).toFixed(1) + p([0])).toFixed(9), kl = Math.log((Ri - r1) / (Ri - r2)) / (t2 - 1), kp = kl / kt, a = K * (0.1 ** (-1 / K) - 1) / kp;
      return { id: 'scaleup', topic: 'kinetics', title: 'From bench test to plant volume', story: `A first-order batch test gave ${r1}% recovery at 1 min and ${r2}% at ${t2} min. Plant rate constants are ${n(kt, 1)} times lower than in the laboratory.`, ask: `What total residence time do ${K} mixed cells need to reach 90% of the ultimate recovery?`, unit: 'min', ans: a, dp: 1,
        pic: ['curve', Ri, -Math.log(1 - r2 / Ri) / t2, t2, r2 + '%'], given: [['Recovery at 1 min', r1 + '%', 'R_1'], [`Recovery at ${t2} min`, r2 + '%', 'R_2'], ['Ultimate recovery', Ri + '%', r`R_\infty`], ['Scale-up factor', n(kt, 1), r`k_{\mathrm{lab}}/k_{\mathrm{plant}}`], ['Cells', String(K), 'N']], words: ['first-order rate', 'residence time'],
        law: r`k = \frac{1}{t_2 - t_1}\ln\frac{R_\infty - R_1}{R_\infty - R_2}, \qquad \tau = \frac{N}{k}\left[(1 - 0.90)^{-1/N} - 1\right]`,
        wrong: [[a / kt, 'You used the laboratory rate constant. Correct it for the plant.'], [Math.log(10) / kp, 'That is the plug-flow time. The cells are mixed.'], [a / K, 'That is the time in one cell.']],
        hints: [r`⟦k_{\mathrm{lab}} = \dfrac{1}{t_2 - t_1}\ln\dfrac{R_\infty - R_1}{R_\infty - R_2}⟧`, r`Divide ⟦k_{\mathrm{lab}}⟧ by the scale-up factor.`, r`Solve ⟦0.90 = 1 - \left(1 + \dfrac{k\tau}{N}\right)^{-N}⟧ for ⟦\tau⟧.`],
        steps: [['Laboratory rate constant', r`k_{\mathrm{lab}} = \frac{1}{${t2 - 1}}\ln\frac{${Ri} - ${r1}}{${Ri} - ${r2}} = ${N(kl, 4)}\ \mathrm{min^{-1}}`], ['Plant rate constant', r`k_{\mathrm{plant}} = \frac{${N(kl, 4)}}{${n(kt, 1)}} = ${N(kp, 4)}\ \mathrm{min^{-1}}`], ['Total residence time', r`\tau = \frac{${K}}{${N(kp, 4)}}\left(0.10^{-1/${K}} - 1\right) = ${N(a, 1)}\ \mathrm{min}`]],
        why: 'Scale-up has two separate corrections: slower kinetics in the plant, and mixing in the cells. Merging them into one factor hides which can be improved.', talk: 'What makes the plant rate constant lower than the bench value?',
        v: { r1, r2, Ri, dt: t2 - 1, kt, K }, f: v => { const kk = (Math.log(v.Ri - v.r1) - Math.log(v.Ri - v.r2)) / v.dt / v.kt; return v.K * Math.expm1(Math.LN10 / v.K) / kk; }, x: [['kt', r`k_{\mathrm{lab}}/k_{\mathrm{plant}}`, 'Scale-up factor', '', 1, 3, 0.1], ['K', 'N', 'Cells', '', 1, 12, 1], ['r2', 'R_2', 'Second recovery', '%', Math.ceil(r1 + 5), Math.floor(Ri - 2), 0.5]], out: ['Residence time', 'min'] }; },
    p => { const c = p([60, 65, 70, 75, 80]), f = p([30, 40, 50, 60]), C = c / 100, F = f / 100, a = C * F / (C * F + 1 - C) * 100;
      return { id: 'dropback', topic: 'circuit', title: 'The froth sends some back', story: `In one cell the collection zone recovers ${c}% of the mineral entering it. Only ${f}% of what reaches the froth survives to the lip. The rest drops back and can be collected again.`, ask: 'What is the overall recovery of the cell?', unit: '%', ans: a, dp: 1,
        pic: ['loop', `Collection ${c}%`, `Froth ${f}%`], given: [['Collection zone', c + '%', 'R_c'], ['Froth', f + '%', 'R_f']], words: ['froth recovery', 'drop-back'],
        law: r`R = \frac{R_c R_f}{R_c R_f + 1 - R_c}`,
        wrong: [[C * F * 100, 'That discards the drop-back. It returns to the pulp and gets another chance.'], [c, 'That is the collection zone alone.']],
        hints: [r`Let ⟦X⟧ be the total entering the collection zone, for a feed of 1.`, r`⟦X = 1 + X R_c (1 - R_f)⟧`, r`Overall recovery is ⟦R = X R_c R_f⟧.`],
        steps: [['Load on the collection zone', r`X = \frac{1}{1 - ${n(C, 2)}\,(1 - ${n(F, 2)})} = ${N(1 / (1 - C * (1 - F)), 3)}`], ['Overall recovery', r`R = \frac{${n(C, 2)} \times ${n(F, 2)}}{${n(C, 2)} \times ${n(F, 2)} + 1 - ${n(C, 2)}} = ${N(a, 1)}\%`]],
        why: 'Because particles are recycled inside the cell, a poor froth hurts less than simple multiplication suggests. Even so, it often limits the whole bank.', talk: 'How could you measure froth recovery in a working cell?',
        v: { c, f }, f: v => 100 / (1 + (100 / v.c - 1) * 100 / v.f), x: [['f', 'R_f', 'Froth recovery', '%', 5, 100, 1], ['c', 'R_c', 'Collection recovery', '%', 20, 98, 1]], out: ['Cell recovery', '%'] }; },
    p => { const c1 = p([80, 85, 88, 90]), c2 = p([65, 70, 75, 80]), A = c1 / 100, B = c2 / 100, X = 1 / (1 - A * (1 - B)), a = A * B * X * 100;
      return { id: 'closed', topic: 'circuit', title: 'Close the cleaner circuit', story: `A rougher recovers ${c1}% of the copper it receives and a cleaner recovers ${c2}%. Cleaner tailings return to the rougher feed. Assume stage recoveries stay constant.`, ask: 'What is the overall copper recovery of the closed circuit?', unit: '%', ans: a, dp: 1,
        pic: ['loop', `Rougher ${c1}%`, `Cleaner ${c2}%`], given: [['Rougher', c1 + '%', 'R_r'], ['Cleaner', c2 + '%', 'R_c']], words: ['circulating load', 'recovery'],
        law: r`R = \frac{R_r R_c}{1 - R_r (1 - R_c)}`,
        wrong: [[A * B * 100, 'That is the open circuit, where cleaner tailings are thrown away.'], [(1 - (1 - A) * (1 - B)) * 100, 'That formula is for scavenging the tailings. Here the concentrate is cleaned.']],
        hints: [r`Set the fresh copper to 1 and the rougher feed to ⟦X⟧.`, r`⟦X = 1 + X R_r (1 - R_c)⟧`, r`Overall recovery is ⟦R = X R_r R_c⟧.`],
        steps: [['Copper in the rougher feed', r`X = \frac{1}{1 - ${n(A, 2)}\,(1 - ${n(B, 2)})} = ${N(X, 4)}`], ['Overall recovery', r`R = ${N(X, 4)} \times ${n(A, 2)} \times ${n(B, 2)} = ${N(a, 1)}\%`], ['Check with the copper lost', r`X(1 - R_r) = ${N(X * (1 - A) * 100, 1)}\% = 100\% - ${N(a, 1)}\%`]],
        why: `Closing the circuit lifts recovery from ${n(A * B * 100, 1)}%, but it adds load to the rougher. In practice the extra flow shortens residence time and stage recoveries fall.`, talk: 'When is it better to send cleaner tailings to a regrind mill or a cleaner scavenger?',
        v: { c1, c2 }, f: v => { let x = 1; for (let i = 0; i < 600; i++) x = 1 + x * v.c1 / 100 * (1 - v.c2 / 100); return 100 - x * (100 - v.c1); }, x: [['c1', 'R_r', 'Rougher recovery', '%', 40, 98, 1], ['c2', 'R_c', 'Cleaner recovery', '%', 20, 98, 1]], out: ['Circuit recovery', '%'] }; },
    p => { const th = p([30, 40, 50, 60, 70]), g = p([60, 65, 72]), a = g * (1 - Math.cos(rad(th)));
      return { id: 'angle', topic: 'surface', title: 'Will the particle stick?', story: `Collector gives a mineral surface a contact angle of ${th}°, measured through the water. Frother sets the surface tension at ${g} mN/m.`, ask: 'By how much does free energy fall per unit area when a bubble attaches? Give the magnitude.', unit: 'mJ/m²', ans: a, dp: 1,
        pic: ['angle', th], given: [['Contact angle', th + '°', r`\theta`], ['Surface tension', g + ' mN/m', r`\gamma_{lg}`]], words: ['contact angle', 'collector'],
        law: r`\Delta G = \gamma_{lg}(\cos\theta - 1)`,
        wrong: [[g * (1 + Math.cos(rad(th))), 'That is the work of adhesion of water to the solid. Attachment replaces solid-water and water-gas surface with solid-gas.'], [g * Math.cos(rad(th)), r`That is the adhesion tension, ⟦\gamma_{lg}\cos\theta⟧. The water-gas surface also disappears, so subtract ⟦\gamma_{lg}⟧.`]],
        hints: [r`⟦\Delta G = \gamma_{sg} - \gamma_{sl} - \gamma_{lg}⟧`, r`Young's equation: ⟦\gamma_{sg} - \gamma_{sl} = \gamma_{lg}\cos\theta⟧`, r`⟦\Delta G = \gamma_{lg}(\cos\theta - 1)⟧`],
        steps: [['Combine with Young\'s equation', r`\Delta G = ${g}\,(\cos ${th}^\circ - 1) = ${g}\,(${N(Math.cos(rad(th)), 4)} - 1)`], ['Free energy change', r`\Delta G = -${N(a, 1)}\ \mathrm{mJ/m^2}`], ['The sign is negative, so attachment is favoured.']],
        why: 'Any angle above zero makes attachment favourable on paper. Whether it happens in time depends on collision and on the water film draining, which thermodynamics does not cover.', talk: 'Why can a mineral with a finite contact angle still fail to float?',
        v: { th, g }, f: v => 2 * v.g * Math.sin(rad(v.th) / 2) ** 2, x: [['th', r`\theta`, 'Contact angle', '°', 5, 110, 1], ['g', r`\gamma_{lg}`, 'Surface tension', 'mN/m', 40, 73, 1]], out: ['Free energy released', 'mJ/m²'] }; },
    p => { const dp = p([10, 15, 20, 30]), db = p([0.7, 0.8, 0.9]), Re = p([50, 70, 90]), b = 1.5 + 4 * Re ** 0.72 / 15, q = (dp / db / 1000) ** 2, a = b * q * 100;
      return { id: 'collision', topic: 'fluids', title: 'Why fines are hard to float', story: `A ${dp} µm particle lies in the path of a ${n(db, 1)} mm bubble. Use the Yoon and Luttrell collision model for intermediate Reynolds numbers.`, ask: 'What is the probability of collision?', unit: '%', ans: a, dp: 3,
        pic: ['rise', `d_b = ${n(db, 1)} mm`], given: [['Particle', dp + ' µm', 'd_p'], ['Bubble', n(db, 1) + ' mm', 'd_b'], ['Bubble Reynolds number', String(Re), 'Re'], ['Model', r`⟦P_c = \left(\tfrac{3}{2} + \tfrac{4 Re^{0.72}}{15}\right)\left(\tfrac{d_p}{d_b}\right)^{2}⟧`]], words: ['Reynolds number', 'collision efficiency'],
        law: r`P_c = \left(\frac{3}{2} + \frac{4\,Re^{0.72}}{15}\right)\left(\frac{d_p}{d_b}\right)^{2}`,
        wrong: [[a / 100, 'That is the fraction. Convert it to a percentage.', 'u'], [b * dp / db / 10, 'The size ratio is squared.'], [150 * q, 'You kept only the low Reynolds number term.']],
        hints: ['Put both diameters in the same unit.', r`⟦Re^{0.72} = ${N(Re ** 0.72, 3)}⟧`, `The first bracket is ${n(b, 3)}.`],
        steps: [['Flow term', r`\frac{3}{2} + \frac{4 \times ${N(Re ** 0.72, 3)}}{15} = ${N(b, 3)}`], ['Size term', r`\left(\frac{${dp}}{${N(db * 1000)}}\right)^{2} = ${sci(q)}`], ['Probability', r`P_c = ${N(b, 3)} \times ${sci(q)} = ${N(a, 3)}\%`]],
        why: 'Halving particle size cuts collision by about four. Smaller bubbles, more intense mixing or making the fines clump together are the ways back.', talk: 'Which would you try first for a slimes problem: smaller bubbles or higher impeller power? Why?',
        v: { dp, db, Re }, f: v => (22.5 + 4 * Math.exp(0.72 * Math.log(v.Re))) / 15 * v.dp ** 2 / v.db ** 2 * 1e-4, x: [['dp', 'd_p', 'Particle size', 'µm', 2, 60, 1], ['db', 'd_b', 'Bubble size', 'mm', 0.4, 2, 0.05], ['Re', 'Re', 'Reynolds number', '', 10, 300, 5]], out: ['Collision probability', '%'] }; },
    p => { const g = p([2, 2.5, 3]), R = p([85, 90]), rw = p([8, 10, 12, 15]), e = p([0.1, 0.15, 0.2, 0.3]), m = g * R / 100, q = (100 - g) * e * rw / 100, a = m / (m + q) * 100;
      return { id: 'entrain', topic: 'circuit', title: 'Dirt that never touched a bubble', story: `Rougher feed is ${n(g, 1)}% chalcopyrite. The rest is hydrophilic gangue, which enters the concentrate only by entrainment. Gangue recovery is the degree of entrainment times water recovery.`, ask: 'What percentage of the concentrate is chalcopyrite?', unit: '%', ans: a, dp: 1,
        pic: ['share', a, 'Chalcopyrite', 'Entrained gangue'], given: [['Mineral recovery', R + '%', 'R_m'], ['Water recovery', rw + '%', 'R_w'], ['Degree of entrainment', n(e, 2), r`\mathrm{ENT}`], ['Feed chalcopyrite', n(g, 1) + '%', 'x']], words: ['entrainment', 'gangue'],
        law: r`w = \frac{x R_m}{x R_m + (1 - x)\,\mathrm{ENT}\,R_w}`,
        wrong: [[m / (m + (100 - g) * rw / 100) * 100, r`You assumed gangue follows water completely. Apply ⟦\mathrm{ENT}⟧.`], [m * 34.6 / (m + q), 'That is the copper grade. The question asks for the mineral.']],
        hints: ['Take 100 t of feed as the basis.', r`Gangue recovery ⟦= \mathrm{ENT} \times R_w = ${n(e, 2)} \times ${rw}\% = ${N(e * rw, 2)}\%⟧`, 'Divide the mineral mass by the total concentrate mass.'],
        steps: [['Chalcopyrite from 100 t of feed', r`${n(g, 1)} \times ${n(R / 100, 2)} = ${N(m, 3)}\ \mathrm{t}`], ['Entrained gangue', r`${n(100 - g, 1)} \times ${n(e, 2)} \times ${n(rw / 100, 2)} = ${N(q, 3)}\ \mathrm{t}`], ['Mineral grade', r`w = \frac{${N(m, 3)}}{${N(m, 3)} + ${N(q, 3)}} = ${N(a, 1)}\%`], [`At 34.6% Cu in chalcopyrite, that is ${n(a * 0.346, 1)}% Cu.`]],
        why: 'More collector or depressant cannot fix entrainment. Less water in the froth can: deeper froth, wash water, lower air or another cleaning stage.', talk: 'How would you tell entrained gangue from gangue that truly floats, using plant data?',
        v: { g, R, rw, e }, f: v => 100 / (1 + (100 / v.g - 1) * v.e * v.rw / v.R), x: [['rw', 'R_w', 'Water recovery', '%', 1, 40, 1], ['e', r`\mathrm{ENT}`, 'Degree of entrainment', '', 0.02, 0.8, 0.02], ['R', 'R_m', 'Mineral recovery', '%', 40, 98, 1], ['g', 'x', 'Feed chalcopyrite', '%', 0.5, 8, 0.25]], out: ['Chalcopyrite in concentrate', '%'] }; },
    p => { const P = p([6, 8, 9, 10]), F = p([500, 600, 700]), W = p([12, 13, 14]), f8 = p([2000, 2500]), w = P * 1000 / F, s = w / 10 / W + 1 / Math.sqrt(f8), a = 1 / s ** 2;
      return { id: 'millgrind', topic: 'energy', title: 'What grind can this mill reach?', story: `A ball mill can put ${P} MW into the ore at ${F} t/h. Use Bond's equation, with sizes in micrometres.`, ask: 'What product size, ⟦P_{80}⟧, should you expect?', unit: 'µm', ans: a, dp: 1,
        pic: ['grind', n(f8) + ' µm', '? µm', 1], given: [['Power', P + ' MW', 'P'], ['Throughput', F + ' t/h', 'F'], ['Work index', W + ' kWh/t', 'W_i'], ['Feed size', n(f8) + ' µm', 'F_{80}']], words: ['P80', 'work index'],
        law: r`W = 10\,W_i\left(\frac{1}{\sqrt{P_{80}}} - \frac{1}{\sqrt{F_{80}}}\right)`,
        wrong: [[(10 * W / w) ** 2, r`Include the feed size term, ⟦1/\sqrt{F_{80}}⟧.`], [1 / s, r`Square the result. The equation gives ⟦1/\sqrt{P_{80}}⟧.`]],
        hints: ['Specific energy is power divided by throughput.', r`⟦\dfrac{1}{\sqrt{P_{80}}} = \dfrac{W}{10\,W_i} + \dfrac{1}{\sqrt{F_{80}}}⟧`, 'Invert and square.'],
        steps: [['Specific energy', r`W = \frac{${N(P * 1000)}\ \mathrm{kW}}{${F}\ \mathrm{t/h}} = ${N(w, 4)}\ \mathrm{kWh/t}`], ['Rearrange Bond\'s equation', r`\frac{1}{\sqrt{P_{80}}} = \frac{${N(w, 4)}}{10 \times ${W}} + \frac{1}{\sqrt{${N(f8)}}} = ${N(s, 5)}`], ['Product size, in µm', r`P_{80} = \left(\frac{1}{${N(s, 5)}}\right)^{2} = ${N(a, 1)}`]],
        why: 'Installed power, throughput, hardness and grind are tied together. Fix any three and the fourth follows, so harder ore means coarser product or fewer tonnes.', talk: r`If the work index rises by 10%, what throughput would hold the same ⟦P_{80}⟧?`,
        v: { P, F, W, f8 }, f: v => (v.P * 100 / v.F / v.W + v.f8 ** -0.5) ** -2, x: [['P', 'P', 'Mill power', 'MW', 3, 15, 0.5], ['F', 'F', 'Throughput', 't/h', 300, 1000, 20], ['W', 'W_i', 'Work index', 'kWh/t', 8, 20, 0.5], ['f8', 'F_{80}', 'Feed size', 'µm', 1000, 5000, 100]], out: ['Product size', 'µm'] }; },
    p => { const f = p([0.6, 0.8, 1]), c = p([24, 26, 28]), t = p([0.06, 0.08, 0.1]), e = p([0.005, 0.01]), R = u => c * (f - u) / (f * (c - u)) * 100, a = R(t) - R(t + e);
      return { id: 'trust', topic: 'balance', title: 'How far can you trust that recovery?', story: `Recovery is calculated by the two-product formula. The tailings assay could be ${n(e, 3)} percentage points higher than reported.`, ask: 'By how many percentage points would the calculated recovery fall?', unit: 'points', ans: a, dp: 2,
        pic: ['flow', `f = ${n(f, 1)}%`, `c = ${c}%`, `t = ${n(t, 2)} + ${n(e, 3)}%`], given: [['Feed', n(f, 1) + '%', 'f'], ['Concentrate', c + '%', 'c'], ['Tailings', n(t, 2) + '%', 't'], ['Possible error', '+' + n(e, 3) + ' points', r`\Delta t`]], words: ['recovery', 'tailings'],
        law: r`R = \frac{c\,(f - t)}{f\,(c - t)}, \qquad \frac{\partial R}{\partial t} = -\frac{c\,(c - f)}{f\,(c - t)^2}`,
        wrong: [[e / t * 100, 'That is the relative error in the assay. Carry it through the recovery formula.'], [e / f * 100, 'Good shortcut. Now use the full formula for the exact value.']],
        hints: [r`⟦R = \dfrac{c\,(f - t)}{f\,(c - t)}⟧`, r`Differentiate with respect to ⟦t⟧, or calculate ⟦R⟧ twice.`, r`As a check, ⟦\Delta R \approx -\Delta t / f⟧, but the exact value is slightly smaller.`],
        steps: [['Recovery as reported', r`R(${n(t, 2)}) = \frac{${c}\,(${n(f, 1)} - ${n(t, 2)})}{${n(f, 1)}\,(${c} - ${n(t, 2)})} = ${N(R(t), 2)}\%`], ['Recovery with the higher tailings', r`R(${n(t + e, 3)}) = ${N(R(t + e), 2)}\%`], ['Fall in recovery', r`\Delta R = ${N(a, 2)}\ \text{points}`]],
        why: 'A trial that claims a gain smaller than this has not shown anything yet. Repeat sampling and paired on-off tests are needed to see small effects.', talk: 'How many paired shifts would you need to detect a one-point gain in recovery?',
        v: { f, c, t, e }, f: v => 100 * v.c * v.e * (v.c - v.f) / (v.f * (v.c - v.t) * (v.c - v.t - v.e)), x: [['e', r`\Delta t`, 'Assay error', 'points', 0.001, 0.03, 0.001], ['f', 'f', 'Feed assay', '% Cu', 0.3, 2, 0.05], ['c', 'c', 'Concentrate assay', '% Cu', 5, 34, 1], ['t', 't', 'Tailings assay', '% Cu', 0.02, 0.2, 0.01]], out: ['Fall in recovery', 'points'] }; },
    p => { const jg = p([1, 1.2, 1.5]), d = p([1.2, 1.5, 1.8]), P = p([1, 1.3, 1.6]), F = p([0.4, 0.5, 0.6]), t = p([2, 2.5, 3]), K = p([5, 6, 7]), sb = 6 * jg / 100 / (d / 1000), k = P * 1e-4 * sb * F * 60, a = (1 - (1 + k * t) ** -K) * 100;
      return { id: 'chain', topic: 'kinetics', title: 'Chemistry, bubbles and froth in one number', story: r`The rate constant of a cell can be written as ⟦k = P\,S_b\,R_f⟧: ore floatability, bubble surface area flux and froth recovery.`, ask: `What does a bank of ${K} mixed cells recover, at ${n(t, 1)} minutes each?`, unit: '%', ans: a, dp: 1,
        pic: ['tanks', K, n(t, 1) + ' min'], given: [['Floatability', r`⟦${n(P, 1)} \times 10^{-4}⟧`, 'P'], ['Air rate', n(jg, 1) + ' cm/s', 'J_g'], ['Bubble size', n(d, 1) + ' mm', 'd_{32}'], ['Froth recovery', n(F * 100) + '%', 'R_f']], words: ['Jg', 'Sb', 'd32', 'froth recovery'],
        law: r`S_b = \frac{6 J_g}{d_{32}}, \qquad k = P S_b R_f, \qquad R = 1 - \frac{1}{(1 + k\tau)^N}`,
        wrong: [[(1 - (1 + k / F * t) ** -K) * 100, 'You left out froth recovery.'], [(1 - (1 + k / 60 * t) ** -K) * 100, r`⟦k⟧ comes out per second. Convert it to per minute.`, 'u'], [(1 - Math.exp(-k * t * K)) * 100, 'That is plug flow. The cells are mixed.']],
        hints: [r`⟦S_b = \dfrac{6 J_g}{d_{32}}⟧ in SI units.`, r`⟦k = P S_b R_f⟧ is per second. Multiply by 60.`, r`⟦R = 1 - \dfrac{1}{(1 + k\tau)^N}⟧`],
        steps: [['Bubble surface area flux', r`S_b = \frac{6 \times ${n(jg / 100, 4)}}{${n(d / 1000, 4)}} = ${N(sb, 1)}\ \mathrm{s^{-1}}`], ['Rate constant', r`k = ${n(P, 1)} \times 10^{-4} \times ${N(sb, 1)} \times ${n(F, 2)} \times 60 = ${N(k, 4)}\ \mathrm{min^{-1}}`], ['Bank recovery', r`R = 1 - \frac{1}{(1 + ${N(k * t, 4)})^{${K}}} = ${N(a, 1)}\%`]],
        why: r`Separating ⟦P⟧, ⟦S_b⟧ and ⟦R_f⟧ shows whether to change the reagents, the air or the froth. The circuit simulator is built on this equation.`, talk: r`If you could improve only one of ⟦P⟧, ⟦S_b⟧ and ⟦R_f⟧ by 10%, does it matter which?`,
        v: { P, jg, d, F: F * 100, t, K }, f: v => 100 - 100 * Math.exp(-v.K * Math.log1p(v.P * v.jg * v.F * v.t * 3.6e-3 / v.d)), x: [['jg', 'J_g', 'Air rate', 'cm/s', 0.4, 2.4, 0.1], ['d', 'd_{32}', 'Bubble size', 'mm', 0.6, 3, 0.1], ['F', 'R_f', 'Froth recovery', '%', 5, 100, 1], ['P', r`P \times 10^{4}`, 'Floatability', '', 0.2, 4, 0.1], ['t', r`\tau`, 'Time in each cell', 'min', 0.5, 6, 0.25], ['K', 'N', 'Cells', '', 1, 12, 1]], out: ['Bank recovery', '%'] }; },
    p => { const f = p([50, 52, 55]), u = p([72, 74, 76]), o = p([30, 33, 35]), D = x => (100 - x) / x, a = (D(o) - D(f)) / (D(f) - D(u)) * 100;
      return { id: 'cyclone', topic: 'circuit', title: 'Circulating load from three samples', story: `Around a cyclone in a closed grinding circuit, the feed is ${n(f, 1)}% solids, the underflow ${n(u, 1)}% and the overflow ${n(o, 1)}%, all by mass.`, ask: 'What is the circulating load, as a percentage of the overflow solids?', unit: '%', ans: a, dp: 0,
        pic: ['cyc', `${n(o, 1)}% solids`, `${n(u, 1)}% solids`], given: [['Feed', n(f, 1) + '% solids', 'x_f'], ['Underflow', n(u, 1) + '% solids', 'x_u'], ['Overflow', n(o, 1) + '% solids', 'x_o']], words: ['circulating load'],
        law: r`\frac{U}{O} = \frac{D_o - D_f}{D_f - D_u}, \qquad D = \frac{100 - x}{x}`, wrong: [[a / 100, 'That is the ratio. Give it as a percentage.', 'u'], [(f - o) / (u - f) * 100, 'Balance the water, not the percentages. Use mass of water per mass of solids.'], [1e4 / a, 'That is overflow over underflow.']],
        hints: ['Find the mass of water per mass of solids in each stream.', r`Balance solids, ⟦F = U + O⟧, and water, ⟦F D_f = U D_u + O D_o⟧.`, r`Eliminate ⟦F⟧.`],
        steps: [['Water per tonne of feed solids', r`D_f = \frac{100 - ${N(f, 1)}}{${N(f, 1)}} = ${N(D(f), 5)}`], ['Underflow', r`D_u = \frac{100 - ${N(u, 1)}}{${N(u, 1)}} = ${N(D(u), 5)}`], ['Overflow', r`D_o = \frac{100 - ${N(o, 1)}}{${N(o, 1)}} = ${N(D(o), 5)}`], ['Circulating load', r`\frac{U}{O} = \frac{${N(D(o), 5)} - ${N(D(f), 5)}}{${N(D(f), 5)} - ${N(D(u), 5)}} = ${N(a)}\%`]],
        why: 'Nobody can weigh cyclone underflow. Three samples and a water balance give its flow in minutes.', talk: 'Which of the three samples would you take most care over?',
        v: { f, u, o }, f: v => { const O = 1, d = x => 100 / x - 1, U = O * (d(v.o) - d(v.f)) / (d(v.f) - d(v.u)); return v.o < v.f && v.f < v.u ? 100 * U : NaN; }, x: [['f', 'x_f', 'Feed solids', '%', 40, 65, 0.5], ['u', 'x_u', 'Underflow solids', '%', 66, 82, 0.5], ['o', 'x_o', 'Overflow solids', '%', 20, 39, 0.5]], out: ['Circulating load', '%'] }; },
    p => { const R = p([88, 90, 92, 95]), k = p([0.8, 1, 1.2, 1.5]), t = p([4, 6, 8, 10]), z = Math.exp(-k * t), a = R * (1 - (1 - z) / (k * t));
      return { id: 'klimpel', topic: 'kinetics', title: 'When particles float at different rates', story: `A batch test fits the Klimpel model, which spreads the rate constant evenly from zero to ⟦k⟧. Here ⟦R_\\infty⟧ is ${n(R, 1)}% and ⟦k⟧ is ${n(k, 2)} min⁻¹.`, ask: `What recovery does it predict after ${n(t, 1)} minutes?`, unit: '%', ans: a, dp: 1,
        pic: ['curve', R, k, Math.min(7.6, t), '?R'], given: [['Ultimate recovery', n(R, 1) + '%', r`R_\infty`], ['Largest rate constant', n(k, 2) + ' min⁻¹', 'k'], ['Time', n(t, 1) + ' min', 't']], words: ['recovery', 'first-order rate'],
        law: r`R = R_\infty\left[1 - \frac{1 - e^{-kt}}{kt}\right]`, wrong: [[R * (1 - z), 'That is the first-order model with one rate constant.'], [a / R * 100, r`Multiply by ⟦R_\infty⟧.`]],
        hints: [r`Work out ⟦kt⟧ first.`, r`⟦e^{-kt} = ${N(z, 5)}⟧`, r`Divide ⟦1 - e^{-kt}⟧ by ⟦kt⟧ and take it from one.`],
        steps: [['Exponent', r`kt = ${N(k, 2)} \times ${N(t, 1)} = ${N(k * t, 3)}`], ['Share not yet recovered', r`\frac{1 - e^{-${N(k * t, 3)}}}{${N(k * t, 3)}} = ${N((1 - z) / (k * t), 5)}`], ['Recovery', r`R = ${N(R, 1)} \times (1 - ${N((1 - z) / (k * t), 5)}) = ${N(a, 1)}\%`]],
        why: 'Real ores hold fast and slow particles. A single rate constant fits the start of the test or the end, rarely both.', talk: 'Which model would you trust to predict long scavenging times, and why?',
        v: { R, k, t }, f: v => { const e = v.k * v.t; return v.R * (1 + Math.expm1(-e) / e); }, x: [['t', 't', 'Time', 'min', 0.5, 20, 0.5], ['k', 'k', 'Largest rate constant', 'min⁻¹', 0.1, 3, 0.05], ['R', r`R_\infty`, 'Ultimate recovery', '%', 60, 99, 1]], out: ['Recovery', '%'] }; },
    p => { const T = p([400, 700, 1000]), f = p([28, 30, 32]), u = p([55, 58, 60]), r0 = p([0.25, 0.35, 0.5]), w = T * ((100 - f) / f - (100 - u) / u), a = w / r0;
      return { id: 'settle', topic: 'balance', title: 'How big a tailings thickener?', story: `Tailings carrying ${n(T, 1)} t/h of solids arrive at ${n(f, 1)}% solids and must leave at ${n(u, 1)}%. In a settling test the solids fall at ${n(r0, 3)} m/h.`, ask: 'What is the smallest area that lets clear water rise more slowly than the solids fall?', unit: 'm²', ans: a, dp: 0,
        pic: ['thick', `${n(f, 1)}% solids`, `${n(u, 1)}% solids`], given: [['Solids', n(T, 1) + ' t/h', 'M'], ['Feed', n(f, 1) + '% solids', 'x_f'], ['Underflow', n(u, 1) + '% solids', 'x_u'], ['Settling rate', n(r0, 3) + ' m/h', 'v'], ['Water density', '1 t/m³', r`\rho_w`]], words: ['tailings'],
        law: r`A = \frac{M}{v\,\rho_w}\left(\frac{100 - x_f}{x_f} - \frac{100 - x_u}{x_u}\right)`, wrong: [[w, 'That is the overflow rate. Divide it by the settling rate.'], [T * (100 - f) / f / r0, 'Some water leaves with the underflow. Subtract it.']],
        hints: ['Find the water entering and the water leaving with the underflow.', `The rest, ${n(w, 1)} m³/h, overflows.`, 'Divide the overflow by the settling rate.'],
        steps: [['Water in the feed', r`${N(T, 1)} \times \frac{100 - ${N(f, 1)}}{${N(f, 1)}} = ${N(T * (100 - f) / f, 2)}\ \mathrm{t/h}`], ['Water in the underflow', r`${N(T, 1)} \times \frac{100 - ${N(u, 1)}}{${N(u, 1)}} = ${N(T * (100 - u) / u, 2)}\ \mathrm{t/h}`], ['Overflow', r`${N(T * (100 - f) / f, 2)} - ${N(T * (100 - u) / u, 2)} = ${N(w, 2)}\ \mathrm{m^3/h}`], ['Area', r`A = \frac{${N(w, 2)}}{${N(r0, 3)}} = ${N(a)}\ \mathrm{m^2}`]],
        why: 'If the water rises faster than the solids fall, solids leave in the overflow. A full design repeats this at every solids content between feed and underflow and takes the largest area.', talk: 'How would flocculant change the area?',
        v: { T, f, u, r: r0 }, f: v => (v.T * 100 / v.f - v.T * 100 / v.u) / v.r, x: [['r', 'v', 'Settling rate', 'm/h', 0.05, 2, 0.05], ['u', 'x_u', 'Underflow solids', '%', 45, 70, 1], ['f', 'x_f', 'Feed solids', '%', 10, 44, 1], ['T', 'M', 'Solids', 't/h', 100, 2400, 25]], out: ['Thickener area', 'm²'] }; }
  ];

  const mine = [
    p => { const F = p([800, 1200, 1500, 2000]), d = p([0.01, 0.015, 0.02, 0.03]), P = p([11000, 11500, 12000, 12500]), y = p([0.96, 0.97]), T = F * y * 24, a = T * d / 100 * P;
      return { id: 'tailsloss', topic: 'balance', title: 'The tailings assay crept up', story: `Final tailings rose by ${n(d, 3)} percentage points of copper overnight. The plant treats ${n(F)} t/h and ${n(y * 100)}% of the feed mass leaves as tailings.`, ask: 'What is the copper in that extra loss worth per day, at full metal price?', unit: '$', ans: a,
        pic: ['flow', `${n(F)} t/h`, 'concentrate', `+${n(d, 3)} points Cu`], given: [['Feed', n(F) + ' t/h', 'F'], ['Mass to tailings', n(y * 100) + '%', 'y'], ['Rise in assay', n(d, 3) + ' points', r`\Delta t`], ['Copper price', $(P) + '/t', 'p']], words: ['tailings', 'grade'],
        law: r`\text{Loss} = 24\,F\,y\,\frac{\Delta t}{100}\,p`,
        wrong: [[a / 24, 'That is per hour.', 'u'], [a * 100, 'The assay is a percentage, so divide by 100.', 'u'], [a / y, 'Use the tailings tonnage, not the feed.']],
        hints: ['Find the tailings tonnes per day.', 'Multiply by the rise in assay as a fraction to get tonnes of copper.', 'Multiply by the price.'],
        steps: [['Tailings per day', r`${N(F)} \times ${n(y, 2)} \times 24 = ${N(T)}\ \mathrm{t/d}`], ['Extra copper lost', r`${N(T)} \times \frac{${n(d, 3)}}{100} = ${N(T * d / 100, 4)}\ \mathrm{t/d}`], ['Value at full price', r`${N(T * d / 100, 4)} \times ${D(P)} = ${D(a)}\ \text{per day}`]],
        why: 'A change in the second decimal is easy to dismiss on a shift report. In money per day it is not. Payable value is lower after smelter terms.', talk: 'At what change in tailings assay should the control room call the metallurgist? What is checked first?',
        v: { F, y: y * 100, d, P }, f: v => v.F * v.y * v.d * v.P * 24e-4, x: [['d', r`\Delta t`, 'Rise in assay', 'points', 0.005, 0.1, 0.005], ['F', 'F', 'Feed', 't/h', 400, 3000, 50], ['P', 'p', 'Copper price', '$/t', 5000, 14000, 100], ['y', 'y', 'Mass to tailings', '%', 90, 99, 0.5]], out: ['Loss per day', '$'] }; },
    p => { const d = p([15, 20, 25, 30]), F = p([600, 900, 1200, 1500]), s = p([5, 10, 20]), a = d * F / (s * 10) / 60 * 1000;
      return { id: 'dosing', topic: 'circuit', title: 'Set the collector pump', story: `The target is ${d} g/t of collector on ${n(F)} t/h. The reagent plant mixes it at ${s}% by mass. Treat the solution density as 1,000 g/L.`, ask: 'What flow should the dosing pump deliver?', unit: 'mL/min', ans: a,
        pic: ['tanks', 1, d + ' g/t'], given: [['Dose', d + ' g/t', 'D'], ['Feed', n(F) + ' t/h', 'F'], ['Solution strength', s + '% by mass', 'w']], words: ['collector'],
        law: r`q = \frac{D\,F}{w\,\rho} \times \frac{1000}{60}`,
        wrong: [[a * 60 / 1000, 'That is in litres per hour.', 'u'], [d * F / 60, 'That is the flow of pure collector in g/min. Allow for the solution strength.'], [a * 60, 'That is per hour.', 'u']],
        hints: ['Find grams of collector per hour.', `A ${s}% solution holds ${s * 10} g per litre.`, 'Convert L/h to mL/min.'],
        steps: [['Collector needed', r`${d} \times ${N(F)} = ${N(d * F)}\ \mathrm{g/h}`], ['Solution flow', r`\frac{${N(d * F)}\ \mathrm{g/h}}{${s * 10}\ \mathrm{g/L}} = ${N(d * F / s / 10, 1)}\ \mathrm{L/h}`], ['In the units on the pump', r`${N(d * F / s / 10, 1)} \times \frac{1000}{60} = ${N(a)}\ \mathrm{mL/min}`]],
        why: 'A wrong solution strength gives a wrong dose even when the pump is set correctly. Check both, with a timed measuring cylinder.', talk: 'When was the last bucket-and-stopwatch check on each reagent point? Who records it?',
        v: { d, F, s }, f: v => 5 / 3 * v.d * v.F / v.s, x: [['d', 'D', 'Dose', 'g/t', 5, 60, 1], ['F', 'F', 'Feed', 't/h', 300, 2500, 50], ['s', 'w', 'Solution strength', '%', 1, 30, 1]], out: ['Pump flow', 'mL/min'] }; },
    p => { const F = p([1000, 1200, 1500]), s = p([250, 320, 400, 480]), c = p([350, 450, 600]), a = (s + c) / F * 100;
      return { id: 'circload', topic: 'circuit', title: 'What is the rougher really treating?', story: `Fresh feed is ${n(F)} t/h. A survey finds ${s} t/h of scavenger concentrate and ${c} t/h of cleaner tailings returning to the rougher feed.`, ask: 'What is the circulating load, as a percentage of fresh feed?', unit: '%', ans: a, dp: 1,
        pic: ['join', `${n(F)} t/h fresh`, `${s + c} t/h returning`], given: [['Fresh feed', n(F) + ' t/h', 'F'], ['Scavenger concentrate', s + ' t/h', 'S'], ['Cleaner tailings', c + ' t/h', 'T_c']], words: ['circulating load'],
        law: r`\mathrm{CL} = \frac{S + T_c}{F} \times 100\%`,
        wrong: [[(s + c) / (F + s + c) * 100, 'You divided by total rougher feed. The question is relative to fresh feed.'], [(F + s + c) / F * 100, 'That includes the fresh feed itself.']],
        hints: ['Add the returning streams.', 'Divide by fresh feed only.', 'Multiply by 100.'],
        steps: [['Returning solids', r`${s} + ${c} = ${N(s + c)}\ \mathrm{t/h}`], ['Circulating load', r`\frac{${N(s + c)}}{${N(F)}} \times 100\% = ${N(a, 1)}\%`], [`The rougher is really treating ${n(F + s + c)} t/h.`]],
        why: 'A growing circulating load shortens rougher residence time without any change on the feed weightometer.', talk: 'Which operating changes would raise the circulating load over a shift? How would you see it on the screens?',
        v: { F, s, c }, f: v => v.s * 100 / v.F + v.c * 100 / v.F, x: [['c', 'T_c', 'Cleaner tailings', 't/h', 0, 1500, 10], ['s', 'S', 'Scavenger concentrate', 't/h', 0, 1000, 10], ['F', 'F', 'Fresh feed', 't/h', 500, 2500, 50]], out: ['Circulating load', '%'] }; },
    p => { const L = p([8, 10, 12]), t = p([6, 7, 8, 9]), d = p([1.2, 1.4, 1.6, 1.8]), j = L / t, a = 6 * (j / 100) / (d / 1000);
      return { id: 'gas', topic: 'fluids', title: 'Gas dispersion check', story: `In a rougher cell, rising air fills ${L} cm of a gas velocity probe in ${t} s. The bubble viewer gives the mean bubble size.`, ask: 'What is the bubble surface area flux?', unit: 's⁻¹', ans: a, dp: 1,
        pic: ['rise', `d_32 = ${n(d, 1)} mm`], given: [['Tube length', L + ' cm', 'L'], ['Time', t + ' s', 't'], ['Mean bubble size', n(d, 1) + ' mm', 'd_{32}']], words: ['Jg', 'Sb', 'd32'],
        law: r`J_g = \frac{L}{t}, \qquad S_b = \frac{6 J_g}{d_{32}}`,
        wrong: [[a / 6, 'The factor of 6 is missing.'], [6 * j / d, r`Use the same length unit for ⟦J_g⟧ and ⟦d_{32}⟧.`, 'u']],
        hints: [r`⟦J_g⟧ is the tube length divided by the time.`, r`Put ⟦J_g⟧ in m/s and ⟦d_{32}⟧ in m.`, r`⟦S_b = \dfrac{6 J_g}{d_{32}}⟧`],
        steps: [['Superficial gas velocity', r`J_g = \frac{${L}\ \mathrm{cm}}{${t}\ \mathrm{s}} = ${N(j, 3)}\ \mathrm{cm/s} = ${N(j / 100, 5)}\ \mathrm{m/s}`], ['Bubble surface area flux', r`S_b = \frac{6 \times ${N(j / 100, 5)}}{${n(d / 1000, 4)}} = ${N(a, 1)}\ \mathrm{s^{-1}}`]],
        why: r`The flotation rate rises with ⟦S_b⟧. Comparing it cell by cell shows worn impellers and blocked air lines that the total air flow hides.`, talk: 'If one cell reads far below its neighbours, what would you inspect first?',
        v: { L, t, d }, f: v => 60 * v.L / (v.t * v.d), x: [['d', 'd_{32}', 'Bubble size', 'mm', 0.6, 3, 0.1], ['t', 't', 'Fill time', 's', 3, 20, 0.5], ['L', 'L', 'Tube length', 'cm', 5, 20, 1]], out: ['Bubble surface area flux', 's⁻¹'] }; },
    p => { const F = p([800, 1000, 1500]), W = p([12, 14, 16]), a1 = p([90, 100, 106]), a2 = p([125, 135, 150]), q = 1 / Math.sqrt(a1) - 1 / Math.sqrt(a2), a = 10 * W * q * F;
      return { id: 'coarser', topic: 'energy', title: 'Coarser grind, smaller bill', story: `The plant is considering a grind of ${a2} µm instead of ${a1} µm at ${n(F)} t/h.`, ask: 'How much mill power would that save, by Bond\'s equation?', unit: 'kW', ans: a,
        pic: ['grind', a1 + ' µm', a2 + ' µm'], given: [['Throughput', n(F) + ' t/h', 'F'], ['Work index', W + ' kWh/t', 'W_i'], ['Grind now', a1 + ' µm', 'P_{80,1}'], ['Grind proposed', a2 + ' µm', 'P_{80,2}']], words: ['P80', 'work index'],
        law: r`\Delta P = 10\,W_i F\left(\frac{1}{\sqrt{P_{80,1}}} - \frac{1}{\sqrt{P_{80,2}}}\right)`,
        wrong: [[a / F, 'That is kWh per tonne. Multiply by throughput.'], [a / 10, 'Bond\'s equation has a factor of 10.']],
        hints: ['The feed size term cancels when you take the difference.', r`⟦\dfrac{1}{\sqrt{${a1}}} - \dfrac{1}{\sqrt{${a2}}} = ${N(q, 5)}⟧`, 'Multiply by 10, the work index and the throughput.'],
        steps: [['Energy saved per tonne', r`\Delta W = 10 \times ${W}\left(\frac{1}{\sqrt{${a1}}} - \frac{1}{\sqrt{${a2}}}\right) = ${N(a / F, 3)}\ \mathrm{kWh/t}`], ['Power saved', r`${N(a / F, 4)} \times ${N(F)} = ${N(a)}\ \mathrm{kW}`]],
        why: 'The saving is only half the question. A coarser grind frees less copper, so compare it with the recovery you would lose.', talk: 'What test work would you want before changing the grind target?',
        v: { F, W, a1, a2 }, f: v => 10 * v.W * v.F * (v.a1 ** -0.5 - v.a2 ** -0.5), x: [['a2', 'P_{80,2}', 'Grind proposed', 'µm', 107, 220, 1], ['a1', 'P_{80,1}', 'Grind now', 'µm', 50, 124, 1], ['W', 'W_i', 'Work index', 'kWh/t', 8, 20, 0.5], ['F', 'F', 'Throughput', 't/h', 400, 2500, 50]], out: ['Power saved', 'kW'] }; },
    p => { const T = p([950, 1150, 1450]), a1 = p([50, 52, 55]), a2 = p([58, 60, 62]), w = u => T * (100 - u) / u, a = w(a1) - w(a2);
      return { id: 'thickener', topic: 'balance', title: 'Thickener underflow and water', story: `Tailings solids are ${n(T)} t/h. The thickener underflow is ${a1}% solids by mass. The team believes it can reach ${a2}%.`, ask: 'How much more water would be recovered?', unit: 'm³/h', ans: a,
        pic: ['share', a1, 'Solids', 'Water lost to the dam'], given: [['Solids', n(T) + ' t/h', 'M_s'], ['Underflow now', a1 + '%', 'x_1'], ['Target', a2 + '%', 'x_2']], words: ['tailings', 'slurry'],
        law: r`\Delta W = M_s\left(\frac{1 - x_1}{x_1} - \frac{1 - x_2}{x_2}\right)`,
        wrong: [[T * (a2 - a1) / 100, r`Water per tonne of solids is ⟦\frac{1 - x}{x}⟧, not ⟦1 - x⟧.`], [w(a2), 'That is the water still lost at the target.']],
        hints: [r`Water per tonne of solids is ⟦\dfrac{1 - x}{x}⟧.`, 'Work it out before and after.', 'Subtract. One tonne of water is 1 m³.'],
        steps: [['Water lost now', r`${N(T)} \times \frac{${n(1 - a1 / 100, 2)}}{${n(a1 / 100, 2)}} = ${N(w(a1), 1)}\ \mathrm{m^3/h}`], ['Water lost at the target', r`${N(T)} \times \frac{${n(1 - a2 / 100, 2)}}{${n(a2 / 100, 2)}} = ${N(w(a2), 1)}\ \mathrm{m^3/h}`], ['Extra water recovered', r`\Delta W = ${N(a)}\ \mathrm{m^3/h}`]],
        why: 'Underflow density is often the largest lever on a site\'s water make-up. Denser underflow also needs more rake torque and pump pressure.', talk: 'What limits our underflow density today: flocculant, rake torque, pumps or habit?',
        v: { T, a1, a2 }, f: v => 100 * v.T * (1 / v.a1 - 1 / v.a2), x: [['a2', 'x_2', 'Target underflow', '% solids', 56, 75, 1], ['a1', 'x_1', 'Underflow now', '% solids', 35, 57, 1], ['T', 'M_s', 'Solids', 't/h', 300, 2500, 50]], out: ['Water recovered', 'm³/h'] }; },
    p => { const c = p([25, 30, 35, 40]), K = p([5, 6, 7, 8]), l = (1 - c / 100) ** (K - 1), a = (1 - l) * 100, b = (1 - (1 - c / 100) ** K) * 100;
      return { id: 'celldown', topic: 'circuit', title: 'One cell is down', story: `Each cell in a rougher bank recovers ${c}% of the copper that enters it. One of the ${K} cells is bypassed for maintenance. Assume the others do not change.`, ask: 'What is the recovery of the bank now?', unit: '%', ans: a, dp: 1,
        pic: ['tanks', K, c + '%', 1], given: [['Each cell', c + '%', 'r'], ['Cells running', `${K - 1} of ${K}`, 'N']], words: ['cell', 'recovery'],
        law: r`R = 1 - (1 - r)^{N}`,
        wrong: [[b, `That is with all ${K} cells running.`], [100 - a, 'That is what is lost.'], [b * (K - 1) / K, 'Recovery is not shared equally between cells.']],
        hints: ['Follow what is left behind, not what is recovered.', `Each cell leaves ${100 - c}% of its feed.`, r`Work out ⟦1 - ${n(1 - c / 100, 2)}^{${K - 1}}⟧.`],
        steps: [[`Copper left after ${K - 1} cells`, r`(1 - ${n(c / 100, 2)})^{${K - 1}} = ${N(l, 4)}`], ['Recovery now', r`R = 1 - ${N(l, 4)} = ${N(a, 1)}\%`], ['Recovery with every cell running', r`1 - ${n(1 - c / 100, 2)}^{${K}} = ${N(b, 1)}\%`], [`The stoppage costs ${n(b - a, 1)} points.`]],
        why: 'Later cells add less each, so losing one costs less than its share. The remaining cells can win some back with more air or a shallower froth.', talk: 'Which cell would you rather lose: the first or the last? Does it matter in this model, and on our plant?',
        v: { c, K: K - 1 }, f: v => 100 * -Math.expm1(v.K * Math.log1p(-v.c / 100)), x: [['K', 'N', 'Cells running', '', 1, 12, 1], ['c', 'r', 'Recovery per cell', '%', 5, 70, 1]], out: ['Bank recovery', '%'] }; },
    p => { const Q = p([2200, 2800, 3300, 3900]), t = p([12, 14, 16, 18]), V = p([130, 160, 200, 300]), x = Q / 60 * t / (V * 0.85), a = Math.ceil(x - 1e-9), w = Math.ceil(Q / 60 * t / V);
      return { id: 'order', topic: 'kinetics', title: 'How many cells to order?', story: `An expansion will send ${n(Q)} m³/h to the roughers. Scaled test work calls for ${t} minutes. Air and fittings take 15% of each cell.`, ask: 'How many cells are needed?', unit: 'cells', ans: a, exact: true,
        pic: ['tanks', 1, V + ' m³ each, how many?'], given: [['Flow', n(Q) + ' m³/h', 'Q'], ['Residence time', t + ' min', r`\tau`], ['Cell volume', V + ' m³', 'V'], ['Usable fraction', '0.85', r`1 - \varepsilon`]], words: ['cell', 'residence time'],
        law: r`N = \left\lceil \frac{Q\,\tau}{V(1 - \varepsilon)} \right\rceil`,
        wrong: [...(a > 1 ? [[a - 1, 'Round up. One cell fewer falls short of the time required.']] : []), ...(w < a - 1 ? [[w, 'Allow for the 15% that is not slurry.']] : [])],
        hints: ['Convert the flow to m³/min.', r`Pulp volume is ⟦Q\tau⟧.`, 'Divide by the usable volume of a cell and round up.'],
        steps: [['Pulp volume needed', r`Q\tau = \frac{${N(Q)}}{60} \times ${t} = ${N(Q / 60 * t)}\ \mathrm{m^3}`], ['Number of cells', r`\frac{${N(Q / 60 * t)}}{${V} \times 0.85} = ${N(x, 2)}`], ['Round up', r`N = ${a}`]],
        why: 'Fewer, larger cells cost less per cubic metre, but a very short bank lets more slurry short-circuit.', talk: 'What else besides residence time should decide the number of cells?',
        v: { Q, t, V }, f: v => v.Q * v.t / (51 * v.V), x: [['V', 'V', 'Cell volume', 'm³', 50, 500, 10], ['Q', 'Q', 'Flow', 'm³/h', 1000, 6000, 100], ['t', r`\tau`, 'Residence time', 'min', 5, 30, 1]], out: ['Cells, before rounding up', ''] }; },
    p => { const M = Model, B = M.base();
      for (let q = 0; q < 80; q++) {
        const x = { ...B, collector: p([6, 8, 10, 22, 36]), jg: p([0.7, 0.9, 1.4, 1.9]), froth: p([7, 10, 16, 24]), ph: p([9.8, 10.4, 10.9, 11.2]), p80: p([110, 120, 140]) }, r0 = M.run(x);
        const o = [['Add half as much collector again', { collector: x.collector * 1.5 }], ['Raise the pH by 0.5 with lime', { ph: x.ph + 0.5 }], ['Raise the air rate by 0.4 cm/s', { jg: x.jg + 0.4 }], ['Deepen the froth by 6 cm', { froth: x.froth + 6 }]].map(([t, c]) => { const u = M.run({ ...x, ...c }); return { t, r: u, d: u.margin - r0.margin }; });
        const s = o.map(v => v.d).sort((a, b) => b - a), a = o.findIndex(v => v.d === s[0]);
        if (s[0] < 0.4 || s[0] - s[1] < 0.35) continue;
        return { id: 'onechange', topic: 'circuit', title: 'One change this shift', story: `The simulated circuit is making ${n(r0.recovery * 100, 1)}% recovery at ${n(r0.grade * 100, 1)}% Cu, and the concentrate is ${r0.pyrite < 0.01 ? 'under 1' : n(r0.pyrite * 100)}% pyrite. You may change one thing.`, ask: 'Which change earns the most per tonne of ore?', choice: o.map(v => v.t), ans: a,
          pic: ['share', r0.pyrite * 100, 'Pyrite', 'Rest of the concentrate'], given: [['Collector', x.collector + ' g/t', 'D'], ['Air rate', n(x.jg, 1) + ' cm/s', 'J_g'], ['Froth depth', x.froth + ' cm', 'H_f'], ['Pulp pH', n(x.ph, 1)], ['Grind', x.p80 + ' µm', 'P_{80}']], words: ['recovery', 'collector', 'Jg'],
          law: r`k = P\,S_b\,R_f`, wrong: [], hints: ['Is the main problem lost copper or a dirty concentrate?', 'Plenty of pyrite means a dirty concentrate. Little pyrite with low recovery means copper is being lost.', 'Lime and a deeper froth clean the concentrate. More collector and more air float more of everything.'],
          steps: o.map(v => [`${v.t}: margin ${v.d < 0 ? '−' : '+'}$${Math.abs(v.d).toFixed(2)}/t, recovery ${n(v.r.recovery * 100, 1)}%, grade ${n(v.r.grade * 100, 1)}% Cu`]),
          why: 'These results come from an illustrative model, not your plant. The habit is what carries over: name the main problem before choosing the lever.', talk: 'Which of these four would your shift reach for first, and what evidence supports it?',
          v: x, f: v => M.run(v).margin, x: [['collector', 'D', 'Collector', 'g/t', 4, 80, 1], ['jg', 'J_g', 'Air rate', 'cm/s', 0.6, 2.8, 0.05], ['froth', 'H_f', 'Froth depth', 'cm', 5, 40, 1], ['ph', r`\mathrm{pH}`, 'Pulp pH', '', 8, 12, 0.1], ['p80', 'P_{80}', 'Grind', 'µm', 50, 220, 2]], out: ['Margin', '$/t ore'] };
      }
      return mine[6](p); },
    p => { const P = p([11000, 11500, 12000]), g = p([22, 24, 26, 28]), R = p([86, 88, 90]), f = p([0.6, 0.8, 1]), c = p([60, 90, 120]), y = f * R / g / 100, u = Math.min(g * 0.965, g - 1), val = u / 100 * P, a = y * (val - c);
      return { id: 'nsr', topic: 'balance', title: 'What is a tonne of ore worth?', story: `Ore at ${n(f, 2)}% Cu gives ${n(R, 1)}% recovery into concentrate at ${n(g, 1)}% Cu. The smelter pays for 96.5% of the copper but always keeps at least 1 percentage point. Smelting and freight together cost $${n(c, 1)} per tonne of concentrate.`, ask: 'What is the net smelter return per tonne of ore?', unit: '$/t ore', ans: a, dp: 2,
        pic: ['flow', `${n(f, 2)}% Cu`, `${n(g, 1)}% Cu`, 'Tailings'], given: [['Head grade', n(f, 2) + '%', 'f'], ['Recovery', n(R, 1) + '%', 'R'], ['Concentrate grade', n(g, 1) + '%', 'c'], ['Copper price', '$' + n(P) + '/t', 'p'], ['Smelting and freight', '$' + n(c, 1) + '/t', 'T_c']], words: ['recovery', 'concentrate'],
        law: r`\mathrm{NSR} = \frac{f R}{100\,c}\left(\frac{c_{\mathrm{paid}}}{100}\,p - T_c\right)`, wrong: [[val - c, 'That is per tonne of concentrate. Multiply by the concentrate made per tonne of ore.', 'u'], [f * R / 1e4 * P, 'That is the metal value before the smelter takes its share.'], [y * (g / 100 * P - c), 'The smelter does not pay for all the copper.']],
        hints: ['Find the tonnes of concentrate per tonne of ore.', `The smelter pays for ${n(u, 3)}% Cu, the smaller of 96.5% of the grade and the grade less 1.`, 'Value one tonne of concentrate, subtract the charges, then scale to one tonne of ore.'],
        steps: [['Concentrate per tonne of ore', r`\frac{${N(f, 2)} \times ${N(R, 1)}}{100 \times ${N(g, 1)}} = ${N(y, 6)}`], ['Payable value of the concentrate', r`\frac{${N(u, 5)}}{100} \times ${N(P)} = ${N(val, 2)}`], ['Net smelter return', r`${N(y, 6)} \times (${N(val, 2)} - ${N(c, 1)}) = ${N(a, 2)}`]],
        why: 'Recovery and grade meet in this one number. It is what the operating point should maximise, after reagents and power.', talk: 'If one more point of recovery costs one point of grade, is it worth taking?',
        v: { P, g, R, f, c }, f: v => v.f * v.R / v.g / 100 * (Math.min(0.965 * v.g, v.g - 1) * v.P / 100 - v.c), x: [['g', 'c', 'Concentrate grade', '%', 15, 34, 0.5], ['R', 'R', 'Recovery', '%', 60, 97, 0.5], ['P', 'p', 'Copper price', '$/t', 5000, 15000, 100], ['f', 'f', 'Head grade', '%', 0.3, 1.6, 0.05], ['c', 'T_c', 'Smelting and freight', '$/t', 0, 250, 5]], out: ['Net smelter return', '$/t ore'] }; },
    p => { const C = p([40, 60, 80, 100]), dm = p([10, 12, 15, 20]), s = p([5, 8, 10]), a = C * (dm / 10) ** 3 / (s / 100) ** 2 / 1000;
      return { id: 'gy', topic: 'balance', title: 'How much sample is enough?', story: `Belt samples of crushed ore have a top size of ${n(dm, 1)} mm. The sampling constant for this ore is ${n(C, 1)} g/cm³. You want the fundamental sampling error to be no more than ${n(s, 1)}% relative, as one standard deviation.`, ask: 'What is the smallest sample, by Gy\'s formula?', unit: 'kg', ans: a, dp: 1,
        pic: ['share', 30, 'Sample', 'Belt'], given: [['Sampling constant', n(C, 1) + ' g/cm³', 'C'], ['Top size', n(dm, 1) + ' mm', 'd'], ['Relative error', n(s, 1) + '%', r`\sigma`]], words: [],
        law: r`M = \frac{C\,d^{3}}{\sigma^{2}}`, wrong: [[a * 1000, 'That is in grams.', 'u'], [C * dm ** 3 / (s / 100) ** 2 / 1000, 'The constant uses centimetres, so convert the top size.', 'u'], [a * s / 100, 'The error is squared.']],
        hints: ['Convert the top size to centimetres.', 'Write the error as a fraction and square it.', 'The answer comes out in grams.'],
        steps: [['Sample mass in grams', r`M = \frac{${N(C, 1)} \times ${N(dm / 10, 3)}^{3}}{${N(s / 100, 4)}^{2}} = ${N(a * 1000, 1)}\ \mathrm{g}`], ['In kilograms', r`${N(a * 1000, 1)} \times 10^{-3} = ${N(a, 1)}\ \mathrm{kg}`]],
        why: 'Halving the top size cuts the sample needed by eight. That is why samples are crushed before they are split.', talk: 'Which errors does this formula leave out?',
        v: { C, d: dm, s }, f: v => 10 * v.C * (v.d / 10) ** 3 / v.s ** 2, x: [['d', 'd', 'Top size', 'mm', 1, 50, 1], ['s', r`\sigma`, 'Relative error', '%', 1, 25, 0.5], ['C', 'C', 'Sampling constant', 'g/cm³', 5, 200, 5]], out: ['Smallest sample', 'kg'] }; },
    p => { const T = p([60, 90, 110, 130]), L = p([80, 100, 120]), Ar = p([200, 250, 300]), a = T / L;
      return { id: 'lip', topic: 'circuit', title: 'Is the froth launder overloaded?', story: `A rougher bank makes ${n(T, 1)} t/h of concentrate solids over ${n(L, 1)} m of launder lip. Its froth area is ${n(Ar)} m².`, ask: 'What is the lip loading?', unit: 't/h per m', ans: a, dp: 2,
        pic: ['tanks', 5, 'Froth over the lip'], given: [['Concentrate solids', n(T, 1) + ' t/h', 'M_c'], ['Lip length', n(L, 1) + ' m', 'L'], ['Froth area', n(Ar) + ' m²', 'A']], words: ['concentrate', 'froth recovery'],
        law: r`\mathrm{LL} = \frac{M_c}{L}`, wrong: [[T / Ar, 'That is the froth carry rate, per square metre. Lip loading is per metre of lip.'], [L / T, 'Turn the ratio over.']],
        hints: ['One of the figures given is not needed.', 'Lip loading is a mass flow over a length.', 'Divide the solids by the lip length.'],
        steps: [['Lip loading', r`\mathrm{LL} = \frac{${N(T, 1)}}{${N(L, 1)}} = ${N(a, 2)}`], ['For comparison, froth carry rate per square metre', r`\frac{${N(T, 1)}}{${N(Ar)}} = ${N(T / Ar, 3)}`]],
        why: 'When a lip carries too much, froth backs up, bubbles burst and collected mineral drops back. Extra launders can help more than extra air.', talk: 'What would you look for on the froth surface before changing the launders?',
        v: { T, L }, f: v => v.T / v.L, x: [['T', 'M_c', 'Concentrate solids', 't/h', 10, 250, 5], ['L', 'L', 'Lip length', 'm', 20, 250, 5]], out: ['Lip loading', 't/h per m'] }; }
  ];

  const BANK = { foundation, advanced, mine };
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };
  const make = (level, i, seed) => { const r = rng(hash(seed)); r(); const picks = [], q = BANK[level][i](a => { const c = a[Math.floor(r() * a.length)]; picks.push(c); return c; }); q.src = { level, i, picks }; return q; };
  // Which choice in a template sets which input, found by changing one choice at a time
  const KEYS = {};
  function keysOf(level, i) {
    const id = level + i; if (KEYS[id]) return KEYS[id];
    const opt = [], b = BANK[level][i], at = (j, m) => { let c = 0; return b(a => { const w = c++; if (opt.length <= w) opt.push(a.length === 1 && typeof a[0] === 'number' ? [a[0], a[0] * 1.1 || 1] : a); return opt[w][w === j ? m : 0]; }).v; }, v0 = at(-1, 0), map = {}, clash = {};
    if (INDEX[level][i].id === 'onechange') return KEYS[id] = {};
    opt.slice().forEach((a, j) => { if (a.length < 2 || typeof a[0] !== 'number') return;
      const v1 = at(j, 1), ch = Object.keys(v0).filter(k => v1[k] !== v0[k]); if (ch.length !== 1) return;
      const k = ch[0], s = (v1[k] - v0[k]) / (a[1] - a[0]), z = v0[k] - s * a[0]; if (map[k] || a.some((o, m) => Math.abs(at(j, m)[k] - z - s * o) > 1e-9 * Math.abs(o))) clash[k] = 1; else map[k] = { j, s, z }; });
    for (const k in clash) delete map[k]; return KEYS[id] = map;
  }
  // The same problem with other figures: wording, drawing and worked steps are all rebuilt. null if a figure is not free.
  function remake(q, v) {
    if (!q.src) return null; const m = keysOf(q.src.level, q.src.i), p = q.src.picks.slice();
    for (const k in v) if (v[k] !== q.v[k]) { if (!m[k]) return null; p[m[k].j] = +(q.src.picks[m[k].j] + (v[k] - q.v[k]) / m[k].s).toPrecision(12); }
    let c = 0; typed = [...p.flat(), ...Object.values(v)].filter(t => typeof t === 'number' && t).map(Math.abs); try { const o = BANK[q.src.level][q.src.i](() => p[c++]); o.src = q.src; return isFinite(o.ans) && Object.keys(v).every(k => Math.abs(o.v[k] - v[k]) <= 1e-9 * Math.abs(v[k])) ? o : null; } catch { return null; } finally { typed = null; }
  }
  // Every template once per cycle, in a shuffled order that never repeats across the join
  // Problems added on 24 December 2026 join from that day, so every earlier day keeps its problem
  const OLD = { foundation: 8, advanced: 9, mine: 9 }, CUT = 357;
  function order(level, cycle, L = BANK[level].length) {
    const r = rng(hash(level + '#' + cycle)), o = Array.from({ length: L }, (_, i) => i);
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  }
  const dayNo = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) - 20454;   // 1 Jan 2026 = 0
  function daily(level, date) {
    const k = dayNo(date), at = k => { const old = k < CUT, L = old ? OLD[level] : BANK[level].length, z = old ? k : k - CUT, c = Math.floor(z / L), i = z - c * L, tag = old ? c : 'b' + c, o = order(level, tag, L);
      const prev = old ? order(level, c - 1, L)[L - 1] : c ? order(level, 'b' + (c - 1), L)[L - 1] : at(CUT - 1);
      if (prev === o[0]) [o[0], o[1]] = [o[1], o[0]]; return o[i]; };
    return make(level, at(k), level + ':' + k);
  }
  // Which templates carry which topic, found once by building each
  const INDEX = Object.fromEntries(Object.entries(BANK).map(([l, b]) => [l, b.map((_, i) => { const q = make(l, i, 'index'); return { i, id: q.id, topic: q.topic, title: q.title }; })]));
  function extra(level, seed, topic, id) {
    let c = INDEX[level].filter(q => (!topic || q.topic === topic) && (!id || q.id === id)); if (!c.length) c = INDEX[level];
    const u = rng(hash('x' + seed)); return make(level, c[Math.floor(u() * c.length)].i, 'practice' + seed);
  }
  // Verdict on an answer. kind: u = units or decimal point, c = method, a = arithmetic or unknown
  function check(q, v) {
    if (q.choice) return v === q.ans ? { ok: true } : { ok: false, kind: 'c', msg: 'Not the best one. Ask whether this circuit is losing copper or collecting too much pyrite.' };
    const near = a => Math.abs(v - a) <= Math.max(Math.abs(a) * 0.01, 1e-9), tol = q.exact ? 1e-9 : Math.max(Math.abs(q.ans) * 0.01, 0.5 * 10 ** -(q.dp || 0) * (Number.isInteger(+q.ans.toFixed(6)) ? 0.2 : 1)), off = Math.abs(v - q.ans);
    if (off <= tol && !q.wrong.some(([w]) => Math.abs(v - w) < off)) return { ok: true, off: off / Math.abs(q.ans) };
    for (const [w, m, k] of q.wrong) if (near(w)) return { ok: false, kind: k || 'c', msg: m };
    if (!q.exact) for (const e of [1, 2, 3, 6]) for (const s of [1, -1]) if (near(q.ans * 10 ** (s * e))) return { ok: false, kind: 'u', msg: 'The digits are right. Check your units and the decimal point.' };
    if (near(-q.ans)) return { ok: false, kind: 'a', msg: 'Right size, wrong sign.' };
    const g = Math.abs(v - q.ans) / Math.abs(q.ans);
    return { ok: false, kind: 'a', msg: (g < 0.05 ? 'Very close. Keep more digits in the middle steps.' : v > q.ans ? 'Too high.' : 'Too low.') + (g > 4 ? ' It is far off, so check the units first.' : '') };
  }
  // Calculator for the answer box: + − × ÷ ^ ( ) sqrt ln log exp sin cos tan (degrees), pi, 1.2e-3, 3 × 10^-4.
  // Returns the value and the same expression as TeX, so the page can show it set like a book.
  function parse(src) {
    let s = src.trim().replace(/[\s$]/g, '').replace(/−|–/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/%$/, '');
    if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); s = s.replace(/(\d),(?=\d{3})/g, '$1').toLowerCase();
    let i = 0; const bad = { v: NaN, t: '' }, show = a => a.par ? `\\left(${a.t}\\right)` : a.t, eat = c => s.startsWith(c, i) && (i += c.length, true);
    const FN = { sqrt: [Math.sqrt, t => `\\sqrt{${t}}`], ln: [Math.log, t => `\\ln\\left(${t}\\right)`], log: [Math.log10, t => `\\log_{10}\\left(${t}\\right)`], exp: [Math.exp, t => `e^{${t}}`], sin: [x => Math.sin(rad(x)), t => `\\sin\\left(${t}^\\circ\\right)`], cos: [x => Math.cos(rad(x)), t => `\\cos\\left(${t}^\\circ\\right)`], tan: [x => Math.tan(rad(x)), t => `\\tan\\left(${t}^\\circ\\right)`] };
    const sum = () => { let a = prod(), b; for (;;) if (eat('+')) { b = prod(); a = { v: a.v + b.v, t: show(a) + '+' + show(b) }; } else if (eat('-')) { b = prod(); a = { v: a.v - b.v, t: show(a) + '-' + show(b) }; } else return a; };
    const times = (a, b) => ({ v: a.v * b.v, t: show(a) + '\\times ' + show(b) });
    const prod = () => { let a = sign(), b; for (;;) if (s.startsWith('**', i)) return bad; else if (eat('*')) a = times(a, sign()); else if (eat('/')) { b = sign(); a = { v: a.v / b.v, t: `\\frac{${a.t}}{${b.t}}` }; } else if (s[i] === '(' || /[a-z]/.test(s[i] || '')) a = times(a, pow()); else return a; };
    const sign = () => { if (eat('-')) { const a = sign(); return { v: -a.v, t: '-' + show(a) }; } return eat('+') ? sign() : pow(); };
    const pow = () => { const a = atom(); if (!eat('^')) return a; const b = sign(); return { v: a.v ** b.v, t: `{${show(a)}}^{${b.t}}` }; };
    const atom = () => { if (eat('(')) { const a = sum(); return eat(')') ? { v: a.v, t: a.t, par: true } : bad; }
      for (const k in FN) if (eat(k)) { const a = atom(); return { v: FN[k][0](a.v), t: FN[k][1](a.t) }; }
      if (eat('pi')) return { v: Math.PI, t: '\\pi' };
      const m = /^(\d+\.?\d*|\.\d+)(?:e([+-]?\d+))?/.exec(s.slice(i)); if (!m) { i = s.length + 1; return bad; } i += m[0].length; return { v: +m[0], t: m[2] ? `${m[1]}\\times 10^{${+m[2]}}` : m[1] }; };
    if (!s) return bad; const a = sum(); return i === s.length && isFinite(a.v) ? { v: a.v, t: show(a), plain: /^-?[\d.]+$/.test(s) } : bad;
  }
  const calc = s => parse(s).v;
  // Percentage change in the answer for a 1% rise in each input, largest first
  function influence(q, v = q.v) {
    return q.x.map(([k, sym, name]) => { const h = Math.abs(v[k]) * 1e-3 || 1e-6, y = q.f(v), d = (q.f({ ...v, [k]: v[k] + h }) - q.f({ ...v, [k]: v[k] - h })) / (2 * h); return { k, sym, name, e: d * v[k] / Math.abs(y) }; }).filter(e => isFinite(e.e)).sort((a, b) => Math.abs(b.e) - Math.abs(a.e));
  }
  return { LEVELS, TOPICS, SYMBOL, WORDS, BANK, INDEX, daily, extra, remake, keysOf, check, calc, parse, influence, dayNo, n };
})();
if (typeof module !== 'undefined') module.exports = Problems;
