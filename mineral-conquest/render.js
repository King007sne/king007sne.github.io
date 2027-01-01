/* Pictures of the machines, rendered in Blender from the same solid models as the 3D page (see blender/studio.py) */
const Render = (() => {
  const SAME = { ag: 'sag', pebm: 'ball', deslime: 'banana', tbs: 'hydro', dms: 'dmc', thhr: 'thickener', thconv: 'thickener', thpaste: 'paste', thhd: 'paste', slonc: 'slon' }, BLACK = ['feed', 'pile', 'sold'];
  const name = (id, ore) => ore === 'coal' && BLACK.includes(id) ? id + 'c' : SAME[id] || id, file = (id, ore) => `r3d/${name(id, ore)}.webp`;
  let inside = false;
  const figure = (id, ore, cut, alt) => { const on = cut && inside, n = name(id, ore); return `<figure class="rd" data-n="${n}"><img src="r3d/${n}${on ? '-cut' : ''}.webp" width="720" height="540" alt="${alt}${on ? ', cut in half' : ''}">${cut ? `<div role="group" aria-label="View"><button data-cut="0" aria-pressed="${!on}">Outside</button><button data-cut="1" aria-pressed="${on}">Inside</button></div>` : ''}</figure>`; };
  const turn = b => { inside = b.dataset.cut === '1'; const f = b.closest('.rd'), i = f.querySelector('img'); i.src = `r3d/${f.dataset.n}${inside ? '-cut' : ''}.webp`; for (const x of f.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); };
  return { file, figure, turn };
})();
