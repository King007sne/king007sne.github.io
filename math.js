// Textbook maths for both pages. rich('text ⟦TeX⟧ text') gives HTML; plain() gives readable text for copying,
// tooltips, and for pages where the KaTeX library could not load. All input is written by the site itself.
const Maths = (() => {
  const SUP = Object.fromEntries([...'0123456789+-=()nabcdefghijklmoprstuvwxyzN−'].map((c, i) => [c, [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴺ⁻'][i]])), SUB = Object.fromEntries([...'0123456789+-aehijklmnoprstuvx'].map((c, i) => [c, [...'₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ'][i]]));
  const SYM = { times: '×', cdot: '·', infty: '∞', rho: 'ρ', mu: 'μ', eta: 'η', theta: 'θ', gamma: 'γ', tau: 'τ', nu: 'ν', phi: 'φ', beta: 'β', varepsilon: 'ε', pi: 'π', Delta: 'Δ\u2060', partial: '∂\u2060', sum: 'Σ', approx: '≈', circ: '°', lceil: '⌈', rceil: '⌉', ln: ' ln ', cos: 'cos', exp: 'exp', log: 'log', left: '', right: '', big: '', displaystyle: '', quad: '  ', qquad: ';  ' };
  function plain(t) {
    let i = 0;
    const arg = () => { while (t[i] === ' ') i++; if (t[i] === '{') { i++; return run('}'); } if (t[i] === '\\') return cmd(); return t[i++] || ''; };
    const wrap = s => /[\s+\-−×·/]/.test(s.trim()) ? `(${s.trim()})` : s.trim(), map = (s, M) => { s = s.trim(); return [...s].every(c => M[c]) ? [...s].map(c => M[c]).join('') : null; };
    const cmd = () => { i++; const m = /^[a-zA-Z]+/.exec(t.slice(i)); if (!m) { const c = t[i++]; return ',;: '.includes(c) ? ' ' : c === '!' ? '' : c; } i += m[0].length;
      if (/frac$/.test(m[0])) { const a = arg(), b = arg(); return `${wrap(a)}/${wrap(b)}`; } if (m[0] === 'sqrt') return '√' + wrap(arg()); if (m[0] === 'dot') return arg() + '̇'; if (/^(mathrm|text)$/.test(m[0])) return arg(); return SYM[m[0]] ?? m[0]; };
    const run = end => { let o = ''; while (i < t.length && t[i] !== end) { const c = t[i]; if (c === '\\') o += cmd(); else if (c === '{') { i++; o += run('}'); } else if (c === '^') { i++; const a = arg(); o += a.trim() === '°' ? '°' : map(a, SUP) ?? ' to the power ' + wrap(a); } else if (c === '_') { i++; const a = arg(); o += map(a, SUB) ?? a; } else { o += c === '-' ? '−' : c; i++; } } i++; return o; };
    return run('').replace(/\u2060 ?/g, '').replace(/,;/g, ';').replace(/ {2,}/g, ' ').replace(/\( /g, '(').trim();
  }
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  // big: display-size fractions that can still wrap at = and + on a phone
  const tex = (t, big) => { try { return self.katex.renderToString((big ? '\\displaystyle ' : '') + t, { throwOnError: true, strict: false, displayMode: false }); } catch { return `<span class="nomath">${esc(plain(t))}</span>`; } };
  const rich = s => s.split(/⟦|⟧/).map((p, i) => i % 2 ? tex(p) : p).join('');
  const text = s => s.split(/⟦|⟧/).map((p, i) => i % 2 ? plain(p) : p).join('');
  return { tex, rich, plain, text };
})();
if (typeof module !== 'undefined') module.exports = Maths;
