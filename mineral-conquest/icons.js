/* Small equipment drawings, 72 by 46 units, shared by the pages. Light parts on a dark plate. */
const Icons = (() => {
  const L = '#f9e9df', A = '#f0a57c', D = '#5d3f66', R = '#c9b3cd', p = (d, f = 'none', s = L, w = 2) => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`, c = (x, y, r, f = L) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`, b = (x, y, w, h, f = L, r = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
  const spin = (x, y, s) => `<g class="spin" style="transform-origin:${x}px ${y}px">${s}</g>`, bub = (xs, y) => xs.map((x, i) => `<circle class="up" cx="${x}" cy="${y - i % 2 * 4}" r="2" fill="${L}" style="animation-delay:${-i * 0.6}s"/>`).join('');
  const drum = (media, x = '') => p('M6 23H14M58 23H66', 'none', L, 5) + p('M14 14L20 6H52L58 14V32L52 40H20L14 32Z', D) + spin(36, 23, media) + x, balls = (r, f, n = 9) => Array.from({ length: n }, (_, i) => c(24 + (i % 5) * 6, 30 - Math.floor(i / 5) * 6 + (i % 2), r, f)).join('');
  const deck = (x = '') => p('M8 12L62 30', 'none', L, 3) + p('M10 18L60 35', 'none', A, 2) + [14, 24, 34, 44].map((q, i) => c(q, 9 + i * 3.2, 3 - i * 0.4, R)).join('') + [22, 34, 46].map((q, i) => c(q, 30 + i * 4, 1.6, L)).join('') + x;
  const cell = (n = 1) => Array.from({ length: n }, (_, i) => { const w = 60 / n - 3, x = 6 + i * (w + 3); return b(x, 12, w, 30, D, 2) + b(x, 10, w, 7, A, 2) + p(`M${x + w / 2} 4V34M${x + w / 2 - 5} 35H${x + w / 2 + 5}`, 'none', L, 2) + bub([x + w / 2 - 6, x + w / 2 + 6], 32); }).join('');
  const I = {
    pile: () => p('M4 42L30 10L44 26L50 20L68 42Z', R, L) + c(24, 34, 4) + c(38, 36, 5, A) + c(52, 36, 3),
    jaw: () => p('M12 4L26 42', 'none', L, 5) + p('M58 4L36 42', 'none', A, 5) + c(34, 12, 6, R) + c(33, 25, 4, R) + c(31, 35, 2, R),
    gyr: () => p('M8 4L24 40M64 4L48 40', 'none', L, 4) + p('M36 4L46 38H26Z', A, L) + c(20, 12, 3.5, R) + c(52, 12, 3.5, R),
    cone: () => p('M8 8L20 32M64 8L52 32', 'none', L, 4) + p('M36 8L54 36H18Z', A, L) + c(18, 10, 3, R) + c(54, 10, 3, R) + b(30, 38, 12, 5),
    hpgr: () => spin(20, 23, `<circle cx="20" cy="23" r="15" fill="${D}" stroke="${L}" stroke-width="2.5"/>` + p('M20 10V36M7 23H33', 'none', A, 1.5)) + spin(52, 23, `<circle cx="52" cy="23" r="15" fill="${D}" stroke="${L}" stroke-width="2.5"/>` + p('M52 10V36M39 23H65', 'none', A, 1.5)) + c(36, 6, 3, R) + c(36, 40, 1.8),
    rolls: () => [22, 50].map(x => spin(x, 24, `<circle cx="${x}" cy="24" r="10" fill="${D}" stroke="${L}" stroke-width="2"/>` + p(`M${x} 9V39M${x - 15} 24H${x + 15}M${x - 10} 14L${x + 10} 34M${x + 10} 14L${x - 10} 34`, 'none', A, 3))).join('') + c(36, 6, 3.5, R),
    impact: () => p('M8 8H50L64 24V40H8Z', D) + spin(28, 25, c(28, 25, 8, A) + p('M28 12V38M15 25H41', 'none', L, 4)) + p('M52 14L58 28', 'none', L, 3) + c(48, 32, 2.5, R),
    drum: () => p('M8 12L64 8V38L8 42Z', D) + [18, 28, 38, 48].map(x => c(x, 18, 1.6) + c(x, 32, 1.6)).join('') + c(24, 26, 3.5, R) + c(40, 25, 3.5, R) + c(56, 26, 3, A),
    screen: () => deck(), sbend: () => p('M14 4Q14 38 60 40', 'none', L, 4) + p('M20 8Q22 32 58 35', 'none', A, 2) + c(20, 36, 2) + c(32, 42, 2),
    sorter: () => p('M4 14H40', 'none', L, 4) + c(12, 9, 3.5, R) + c(26, 9, 3.5, A) + p('M36 2V10M46 20L58 16M46 24L58 28', 'none', A, 2) + c(48, 32, 3.5, R) + c(62, 34, 3.5, A),
    sag: () => p('M4 23H12M60 23H68', 'none', L, 5) + p('M12 12L22 2H50L60 12V34L50 44H22L12 34Z', D) + spin(36, 23, c(26, 32, 6, R) + c(38, 34, 5, R) + c(48, 29, 5, R) + c(33, 26, 2.5) + c(43, 24, 2.5)),
    ag: () => p('M4 23H12M60 23H68', 'none', L, 5) + p('M12 12L22 2H50L60 12V34L50 44H22L12 34Z', D) + spin(36, 23, c(26, 32, 6, R) + c(39, 34, 6, R) + c(49, 27, 5, R) + c(35, 24, 4, R)),
    ballm: () => drum(balls(2.8, L)), rodm: () => drum([18, 23, 28, 33].map(y => p(`M22 ${y}H50`, 'none', L, 2.5)).join('')),
    vert: () => p('M22 10H50V42H22Z', D) + p('M36 2V40', 'none', L, 3) + p('M26 18L46 14M26 26L46 22M26 34L46 30', 'none', A, 3),
    isa: () => p('M4 14H60V34H4Z', D) + p('M4 24H70', 'none', L, 3) + spin(36, 24, '') + [14, 24, 34, 44, 54].map(x => p(`M${x} 16V32`, 'none', A, 3.5)).join(''),
    cyc: () => p('M24 6H48V16L38 42H34L24 16Z', D) + p('M36 0V12', 'none', L, 5) + p('M8 10H24', 'none', L, 4) + p('M28 14Q36 20 44 14M30 22Q36 27 42 22M33 30Q36 33 39 30', 'none', A, 2),
    spc: () => p('M4 42L66 10V20L20 44Z', D) + p('M12 36L22 34L22 26L34 28L34 20L46 22L46 14L58 16', 'none', A, 3),
    knel: () => p('M12 10L24 40H48L60 10', D) + p('M17 18H55M21 26H51M24 33H48', 'none', A, 2) + p('M36 0V24', 'none', L, 4),
    tank: () => p('M14 10V42H58V10', D) + b(16, 18, 40, 22, '#1f9f9a', 1) + p('M36 4V32M28 33H44', 'none', L, 2.5),
    cell: () => cell(3), col: () => [16, 42].map(x => b(x, 2, 14, 42, D, 2) + b(x, 2, 14, 11, A, 2) + bub([x + 4, x + 10], 38)).join(''),
    jam: () => p('M10 14V42H62V14', D) + b(12, 14, 48, 7, A) + p('M26 0V34M46 0V34', 'none', L, 4) + bub([18, 36, 54], 36),
    hyd: () => p('M14 4V32L36 44L58 32V4', D) + [22, 30, 38, 46, 27, 35, 43].map((x, i) => c(x, i < 4 ? 24 : 31, 2.6, i % 3 ? R : A)).join('') + bub([24, 36, 48], 20) + p('M8 36L20 30', 'none', L, 3),
    thk: () => b(4, 8, 64, 5, '#1f9f9a') + p('M4 13H68V22L40 38H32L4 22Z', D) + p('M36 2V32M14 24L36 32L58 24', 'none', L, 2), paste: () => b(16, 3, 40, 5, '#1f9f9a') + p('M16 8H56V24L40 43H32L16 24Z', D) + p('M36 0V34M24 24L36 34L48 24', 'none', L, 2), lam: () => p('M8 6H64V28L44 42H28L8 28Z', D) + [18, 28, 38, 48].map(x => p(`M${x} 26L${x + 9} 11`, 'none', L, 2.5)).join(''),
    press: () => b(4, 6, 6, 34) + b(62, 6, 6, 34) + [14, 21, 28, 35, 42, 49, 56].map((x, i) => b(x, 9, 4, 28, i % 2 ? A : R)).join('') + p('M4 23H68', 'none', L, 1.5), disc: () => p('M6 26V42H66V26', D) + [18, 30, 42, 54].map(x => `<ellipse cx="${x}" cy="22" rx="4" ry="17" fill="${A}" stroke="${L}" stroke-width="1.5"/>`).join(''),
    drumf: () => p('M8 28V42H64V28', D) + spin(36, 22, `<circle cx="36" cy="22" r="17" fill="${D}" stroke="${L}" stroke-width="3"/>` + p('M36 5V39M19 22H53', 'none', A, 1.5)), belt: () => p('M12 18H60A7 7 0 0 1 60 32H12A7 7 0 0 1 12 18Z', D) + p('M14 14H50', 'none', A, 5) + c(12, 25, 4) + c(60, 25, 4), sbowl: () => p('M4 12H42L62 20V28L42 36H4Z', D) + p('M4 24H70', 'none', L, 3) + p('M10 16L16 32M20 16L26 32M30 16L36 32', 'none', A, 2.5),
    dam: () => p('M4 40L18 14H26L30 40Z', R) + p('M27 20H68V40H30Z', '#1f9f9a', L) + p('M29 32H68V40H30Z', D, L), pdep: () => p('M4 42L36 20L68 42Z', R) + p('M36 4V18M29 12L36 19L43 12', 'none', A, 3), stack: () => p('M6 42L14 30H58L66 42Z', R) + p('M16 28L23 18H49L56 28Z', A), fill: () => p('M4 6H68', 'none', L, 3) + p('M16 10H56V42H16Z', D) + b(18, 26, 36, 14, A) + p('M36 0V24', 'none', L, 4),
    split: () => p('M6 23H28L62 8M28 23L62 38', 'none', L, 4) + c(28, 23, 6, A), sold: () => p('M4 40H68', 'none', L, 3) + p('M10 38L30 12L50 38Z', A) + p('M40 38L54 20L66 38Z', A),
    dmc: () => p('M8 12L22 4L58 26L62 38L52 38L14 26Z', D) + p('M4 6L16 14', 'none', L, 4) + c(28, 16, 3, R) + c(40, 24, 3, A) + c(50, 31, 2.5, R), bath: () => p('M6 12V26L20 40H52L66 26V12', D) + c(18, 13, 3.5, A) + c(32, 13, 3.5, A) + c(46, 13, 3.5, A) + c(30, 33, 3.5, R) + c(42, 33, 3.5, R), jig: () => p('M8 6V26L22 42L36 26L50 42L64 26V6', D) + p('M8 24H64', 'none', L, 2) + [16, 28, 40, 52].map(x => c(x, 12, 3, A) + c(x, 19, 2.5, R)).join(''), spir: () => p('M36 2V44', 'none', L, 3) + [6, 17, 28].map(y => p(`M18 ${y}Q36 ${y + 14} 54 ${y + 5}`, 'none', A, 4)).join('')
  };
  Object.assign(I, {
    cil: () => [6, 28, 50].map(x => b(x, 12, 17, 28, D) + p(`M${x + 8.5} 4V32M${x + 4} 32H${x + 13}`, 'none', L, 2) + c(x + 4, 24, 1.8, L) + c(x + 13, 20, 1.8, A)).join(''),
    magd: () => p('M8 24V36L20 44H54L64 36V24', D) + c(36, 22, 16, A) + p('M36 22L25 11M36 22L21 25M36 22L30 37', 'none', L, 3),
    hgms: () => c(36, 22, 19, D) + c(36, 22, 11, A) + [0, 60, 120, 180, 240, 300].map(a => p(`M${36 + 11 * Math.cos(a * Math.PI / 180)} ${22 + 11 * Math.sin(a * Math.PI / 180)}L${36 + 19 * Math.cos(a * Math.PI / 180)} ${22 + 19 * Math.sin(a * Math.PI / 180)}`, 'none', L, 2)).join('') + b(10, 30, 8, 12, R) + b(54, 30, 8, 12, R),
    scrub: () => b(6, 10, 60, 24, D) + p('M18 6V38M54 6V38', 'none', L, 3) + c(28, 26, 4, R) + c(40, 27, 5, R) + p('M10 22Q22 17 36 22T62 22', 'none', A, 2),
    dryr: () => b(6, 12, 60, 22, D) + p('M18 8V38M54 8V38', 'none', L, 3) + [28, 36, 44].map(x => p(`M${x} 30Q${x - 4} 24 ${x} 20T${x} 14`, 'none', R, 2)).join(''),
    dryf: () => p('M12 42V8H40V16H20V42Z', D) + p('M40 4H62V20L53 38H49L40 20Z', D) + p('M16 38V20', 'none', R, 3)
  });
  return g => (I[g] || (() => ''))();
})();
