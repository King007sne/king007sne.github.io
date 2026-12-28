/* Fetches the next page when the pointer or the keyboard reaches its link, so it opens at once */
(() => {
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
