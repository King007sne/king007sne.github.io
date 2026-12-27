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
    wall(); curve();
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
  // Bone heating curve: read the mass at any temperature
  function curve() {
    const s = document.getElementById('tga'); if (!s) return;
    const d = JSON.parse(s.dataset.p), g = s.querySelector('.hv'), x = T => 60 + T * 1.05, y = m => 20 + (100 - m) * 5;
    const at = i => { const [T, m] = d[Math.max(0, Math.min(d.length - 1, i))]; g.innerHTML = `<path class="gr" d="M${x(T)} 20V370"/><circle cx="${x(T)}" cy="${y(m)}" r="6" fill="currentColor"/><text x="${x(T) + (T > 800 ? -14 : 14)}" y="${y(m) - 16}" text-anchor="${T > 800 ? 'end' : 'start'}" style="font-weight:500">${T} °C, ${Math.round(m)}% left</text>`; };
    let k = 40; for (const ev of ['pointermove', 'pointerdown']) s.addEventListener(ev, e => { const r = s.getBoundingClientRect(), T = ((e.clientX - r.left) / r.width * 1140 - 60) / 1.05; k = d.reduce((b, p, i) => Math.abs(p[0] - T) < Math.abs(d[b][0] - T) ? i : b, 0); at(k); });
    s.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); k = Math.max(0, Math.min(d.length - 1, k + n)); at(k); } });
  }
})();
