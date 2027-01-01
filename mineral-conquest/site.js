/* Fetches the next page when the pointer or the keyboard reaches its link, so it opens at once */
(() => {
  // Light or dark colours, kept for the next visit
  const html = document.documentElement, dark = () => html.dataset.theme ? html.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; try { const t = localStorage.getItem('mc-theme'); if (t === 'light' || t === 'dark') html.dataset.theme = t; } catch {}
  for (const b of document.querySelectorAll('.thm')) { const say = () => b.textContent = dark() ? 'Light' : 'Dark'; say(); b.addEventListener('click', () => { html.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem('mc-theme', html.dataset.theme); } catch {} say(); }); }
  const seen = new Set();
  const warm = e => {
    const a = e.target.closest?.('a[href]'); if (!a) return;
    const u = new URL(a.href, location); if (u.origin !== location.origin || !u.pathname.endsWith('.html') || u.pathname === location.pathname || seen.has(u.pathname)) return;
    seen.add(u.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.append(l);
  };
  for (const t of ['pointerover', 'focusin', 'touchstart']) document.addEventListener(t, warm, { passive: true });
  // The topics list opens under its button
  const box = document.getElementById('mcp'), tb = document.querySelector('.mct'); if (box && tb) box.addEventListener('toggle', e => { if (e.newState !== 'open') return; const r = tb.getBoundingClientRect(); box.style.top = r.bottom + 6 + 'px'; box.style.left = Math.max(12, Math.min(r.left, innerWidth - box.offsetWidth - 12)) + 'px'; });
  document.querySelector('.mc nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
})();
