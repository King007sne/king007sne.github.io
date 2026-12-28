/* Frame of the sampling, handling, liberation and water pages: tabs, sliders, picture, figures, charts and working.
   tabs: {key: {S: settings, defs: slider list, top(host, redo): extra buttons, draw(S): {...}, paint(c, w, h, S, r, time, css), tall}} */
const Frame = (tabs, sources) => {
  const { $, eq } = Unit, keys = Object.keys(tabs), btns = [...document.querySelectorAll('[data-tab]')]; let tab = tabs[location.hash.slice(1)] ? location.hash.slice(1) : keys[0], ui, R = null, time = 0;
  const colour = {}, probe = $('cap'), css = v => { if (!colour[v]) { const o = probe.style.color; probe.style.color = `var(--${v})`; colour[v] = getComputedStyle(probe).color; probe.style.color = o; } return colour[v]; };
  new MutationObserver(() => { for (const k in colour) delete colour[k]; }).observe(document.documentElement, { attributes: true }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { for (const k in colour) delete colour[k]; });
  const draw = () => {
    const T = tabs[tab], r = R = T.draw(T.S); $('st').innerHTML = Unit.stats(r.stats).replace(/<dd>(?=[A-Za-z])/g, '<dd class="wd">'); $('sayh').textContent = r.say || 'What this tells you'; $('tips').innerHTML = r.tips.map(([g, x]) => `<li class="${g ? 'good' : 'bad'}" style="list-style:none;margin-left:-20px">${x}</li>`).join(''); $('cap').textContent = T.cap; $('stage').innerHTML = r.stage || '';
    ['g1', 'g2'].forEach((g, i) => { $(g).hidden = !r.charts[i]; }); ['g1', 'g2'].forEach((g, i) => { const c = r.charts[i]; if (c) Unit.chart($(g), c[0], c[1]); }); $('work').innerHTML = r.work.map(([a, b]) => `<li>${a}${b ? eq(b) : ''}</li>`).join('');
  };
  const later = Unit.later(draw, 40), setup = () => { const T = tabs[tab]; $('pick').innerHTML = ''; if (T.top) T.top($('pick'), () => { setup(); }); ui = Unit.sliders($('sl'), typeof T.defs === 'function' ? T.defs(T.S) : T.defs, T.S, later); btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab)); document.querySelectorAll('[data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(tab); }); draw(); };
  btns.forEach(b => b.onclick = () => { tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); setup(); }); addEventListener('hashchange', () => { const k = location.hash.slice(1); if (tabs[k] && k !== tab) { tab = k; setup(); } }); addEventListener('resize', Unit.later(draw, 150));
  setup(); Refs.list($('src'), sources); const cv = $('cv'); Unit.live(cv, dt => { if (!R) return; if (!Unit.reduce.matches) time += dt; const T = tabs[tab], [c, w, h] = Unit.canvas(cv, T.tall || 250); c.clearRect(0, 0, w, h); c.font = '13px Archivo, sans-serif'; T.paint(c, w, h, T.S, R, time, css); });
};
// Buttons for a choice: list [[value, text]], S[key]
Frame.pick = (host, title, list, S, key, redo) => { const d = document.createElement('div'); d.innerHTML = `<h3>${title}</h3><div class="row" role="group" style="margin:4px 0">${list.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(v) === String(S[key])}">${t}</button>`).join('')}</div>`; host.append(d); d.querySelectorAll('button').forEach((b, i) => b.onclick = () => { S[key] = list[i][0]; redo(list[i]); }); };
// Rows of support.py against print, for a page: [text, mine, printed, unit, source]
Frame.compare = (el, rows) => { const { f, table } = Unit; el.innerHTML = table(['Result', 'Published', 'This page', 'Difference', 'Source'], rows.map(([a, m, p, u, k]) => { const d = p >= 1000 ? 0 : p >= 100 ? 1 : p >= 1 ? 1 : 3; return [a, f(p, d) + ' ' + u, f(m, d) + ' ' + u, (m >= p ? '+' : '') + f((m / p - 1) * 100, 1) + '%', Refs.cite(k)]; })); };
Frame.data = k => fetch(`python/results/${k}.json`).then(q => q.json());
