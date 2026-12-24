/* The Python page: checks the circuit on screen, finds the settings that matter, fits a laboratory test and runs the visitor's own program. */
const PyPage = (() => {
  const FILES = [['flotation.py', 'One flotation bank, written again from the formulas.'], ['balance.py', 'Adds up every machine and the whole plant.'], ['sensitivity.py', 'Moves each setting and works the bank out again.'], ['lab_fit.py', 'Fits four rate models to a laboratory test.'], ['fit_minerals.py', 'Fits seven minerals to plant results with SciPy. Runs on a computer, not in the page.'], ['check_simulator.py', 'Checks banks and balances on hundreds of random plants. Runs on a computer.'], ['bridge.js', 'Lets Python run the simulator through Node.js.']];
  const START = `# banks: the flotation banks of your circuit, with the feed of each one
# bank(b): works out one bank and gives recovery, grade, solids, minutes and profile
from flotation import bank
from show import plot

b = banks[0]
air = [0.6 + i / 10 for i in range(17)]
runs = [bank({**b, "jg": a}) for a in air]

print(b["name"])
for a, r in list(zip(air, runs))[::4]:
    print(f"  air {a:.1f} cm/s   recovery {r['recovery'] * 100:5.1f}%   concentrate {r['solids']:6.1f} t/h")

plot(air, [100 * r["recovery"] for r in runs], x_title="Air rate, cm/s", y_title="Recovery, %")
`, TEST = '0.5  28.0\n1    46.5\n2    68.0\n4    82.5\n8    88.5\n15   90.0';
  return (root, { esc, n, board, plant }) => {
    const $ = i => root.querySelector('#' + i); let built = false, cur = FILES[0][0], busy = false, chart = null, fit = null;
    const circuit = () => $('pyc').value === 'board' ? board() : plant(), oops = m => Error(m), say = (t, bad) => { $('pys').textContent = t; $('pys').classList.toggle('no', !!bad); };
    const solved = () => { const G = circuit(), r = Flow.solve(G); if (r.stop.length) throw oops('The circuit cannot run yet. Fix it on its own page first.'); return [G, r]; };
    const banks = () => { const B = PyBank.of(...solved()); if (!B.length) throw oops('This circuit has no flotation bank. Add one, or choose the guided plant.'); return B; };
    async function go(btn, f) {
      if (busy) return; busy = true; const all = root.querySelectorAll('[data-run]'), t = btn.textContent; for (const b of all) b.disabled = true; btn.textContent = 'Working'; $('pyq').hidden = false;
      try { await f(); if (!$('pys').classList.contains('no')) say(''); } catch (e) { say(e.message, 1); }
      busy = false; btn.textContent = t; for (const b of all) b.disabled = false; $('pyq').hidden = true;
    }
    const py = async q => { const a = await PyEngine.run(q); if (a.error && q.strict !== 0) throw oops(a.error.replace(/^Line \d+: \w+: /, '')); return a; };
    const small = v => v < 1e-9 ? 'none' : (v * 100).toPrecision(2) + '%';
    const check = async () => {
      say(''); const [G, r] = solved(), B = PyBank.of(G, r), S = PyBank.streams(G, r), t0 = performance.now(), { result: a } = await py({ files: ['flotation.py', 'balance.py'], vars: { banks: B, S }, code: `import flotation, balance
result = {"banks": [], "balance": balance.check(S["machines"], S["feed"], S["products"])}
for b in banks:
    r, gap = flotation.compare(b)
    result["banks"].append([r["recovery"], r["minutes"], r["solids"], gap])` });
      const R = a.banks, w = Math.max(0, ...R.map(q => q[3])), ok = w < 1e-6 && a.balance.worst < 1e-3;
      $('pyv').textContent = ok ? `Python agrees. ${R.length ? `All ${R.length} banks give the same recovery, and s` : 'S'}olids, metal and water balance around all ${a.balance.machines.length} machines.` : 'Python does not agree with the simulator here. Treat the result of this circuit with care.';
      $('pyt').innerHTML = R.length ? `<thead><tr><th>Bank</th><th>Recovery, simulator</th><th>Recovery, Python</th><th>Time</th><th>Concentrate</th><th>Largest gap</th></tr></thead><tbody>${B.map((b, i) => `<tr><td>${esc(b.name)}</td><td>${n(b.simulator.recovery * 100, 3)}%</td><td><b>${n(R[i][0] * 100, 3)}%</b></td><td>${n(R[i][1], 1)} min</td><td>${n(R[i][2], 1)} t/h</td><td>${small(R[i][3])}</td></tr>`).join('')}</tbody>` : '';
      $('pym').innerHTML = `<thead><tr><th>Machine</th><th>Solids in, t/h</th><th>Solids out, t/h</th><th>Metal in, t/h</th><th>Metal out, t/h</th><th>Water in, t/h</th><th>Water out, t/h</th><th>Gap</th></tr></thead><tbody>${a.balance.machines.map(m => `<tr><td>${esc(m.name)}</td>${['solids', 'metal', 'water'].map(k => `<td>${n(m.in[k], k === 'metal' ? 3 : 1)}</td><td>${n(m.out[k], k === 'metal' ? 3 : 1)}</td>`).join('')}<td>${small(m.gap)}</td></tr>`).join('')}</tbody>`; $('pymd').hidden = false; await matters(B);
    };
    const matters = async (B = banks()) => {
      const s = $('pyb'), was = s.value; s.innerHTML = B.map((b, i) => `<option value="${i}">${esc(b.name)}</option>`).join(''); if (B[was]) s.value = was; const b = B[+s.value]; if (!b) return; const { result: a } = await py({ files: ['flotation.py', 'sensitivity.py'], vars: { b }, code: 'from sensitivity import sensitivity\nresult = sensitivity(b)' });
      const m = Math.max(...a.rows.flatMap(r => [Math.abs(r.low), Math.abs(r.high)]), 0.1), bar = (v, c) => `<i style="left:${50 + Math.min(0, v) / m * 48}%;width:${Math.abs(v) / m * 48}%;background:var(${c})"></i>`, sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + n(Math.abs(v), 1);
      $('pyh').textContent = `${a.rows[0].name} matters most for this bank`; $('pyr2').innerHTML = `<div class="key"><span><i style="background:var(--c2)"></i>20% less</span><span><i style="background:var(--c1)"></i>20% more</span></div>` + a.rows.map(r => `<div class="tn"><span>${esc(r.name)}</span><div class="tr" aria-hidden="true">${bar(r.low, '--c2')}${bar(r.high, '--c1')}</div><b>${sg(r.low)} / ${sg(r.high)}</b></div>`).join('') + `<p class="sub">Change in recovery, in points, from ${n(a.recovery, 1)}%. Each setting is moved alone and the feed of the bank stays the same.</p>`;
    };
    const drawFit = () => { if (fit) pyChart($('pyfc'), { x: 'Time, min', y: 'Recovery, %', lines: [{ name: fit.models[0].name, x: fit.models[0].curve.map(p => p[0]), y: fit.models[0].curve.map(p => p[1]) }, { name: fit.models[1].name, x: fit.models[1].curve.map(p => p[0]), y: fit.models[1].curve.map(p => p[1]) }, { name: 'Your test', x: fit.points.map(p => p[0]), y: fit.points.map(p => p[1]), dots: 1 }] }); };
    const lab = async () => {
      say(''); const P = $('pyl').value.split(/\n/).map(l => l.trim().replace(/(\d),(\d)/g, '$1.$2').split(/[\s;,]+/).map(Number)).filter(p => p.length >= 2 && p.slice(0, 2).every(Number.isFinite)); if (P.length < 4) throw oops('Type at least four lines, each with a time and a recovery.');
      const { result: a } = await py({ files: ['lab_fit.py'], vars: { P }, code: 'from lab_fit import compare\nresult = compare([p[0] for p in P], [p[1] for p in P])' }); fit = a; const b = a.models[0];
      $('pyfh').textContent = `${b.name} fits this test best`; $('pyft').innerHTML = `<thead><tr><th>Model</th><th>Rate k, 1/min</th><th>Final recovery</th><th>Typical miss</th></tr></thead><tbody>${a.models.map((m, i) => `<tr><td>${i ? m.name : `<b>${m.name}</b>`}</td><td>${n(m.k, 3)}${m.slow == null ? '' : ` and ${m.slow < 0.0005 ? 'under 0.001' : n(m.slow, 3)}`}</td><td>${m.R == null ? `100%, of which ${n(m.share, 0)}% is slow` : n(m.R, 1) + '%'}</td><td>${n(m.miss, 2)} points</td></tr>`).join('')}</tbody>`;
      $('pyfk').innerHTML = `<span><i style="background:var(--c1)"></i>${b.name}</span><span><i style="background:var(--c2)"></i>${a.models[1].name}</span><span><i style="background:var(--c3)"></i>Your test</span>`; drawFit();
    };
    const own = async () => { say(''); const a = await py({ strict: 0, files: ['flotation.py', 'balance.py', 'sensitivity.py', 'lab_fit.py', 'lessons/show.py'], vars: { banks: banks() }, code: $('pye').value }); $('pyo').textContent = [a.out, a.error].filter(Boolean).join('\n') || 'The program printed nothing.'; chart = a.chart; $('pyoc').hidden = !chart; $('pyok').innerHTML = pyKey(chart); if (chart) pyChart($('pyoc'), chart); };
    async function show(f) { cur = f; for (const b of root.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', b.dataset.f === f); $('pyd').textContent = FILES.find(v => v[0] === f)[1]; try { $('pyx').textContent = await PyEngine.file(f); } catch (e) { $('pyx').textContent = e.message; } }
    function build() {
      built = true; const T = MineralData.T, plants = Object.values(T).reduce((a, t) => a + new Set(t.map(r => r[0].replace(' (test)', ''))).size, 0), rows = Object.values(T).reduce((a, t) => a + t.length, 0);
      root.innerHTML = `<section class="band hero ph" style="--im:url(img/truck.webp)"><h1>Python checks your circuit</h1><p>The simulator is written in JavaScript. Here Python works out the flotation again from the formulas and adds up every machine. If both give the same answer, a slip in either one is unlikely.</p><div class="row"><select id="pyc" aria-label="Circuit to use"><option value="board">Drawing board circuit</option><option value="plant">Guided plant</option></select><button class="go" id="pyr" data-run>Check my circuit</button><button id="pyq" hidden>Stop</button></div><p id="pys" role="status"></p></section>
<section class="band"><h2>Is the arithmetic right?</h2><p id="pyv">Select Check my circuit to compare the two programs. Python runs inside this page, so nothing is installed.</p><div class="scroll"><table id="pyt"></table></div><details id="pymd" hidden><summary>Balance around every machine</summary><div class="scroll"><table id="pym"></table></div></details><p class="sub">Agreement shows that the sums are right. It does not show that the model matches a real plant. That test is on the <a href="#checks">Checks</a> page.</p></section>
<section class="band tint"><h2 id="pyh">Which setting matters most?</h2><div class="row"><label for="pyb">Bank</label><select id="pyb"><option value="0">First bank</option></select><button id="pyg2" data-run>Find what matters</button></div><div id="pyr2"><p>Python moves each setting of a bank by 20% and works out the recovery again.</p></div></section>
<section class="band"><h2>Fit your own flotation test</h2><p>Paste a laboratory test, one line for each sample: time in minutes, then recovery so far in %. Python fits four rate models and ranks them.</p><div class="two"><div><label class="vh" for="pyl">Laboratory test</label><textarea id="pyl" class="code" rows="8" spellcheck="false" style="min-height:190px"></textarea><div class="row"><button class="go" id="pyfg" data-run>Fit this test</button></div><div class="scroll"><table id="pyft"></table></div></div><div><h3 id="pyfh">The best model appears here</h3><div class="key" id="pyfk"></div><svg class="ch" id="pyfc" role="img" aria-label="Measured recovery and the fitted curves"></svg></div></div><p class="sub">The miss allows for models that use more numbers. The figures shown first are an invented example.</p></section>
<section class="band tint"><h2>Write your own Python</h2><p>Change the program and run it on your circuit. New to Python? Start with the lessons.</p><div class="two"><div><label class="vh" for="pye">Your program</label><textarea id="pye" class="code" spellcheck="false" rows="17"></textarea><div class="row"><button class="go" id="pyg" data-run>Run this program</button><button id="pyz">Back to the example</button></div></div><div><pre id="pyo" class="code" tabindex="0" aria-label="Output">The output appears here.</pre><div class="key" id="pyok"></div><svg class="ch" id="pyoc" hidden role="img" aria-label="Chart from your program"></svg></div></div></section>
<section class="band"><h2>Python also fitted the minerals</h2><p>SciPy chose the flotation numbers of seven minerals from ${rows} results at ${plants} plants and washeries. It runs the simulator again and again until recovery and grade come as close as they can.</p><div class="row" role="group" aria-label="Python files">${FILES.map(f => `<button data-f="${f[0]}" aria-pressed="false">${f[0]}</button>`).join('')}</div><p class="sub" id="pyd"></p><pre id="pyx" class="code" tabindex="0" style="max-height:480px"></pre><div class="row"><button id="pyk">Copy this file</button></div></section>`;
      $('pyl').value = TEST; $('pye').value = START; try { $('pye').value = localStorage.getItem('flotplant-py') || START; } catch {}
      $('pye').oninput = () => { try { localStorage.setItem('flotplant-py', $('pye').value); } catch {} }; $('pyz').onclick = () => { $('pye').value = START; try { localStorage.removeItem('flotplant-py'); } catch {} };
      PyEngine.listen(t => { if (busy) say(t); }); $('pyr').onclick = e => go(e.target, check); $('pyg').onclick = e => go(e.target, own); $('pyfg').onclick = e => go(e.target, lab); $('pyg2').onclick = e => go(e.target, () => (say(''), matters())); $('pyb').onchange = () => go($('pyg2'), () => (say(''), matters())); $('pyq').onclick = () => { if (!PyEngine.stop()) say('This program cannot be stopped here.', 1); };
      $('pye').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('pyg').click(); } }); root.addEventListener('click', e => { const f = e.target.dataset?.f; if (f) show(f); });
      $('pyk').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(await PyEngine.file(cur)); b.textContent = 'Copied'; } catch { b.textContent = 'Select the text to copy it'; } setTimeout(() => b.textContent = 'Copy this file', 1800); }; show(cur);
      addEventListener('resize', () => { if (!root.hidden) { drawFit(); if (chart) pyChart($('pyoc'), chart); } });
    }
    return { draw: () => { if (!built) build(); } };
  };
})();
