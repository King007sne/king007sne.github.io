/* Page curtain, hero background and gentle reveals. The site works without this file. */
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
    const bg = document.querySelectorAll('.bgs b'), tiles = document.querySelectorAll('.tile'), on = i => bg.forEach((b, k) => b.classList.toggle('on', k === i));
    tiles.forEach((t, i) => { for (const ev of ['pointerenter', 'focus']) t.addEventListener(ev, () => on(i)); });
    if (still || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.sec h2,.rows>div,.nums>div,ol.st li,.flow').forEach(el => { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('rv'); io.observe(el); } });
  });
})();
