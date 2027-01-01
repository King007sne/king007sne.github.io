/* Page curtain, project list, reveals, and the two interactive figures. The site works without this file. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, N = 30, ct = document.createElement('div');
  ct.id = 'ct'; ct.setAttribute('aria-hidden', 'true');
  ct.innerHTML = Array.from({ length: N }, (_, i) => { const x = i / (N - 1), h = 0.05 + 0.6 * Math.exp(-(((x - 0.6) / (x < 0.6 ? 0.27 : 0.14)) ** 2)); return `<i style="--h:${h.toFixed(3)};--d:${Math.round((1 - h) * 130)}ms"></i>`; }).join('');
  if (!still) { ct.className = 'out'; document.body.append(ct); }
  addEventListener('pageshow', e => { if (e.persisted) ct.className = ''; });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (still || !a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    const u = new URL(a.href); if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
    e.preventDefault(); ct.className = 'in'; setTimeout(() => { location.href = a.href; }, 560); setTimeout(() => { ct.className = ''; }, 6000);
  });
  addEventListener('DOMContentLoaded', () => {
    // Home: the project under the pointer or keyboard focus fills the screen
    const rows = [...document.querySelectorAll('.list a')];
    rows.forEach(r => { for (const ev of ['pointerenter', 'focus']) r.addEventListener(ev, () => rows.forEach(x => x.classList.toggle('on', x === r))); });
    wall(); curve(); pump(); trips();
    if (still || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.sec h2,.rows>div,.nums>div,.st li,.flow,.pics figure').forEach(el => { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('rv'); io.observe(el); } });
  });

  // Reactor wall: e = P D / (2 J f - P), then the corrosion allowance
  function wall() {
    const P = document.getElementById('wp'), D = document.getElementById('wd'); if (!P) return;
    const go = () => {
      const p = P.value / 10, e = p * D.value / (2 * 130 - p), all = e + 3, $ = id => document.getElementById(id);
      $('wpo').textContent = P.value + ' bar'; $('wdo').textContent = (D.value / 1000).toFixed(2) + ' m';
      $('we').textContent = all.toFixed(1) + ' mm'; $('wn').textContent = e.toFixed(1) + ' mm to hold the pressure, plus 3 mm that corrosion may take.';
    };
    P.oninput = D.oninput = go; go();
  }
  // LNG line: the flow settles where the pump curve meets the line curve (report, section 4.2.4)
  function pump() {
    const $ = id => document.getElementById(id); if (!$('pump')) return;
    const rho = 406, rg = rho * 9.81, nu = 2.96e-7, P1 = 4e5, P2 = 1.1e5, K = 4, rough = 0.045e-3, H0 = 15, a = 0.01043, Qd = 21.07;
    const X = q => 64 + q * 14, Y = m => 20 + (60 - m) * 3.1;
    const friction = (q, D, L) => { if (q < 0.01) return 0; const u = q / 3600 / (Math.PI * D * D / 4), Re = u * D / nu, f = 0.25 / Math.log10(rough / D / 3.7 + 5.74 / Re ** 0.9) ** 2; return (f * L / D + K) * rho * u * u / 2; };
    const go = () => {
      const z = +$('pz').value, L = +$('pl').value, D = $('pd').value / 1000, v = $('pv').value * 1e5, valve = q => v * (q / Qd) ** 2;
      const line = q => (P2 - P1) / rg + z + (friction(q, D, L) + valve(q)) / rg, pumpH = q => H0 - a * q * q;
      let lo = 0, hi = 80; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; line(m) > pumpH(m) ? hi = m : lo = m; }
      const Q = (lo + hi) / 2, H = pumpH(Q), t = Q * rho * 24 / 1000, kW = rg * Q / 3600 * H / 0.65 / 0.9 / 1000, dp = friction(Q, D, L), dv = valve(Q);
      $('zo').textContent = z + ' m'; $('lo').textContent = L + ' m'; $('vo').textContent = (v / 1e5).toFixed(1) + ' bar';
      $('pf').textContent = Q.toFixed(1) + ' m³/h'; $('pt').textContent = Math.round(t) + ' t'; $('ph').textContent = H.toFixed(1) + ' m'; $('pm').textContent = kW.toFixed(2) + ' kW';
      const share = Math.round(100 * dv / (dv + dp));
      $('pw').textContent = (t < 200 ? 'This line falls short of the 200 tonnes a day.' : 'This line carries the 200 tonnes a day.') + ` The valve takes ${share}% of the pressure loss${share < 50 ? ', which leaves it little control over the flow.' : '.'}`;
      const curve = f => { let d = ''; for (let q = 0; q <= 40; q += 0.5) { const m = f(q); if (m > 60 || m < -60) { if (d && m > 60) break; continue; } d += (d ? 'L' : 'M') + X(q).toFixed(1) + ' ' + Y(m).toFixed(1); } return d; };
      const qx = X(Math.min(Q, 40)), right = Q > 27;
      $('pc').innerHTML = [60, 40, 20, 0, -20, -40, -60].map(m => `<path class="gr" d="M64 ${Y(m)}H624"${m ? '' : ' style="stroke:var(--soft)"'}/><text class="s" x="54" y="${Y(m) + 5}" text-anchor="end">${m < 0 ? '−' + -m : m}</text>`).join('') + [0, 10, 20, 30, 40].map(q => `<text class="s" x="${X(q)}" y="414" text-anchor="middle">${q}</text>`).join('') + '<text class="s" x="624" y="384" text-anchor="end">Flow, m³/h</text>'
        + `<path d="${curve(line)}" fill="none" stroke="var(--soft)" stroke-width="2.5"/><path d="${curve(pumpH)}" fill="none" stroke="var(--pale)" stroke-width="2.5"/><path class="gr" stroke-dasharray="4 5" d="M${qx} ${Y(H)}V392"/><circle cx="${qx}" cy="${Y(H)}" r="7" fill="#fff"/>`
        + `<text x="76" y="${Y(15) - 12}">Pump, head in m</text><text x="${X(7)}" y="${Y(line(7)) + 34}">What the line needs</text><text x="${qx + (right ? -14 : 14)}" y="${Y(H) + 28}" text-anchor="${right ? 'end' : 'start'}" style="font-weight:500">${Q.toFixed(1)} m³/h</text>`;
    };
    const reset = () => { $('pz').value = 25; $('pl').value = 60; $('pv').value = 2; $('pd').value = '54.76'; go(); };
    for (const k of ['pz', 'pl', 'pv', 'pd']) $(k).oninput = go; $('pr').onclick = reset; go();
  }
  // Methanol reactor: alarm, two-out-of-three trip and relief valve (report, sections 4.3.2.3 and 4.4.3)
  function trips() {
    const $ = id => document.getElementById(id); if (!$('trip')) return; let run = 0, tripped = false;
    const T = $('tt'), P = $('tp'), S = [1, 2, 3].map(n => $('s' + n));
    const STEPS = { t: ['Close the fresh feed valve', 'Close the recycle compressor suction valve', 'Open the reactor vent to the flare', 'Stop the recycle compressor', 'Close the reactor outlet'], p: ['Open the emergency vent to the flare', 'Close the fresh feed valve', 'Stop the recycle compressor'] };
    const show = () => {
      const t = +T.value, p = +P.value, read = S.map(s => s.value === 'low' ? 265 : s.value === 'high' ? 340 : t), high = read.filter(r => r > 320).length, tT = high > 1, tP = p > 88;
      $('to').textContent = t + ' °C'; $('po').textContent = p + ' bar'; $('mt').setAttribute('transform', `translate(${120 + (t - 250) * 9} 0)`); $('mp').setAttribute('transform', `translate(${165 + (p - 80) * 27} 0)`);
      const over = t > 350 || p > 110; tripped = tT || tP;
      let a = 'Normal running', b = S.every(s => s.value === 'ok') ? 'All three sensors agree.' : 'One sensor is wrong, but the other two still outvote it.', lev = 0;
      if (S.filter(s => s.value !== 'ok').length > 1) b = 'Two sensors are wrong, so the vote can no longer be trusted.';
      if (t < 250 || p < 80) { a = 'Below normal'; lev = 1; }
      if (t > 280 || p > 80) { a = 'Above normal'; lev = 1; }
      if (t >= 310 || p >= 85) { a = 'Alarm: the operator must act'; lev = 1; }
      if (high === 1 && !tT) b = t > 320 ? 'Only one sensor sees the heat. The trip needs two, so it does not act.' : S.filter(s => s.value !== 'ok').length > 1 ? b : 'One sensor reads high on its own. It is outvoted, so the plant keeps running and the sensor gets checked.';
      if (high === 0 && t > 320) b = 'No sensor sees the heat.';
      if (tripped) { lev = 2; a = tT && t <= 320 ? 'False trip' : 'Trip: the plant shuts itself down'; b = tT ? (t <= 320 ? 'Two faulty sensors outvoted the good one. The plant stops for nothing, but it stops safely.' : `${high} of 3 sensors read above 320 °C. Within 5 seconds the system will:`) : 'Pressure is above 88 bar. The system will:'; }
      if (p >= 90) { b = 'The trip has acted at 88 bar, and the relief valve opens at 90 bar. It is mechanical and needs no sensor.'; }
      if (over) { lev = 3; a = 'Beyond what the vessel was designed for'; if (!tripped) b = `${high === 1 ? 'Only one sensor saw' : 'No sensor saw'} the heat, so the trip never acted. This is why faulty sensors must be found and fixed early.`; }
      $('ts').textContent = a; $('trip').dataset.l = lev; $('tw').textContent = b; const box = $('scales'); if (box.scrollWidth > box.clientWidth) box.scrollLeft = (p > 80 && t <= 280 ? 165 + (p - 80) * 27 : 120 + (t - 250) * 9) * box.scrollWidth / 1140 - box.clientWidth / 2; $('ta').hidden = !tripped; $('ta').innerHTML = tripped ? STEPS[tT ? 't' : 'p'].map(s => `<li>${s}</li>`).join('') : '';
    };
    const stop = () => { clearInterval(run); run = 0; $('tf').textContent = 'Let it overheat'; };
    $('tf').onclick = () => { if (run) return stop(); if (+T.value > 300 || tripped) T.value = 265; P.value = 80; $('tf').textContent = 'Stop'; show(); if (tripped) return stop(); run = setInterval(() => { T.value = +T.value + 1; show(); if (tripped || +T.value >= 360) stop(); }, 70); };
    $('tr').onclick = () => { stop(); T.value = 265; P.value = 80; S.forEach(s => { s.value = 'ok'; }); show(); };
    for (const e of [T, P, ...S]) e.oninput = () => { stop(); show(); }; show();
  }
  // Bone heating curve: read the mass at any temperature
  function curve() {
    const s = document.getElementById('tga'); if (!s) return;
    const d = JSON.parse(s.dataset.p), g = s.querySelector('.hv'), x = T => 60 + T * 1.05, y = m => 20 + (100 - m) * 5;
    const at = i => { const [T, m] = d[Math.max(0, Math.min(d.length - 1, i))]; g.innerHTML = `<path class="gr" d="M${x(T)} 20V370"/><circle cx="${x(T)}" cy="${y(m)}" r="6" fill="currentColor"/><text x="${x(T) + (T > 800 ? -14 : 14)}" y="${y(m) - 16}" text-anchor="${T > 800 ? 'end' : 'start'}" style="font-weight:500">${T} °C, ${Math.round(m)}% left</text>`; };
    let k = 40; for (const ev of ['pointermove', 'pointerdown']) s.addEventListener(ev, e => { const r = s.getBoundingClientRect(), T = ((e.clientX - r.left) / r.width * 1140 - 60) / 1.05; k = d.reduce((b, p, i) => Math.abs(p[0] - T) < Math.abs(d[b][0] - T) ? i : b, 0); at(k); });
    s.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); k = Math.max(0, Math.min(d.length - 1, k + n)); at(k); } });
  }
})();
