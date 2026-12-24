/* Fetches the next page when the pointer or the keyboard reaches its link, so it opens at once */
(() => {
  const seen = new Set();
  const warm = e => {
    const a = e.target.closest?.('a[href]'); if (!a) return;
    const u = new URL(a.href, location); if (u.origin !== location.origin || !u.pathname.endsWith('.html') || u.pathname === location.pathname || seen.has(u.pathname)) return;
    seen.add(u.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.append(l);
  };
  for (const t of ['pointerover', 'focusin', 'touchstart']) document.addEventListener(t, warm, { passive: true });
  document.querySelector('.mc nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
})();
