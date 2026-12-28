/* Python checks the simulator in the background. PyCheck solves nothing: it sends the finished circuit to Python, which works out every
   flotation bank, machine and balance again. PyPage shows the details on the Checks page, with the settings that matter and the test fitter. */
const PyCheck = (() => {
  const FILES = ['flotation.py', 'balance.py', 'machines.py', 'pipes.py'], CODE = `import flotation, balance, machines, pipes
result = {"banks": [], "balance": balance.check(S["machines"], S["feed"], S["products"]), "machines": machines.check(U["list"], U["X"], U["S"]), "pipes": pipes.check(L)}
for b in banks:
    r, gap = flotation.compare(b)
    result["banks"].append([r["recovery"], r["minutes"], r["solids"], gap])`;
  async function run(G, r, D) {
    const B = PyBank.of(G, r), U = PyBank.machines(G, r), a = await PyEngine.run({ files: FILES, code: CODE, vars: { banks: B, S: PyBank.streams(G, r), U, L: D ? PyBank.pipes(D) : [] } });
    if (a.error) throw Error(a.error.replace(/^Line \d+: \w+: /, '')); const q = a.result, off = [];
    q.banks.forEach((b, i) => { if (!(b[3] < 1e-6)) off.push(B[i].name); }); for (const m of q.machines) if (!m.ok) off.push(m.name); if (!(q.balance.worst < 1e-3)) off.push('the mass balance'); for (const p of q.pipes) if (!p.same) off.push('pipe ' + p.tag);
    return { ...q, B, off };
  }
  // Waits until the visitor stops changing things, then checks quietly. Skipped on very slow or metered connections, where the Checks page still offers it
  const slow = () => { const c = navigator.connection; return !!c && (c.saveData || /2g/.test(c.effectiveType || '')); };
  const jobs = new Map(); let busy = false; // one job for each place that shows a result
  const show = (el, t, c = '') => { el.hidden = !t; el.textContent = t; el.className = 'pyck ' + c; }, seen = el => el.parentElement.getClientRects().length > 0;
  async function go() {
    if (busy) return; const job = [...jobs.values()].find(j => j.due && seen(j.el)); if (!job) return; job.due = false; busy = true; const { el, turn } = job, live = () => job.turn === turn;
    try { const [G, r] = job.get(); if (!r.stop.length) { show(el, 'Python is checking'); const a = await run(G, r); if (live()) { show(el, a.off.length ? 'Python found a difference' : 'Python agrees', a.off.length ? 'no' : 'yes'); el.title = a.off.length ? 'Different: ' + a.off.join(', ') : `Python worked out ${a.banks.length + a.machines.length} machines and every balance again`; } } }
    catch (e) { if (live()) { show(el, 'Not checked by Python'); el.title = e.message; } } busy = false; go();
  }
  function watch(el, get) { if (document.documentElement.classList.contains('phone')) return; const j = jobs.get(el) || { el, turn: 0 }; jobs.set(el, j); clearTimeout(j.timer); j.turn++; j.get = get; j.due = false; show(el, ''); j.timer = setTimeout(() => { j.due = !slow(); go(); }, 4000); }
  addEventListener('hashchange', () => setTimeout(go, 1500));
  return { run, watch };
})();
const PyPage = (() => {
  const TEST = '0.5  28.0\n1    46.5\n2    68.0\n4    82.5\n8    88.5\n15   90.0';
  return (root, { esc, n, board, plant }) => {
    const $ = i => root.querySelector('#' + i); let built = false, busy = false, fit = null;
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
    const fig = v => v == null ? '' : n(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 1 : 3), HEAD = '<th>Largest gap</th>';
    const check = async () => {
      say(''); const [G, r] = solved(), D = Pid.sheets(G, r).D, a = await PyCheck.run(G, r, D), R = a.banks, B = a.B, M_ = a.machines, L = a.pipes, slow = L.filter(p => !p.moving), wear = L.filter(p => p.wearing), many = (k, t) => `${k} ${t}${k === 1 ? '' : 's'}`;
      $('pyv').textContent = a.off.length ? `Python does not agree on ${[...new Set(a.off)].join(', ')}. Treat this circuit with care.` : (() => { const p = [R.length && many(R.length, 'flotation bank'), M_.length && many(M_.length, 'other machine'), L.length && many(L.length, 'pumped pipe')].filter(Boolean); return `Python agrees.${p.length ? ` It worked out ${p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p.at(-1) : p[0]} again.` : ''} Solids, metal and water balance around all ${a.balance.machines.length} machines.`; })();
      $('pyt').innerHTML = R.length ? `<thead><tr><th>Bank</th><th>Recovery, simulator</th><th>Recovery, Python</th><th>Time</th><th>Concentrate</th>${HEAD}</tr></thead><tbody>${B.map((b, i) => `<tr><td>${esc(b.name)}</td><td>${n(b.simulator.recovery * 100, 3)}%</td><td><b>${n(R[i][0] * 100, 3)}%</b></td><td>${n(R[i][1], 1)} min</td><td>${n(R[i][2], 1)} t/h</td><td>${small(R[i][3])}</td></tr>`).join('')}</tbody>` : '';
      $('pyu').innerHTML = `<thead><tr><th>Machine</th><th style="text-align:left">Figure</th><th>Simulator</th><th>Python</th>${HEAD}</tr></thead><tbody>${M_.flatMap(m => m.rows.map((q, i) => { const z = /^Sizes/.test(q.name); return `<tr><td>${i ? '' : esc(m.name)}</td><td style="text-align:left">${esc(q.name)}</td><td>${z ? '36 sizes' : fig(q.simulator)}</td><td><b>${z ? q.ok ? 'The same' : 'Different' : fig(q.python)}</b></td><td>${small(q.gap)}</td></tr>`; })).join('')}</tbody>`; $('pyud').hidden = !M_.length;
      $('pyp').innerHTML = `<thead><tr><th>Pipe</th><th>Size</th><th>Speed, m/s</th><th>Solids settle below, m/s</th><th>Result</th></tr></thead><tbody>${L.map(p => `<tr><td>${esc(p.tag)}</td><td>DN ${p.dn}</td><td>${n(p.speed, 2)}</td><td>${n(p.limit, 2)}</td><td>${!p.moving ? 'Too slow' : p.wearing ? 'Too fast' : 'Keeps moving'}</td></tr>`).join('')}</tbody>`; $('pypd').hidden = !L.length; $('pyps').textContent = slow.length || wear.length ? `${many(slow.length + wear.length, 'pipe')} outside the safe range.` : '';
      $('pym').innerHTML = `<thead><tr><th>Machine</th><th>Solids in, t/h</th><th>Solids out, t/h</th><th>Metal in, t/h</th><th>Metal out, t/h</th><th>Water in, t/h</th><th>Water out, t/h</th><th>Gap</th></tr></thead><tbody>${a.balance.machines.map(m => `<tr><td>${esc(m.name)}</td>${['solids', 'metal', 'water'].map(k => `<td>${n(m.in[k], k === 'metal' ? 3 : 1)}</td><td>${n(m.out[k], k === 'metal' ? 3 : 1)}</td>`).join('')}<td>${small(m.gap)}</td></tr>`).join('')}</tbody>`; $('pymd').hidden = false; if (B.length) await matters(B);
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
    function build() {
      built = true;
      root.innerHTML = `<section class="band"><h2>Checked by Python</h2><p id="pyv">The simulator is written in JavaScript. A second program in Python works out every flotation bank, crusher, screen, mill, cyclone, thickener and filter again, adds up every balance and checks the pumped pipes. If both programs agree, a slip in either one is unlikely.</p><div class="row"><select id="pyc" aria-label="Circuit to use"><option value="board">Drawing board circuit</option><option value="plant">Guided plant</option></select><button class="go" id="pyr" data-run>Check this circuit</button><button id="pyq" hidden>Stop</button></div><p id="pys" role="status"></p>
<div class="scroll"><table id="pyt"></table></div><details id="pyud" hidden><summary>Every machine</summary><div class="scroll"><table id="pyu"></table></div></details><details id="pypd" hidden><summary>Pumped pipes of the P&amp;ID</summary><p class="sub">A pipe must run at least 0.3 m/s faster than the speed at which its solids settle. <span id="pyps"></span></p><div class="scroll"><table id="pyp"></table></div></details><details id="pymd" hidden><summary>Balance around every machine</summary><div class="scroll"><table id="pym"></table></div></details>
<p class="sub">Python was also run on <span data-r="PLANTS">many</span> plants with <span data-r="KINDS">many</span> types of machine, on <span data-r="UNITS">many</span> machines and <span data-r="BANKS">many</span> flotation banks, with no failure. The <span data-r="CALCS">many</span> calculators of the <a href="elements.html">mechanics lessons</a> agreed in <span data-r="CASES">many</span> random cases. Agreement shows that the sums are right. It does not show that the model matches a real plant, which is what the tests above are for.</p></section>
<section class="band tint"><h2 id="pyh">Which setting matters most?</h2><div class="row"><label for="pyb">Bank</label><select id="pyb"><option value="0">First bank</option></select><button id="pyg2" data-run>Find what matters</button></div><div id="pyr2"><p>Each setting of a bank is moved by 20% and the recovery is worked out again.</p></div></section>
<section class="band"><h2>Fit your own flotation test</h2><p>Paste a laboratory test, one line for each sample: time in minutes, then recovery so far in %. Four rate models are fitted and ranked.</p><div class="two"><div><label class="vh" for="pyl">Laboratory test</label><textarea id="pyl" class="code" rows="8" spellcheck="false" style="min-height:190px"></textarea><div class="row"><button class="go" id="pyfg" data-run>Fit this test</button></div><div class="scroll"><table id="pyft"></table></div></div><div><h3 id="pyfh">The best model appears here</h3><div class="key" id="pyfk"></div><svg class="ch" id="pyfc" role="img" aria-label="Measured recovery and the fitted curves"></svg></div></div><p class="sub">The miss allows for models that use more numbers. The figures shown first are an invented example.</p></section>`;
      Promise.all(['check', 'mechanics'].map(f => PyEngine.file(`results/${f}.json`).then(JSON.parse))).then(([c, m]) => { const V = { PLANTS: c.plants, KINDS: c.kinds, UNITS: c.units, BANKS: c.banks, CALCS: m.calculators, CASES: m.cases }; for (const e of root.querySelectorAll('[data-r]')) e.textContent = V[e.dataset.r].toLocaleString('en-US'); }).catch(() => {});
      $('pyl').value = TEST;
      PyEngine.listen(t => { if (busy) say(t); }); $('pyr').onclick = e => go(e.target, check); $('pyfg').onclick = e => go(e.target, lab); $('pyg2').onclick = e => go(e.target, () => (say(''), matters())); $('pyb').onchange = () => go($('pyg2'), () => (say(''), matters())); $('pyq').onclick = () => { if (!PyEngine.stop()) say('This check cannot be stopped here.', 1); };
      addEventListener('resize', () => { if (!root.hidden) drawFit(); });
    }
    return { draw: () => { if (!built) build(); } };
  };
})();
