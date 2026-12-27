/* Writes drawings made of the shapes in symbols.js to a PDF, as lines and text, with nothing to install.
   A page is { w, h, ops }, in mm. Ops may carry k: colour as [r, g, b] from 0 to 1. */
const Pdf = (() => {
  const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const X = { '–': [150, 556], '—': [151, 1000], '’': [146, 222], '‘': [145, 222], '“': [147, 333], '”': [148, 333], '•': [149, 350], '…': [133, 1000], '€': [128, 556] }, L1 = { '°': 400, '²': 333, '³': 333, 'µ': 556, '·': 278, '×': 584, '±': 584, '©': 737 };
  // Characters outside the built-in fonts are replaced by a near one
  const clean = s => String(s).replace(/[−‐‑]/g, '-').replace(/μ/g, 'µ').replace(/₂/g, '2').replace(/[≤]/g, '<=').replace(/[≥]/g, '>=').replace(/[\u00a0\u2009\u202f]/g, ' ').normalize('NFC').replace(/[^\x20-\x7e\xa1-\xff–—’‘“”•…€]/g, '?');
  const wide = (s, size, bold) => { let w = 0; for (const c of clean(s)) { const n = c.charCodeAt(0); w += X[c] ? X[c][1] : n < 127 ? (bold ? B : W)[n - 32] : L1[c] || 556; } return w * size / 1000; };
  const parse = d => { const out = []; let x = 0, y = 0, x0 = 0, y0 = 0; for (const [, c, a] of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) { const v = (a.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number); if (c === 'Z') { out.push(['Z']); x = x0; y = y0; } else if (c === 'H') for (const q of v) out.push(['L', x = q, y]); else if (c === 'V') for (const q of v) out.push(['L', x, y = q]); else if (c === 'Q') for (let i = 0; i < v.length; i += 4) { const [a1, b1, a2, b2] = v.slice(i, i + 4); out.push(['C', x + (a1 - x) * 2 / 3, y + (b1 - y) * 2 / 3, a2 + (a1 - a2) * 2 / 3, b2 + (b1 - b2) * 2 / 3, a2, b2]); x = a2; y = b2; } else if (c === 'C') for (let i = 0; i < v.length; i += 6) { out.push(['C', ...v.slice(i, i + 6)]); x = v[i + 4]; y = v[i + 5]; } else for (let i = 0; i < v.length; i += 2) { x = v[i]; y = v[i + 1]; out.push([i || c === 'L' ? 'L' : 'M', x, y]); if (c === 'M' && !i) { x0 = x; y0 = y; } } } return out; };
  const f = v => (+v.toFixed(3)).toString();
  function stream(pg, k) {
    const o = [`${f(k)} 0 0 ${f(-k)} 0 ${f(pg.h * k)} cm 1 J 1 j`], N = 0.5523;
    for (const s of pg.ops) {
      const q = s[s.length - 1], c = (q.k || [0.07, 0.09, 0.11]).map(f).join(' ');
      if (s[0] === 't') { const z = q.s, t = clean(s[3]).replace(/[\\()]/g, '\\$&'), b = q.b ? 1 : 0, w = wide(s[3], z, b), dx = q.a === 'end' ? -w : q.a === 'start' ? 0 : -w / 2, r = (q.r || 0) * Math.PI / 180, C = Math.cos(r), S = Math.sin(r); o.push(`${c} rg BT /F${b + 1} ${f(z)} Tf ${f(C)} ${f(S)} ${f(S)} ${f(-C)} ${f(s[1] + dx * C)} ${f(s[2] + dx * S)} Tm (${[...t].map(v => X[v] ? String.fromCharCode(X[v][0]) : v).join('')}) Tj ET`); continue; }
      const d = s[0] === 'c' ? [['M', s[1] + s[3], s[2]], ...[[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]].map(([a, b, u, v]) => ['C', s[1] + s[3] * (a + u * N), s[2] + s[3] * (b + v * N), s[1] + s[3] * (u + a * N), s[2] + s[3] * (v + b * N), s[1] + s[3] * u, s[2] + s[3] * v]), ['Z']] : parse(s[1]);
      const line = q.w !== 0, fill = q.f; o.push(`${c} RG ${fill ? (fill === 'w' ? '1 1 1' : Array.isArray(fill) ? fill.map(f).join(' ') : c) + ' rg ' : ''}${f(q.w || 0.25)} w [${(q.d || []).map(f).join(' ')}] 0 d ${d.map(v => v[0] === 'Z' ? 'h' : v.slice(1).map(f).join(' ') + (v[0] === 'M' ? ' m' : v[0] === 'L' ? ' l' : ' c')).join(' ')} ${fill ? line ? 'B' : 'f' : 'S'}`);
    }
    return o.join('\n');
  }
  const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255);
  async function make(pages, title, width) {
    const parts = [], at = []; let n = 0; const put = v => { const b = typeof v === 'string' ? bytes(v) : v; parts.push(b); n += b.length; }, obj = (i, v, s) => { at[i] = n; put(`${i} 0 obj\n`); if (s) { put(v); put('\nstream\n'); put(s); put('\nendstream'); } else put(v); put('\nendobj\n'); };
    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); const P = pages.length, id = i => 6 + i * 2, esc = s => clean(s).replace(/[\\()]/g, '\\$&').replace(/[^\x20-\xff]/g, '-');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${P}/Kids[${pages.map((_, i) => id(i) + ' 0 R').join(' ')}]>>`); obj(3, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'); obj(4, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'); obj(5, `<</Title(${esc(title)})/Creator(Mineral Conquest)>>`);
    for (let i = 0; i < P; i++) { const pg = pages[i], k = width / pg.w * 72 / 25.4; let s = bytes(stream(pg, k)), z = ''; try { s = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); z = '/Filter/FlateDecode'; } catch {} obj(id(i), `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(pg.w * k)} ${f(pg.h * k)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${id(i) + 1} 0 R>>`); obj(id(i) + 1, `<</Length ${s.length}${z}>>`, s); }
    const x = n, T = 6 + P * 2; put(`xref\n0 ${T}\n0000000000 65535 f \n${Array.from({ length: T - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${T}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  return { make, wide, parse, clean };
})();
