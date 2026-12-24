/* One Python engine for the site. Python runs in a background worker, so the page stays smooth while it works.
   PyEngine.run({ code, files, vars, status }) gives { out, error, chart, result }. Loaded only when first needed. */
const PyEngine = (() => {
  const VER = new URL('pyodide/', document.baseURI).href; // Pyodide 0.27.7, served with the site
  const RUN = `
import contextlib, importlib, io, json, sys
class _Out(io.StringIO):
    def write(self, s):
        if self.tell() + len(s) > 200000: raise RuntimeError("The program printed too much, so it was stopped.")
        return super().write(s)
def _go(code, names, given):
    importlib.invalidate_caches()
    for n in json.loads(names): sys.modules.pop(n, None)
    space, out, error = {"__name__": "__main__", **json.loads(given)}, _Out(), ""
    with contextlib.redirect_stdout(out):
        try: exec(compile(code, "program", "exec"), space)
        except BaseException as e:
            line, t = None, e.__traceback__
            while t:
                if t.tb_frame.f_code.co_filename == "program": line = t.tb_lineno
                t = t.tb_next
            if isinstance(e, SyntaxError): line = e.lineno
            error = (f"Line {line}: " if line else "") + f"{type(e).__name__}: {getattr(e, 'msg', None) or e}"
    show = sys.modules.get("show")
    return json.dumps({"out": out.getvalue(), "error": error, "chart": show.CHART if show and show.CHART["lines"] else None, "result": space.get("result") if isinstance(space.get("result"), (dict, list)) else None})
`;
  // Used by the worker and, where workers are not allowed, by the page itself
  const work = async (load, VER, RUN) => { const p = await load({ indexURL: VER }); p.runPython(RUN); const go = p.globals.get('_go'); return q => { for (const f in q.files) p.FS.writeFile(f, q.files[f]); return JSON.parse(go(q.code, JSON.stringify(Object.keys(q.files).map(f => f.replace('.py', ''))), q.vars)); }; };
  let W = null, ready = null, id = 0, on = false; const wait = new Map(), files = {}, listeners = new Set();
  const tell = s => listeners.forEach(f => f(s));
  const file = f => files[f] ??= fetch('python/' + f).then(r => { if (!r.ok) throw Error(f + ' could not be opened.'); return r.text(); }).catch(e => { delete files[f]; throw e; });
  const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(Error('Python could not be downloaded. Check the connection and try again.')); document.head.append(s); });
  function worker() {
    return new Promise((ok, no) => {
      const src = `const work=${work};let f=null;onmessage=async e=>{const q=e.data;try{if(q.boot){importScripts(q.VER+'pyodide.js');f=await work(loadPyodide,q.VER,q.RUN);postMessage({ready:1})}else postMessage({id:q.id,a:f(q)})}catch(x){postMessage({id:q.id,fail:String(x&&x.message||x)})}}`;
      const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(u); W = w;
      w.onerror = e => { e.preventDefault?.(); no(Error('worker')); };
      w.onmessage = ({ data: m }) => { if (m.ready) { URL.revokeObjectURL(u); ok(q => new Promise((ok, no) => { const i = ++id; wait.set(i, [ok, no]); w.postMessage({ ...q, id: i }); })); } else if (m.id == null) no(Error(m.fail)); else { const p = wait.get(m.id); wait.delete(m.id); m.fail ? p?.[1](Error(m.fail)) : p?.[0](m.a); } };
      w.postMessage({ boot: 1, VER, RUN });
    });
  }
  // Downloads the two large files first, so the visitor sees progress and a missing file gives a clear message
  async function fetchAll() {
    let got = 0; const ALL = 12466282;
    await Promise.all(['pyodide.asm.wasm', 'python_stdlib.zip'].map(async f => {
      const r = await fetch(VER + f).catch(() => null); if (!r || !r.ok) throw Error('Python could not be downloaded here. Check the connection and try again.');
      const s = r.body?.getReader(); if (!s) return void await r.arrayBuffer(); for (;;) { const { done, value } = await s.read(); if (done) return; got += value.length; tell(`Loading Python, ${Math.min(99, Math.round(got / ALL * 100))}%. It is only downloaded once.`); }
    }));
    tell('Starting Python.');
  }
  function start() {
    return ready ??= (async () => {
      tell('Loading Python.'); await fetchAll(); let f;
      try { f = await worker(); } catch (e) { W?.terminate(); W = null; if (!self.loadPyodide) await script(VER + 'pyodide.js'); f = await work(loadPyodide, VER, RUN); }
      on = true; return f;
    })().catch(e => { ready = null; throw /download/.test(e.message) ? e : Error('Python could not start here. ' + e.message); });
  }
  async function run({ code, files: F = [], vars = {} }) {
    const src = Object.fromEntries(await Promise.all(F.map(async f => [f.split('/').pop(), await file(f)]))), f = await start(); tell('Running.');
    const a = await f({ code, files: src, vars: JSON.stringify(vars) }); tell(''); return a;
  }
  // Stops a program that never ends. The next run starts a fresh engine
  function stop() { if (!W) return false; W.terminate(); W = null; ready = null; on = false; for (const [, no] of wait.values()) no(Error('Stopped.')); wait.clear(); return true; }
  return { run, stop, file, warm: () => start().then(() => tell('')).catch(() => {}), get on() { return on; }, listen: f => { listeners.add(f); return () => listeners.delete(f); } };
})();
/* Line chart for Python results. c = {x, y, lines: [{name, x, y, dots}]} */
function pyChart(svg, c) {
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]), w = svg.clientWidth || 520, h = svg.clientHeight || 300; if (!c || !c.lines.length) { svg.innerHTML = ''; return; }
  const X = c.lines.flatMap(l => l.x).filter(isFinite), Y = c.lines.flatMap(l => l.y).filter(isFinite); if (!X.length || !Y.length) return; const lim = (a, z) => { let lo = Math.min(...a), hi = Math.max(...a); if (z && lo > 0 && lo < hi * 0.6) lo = 0; if (hi === lo) hi = lo + 1; return [lo, hi]; };
  const step = d => { const p = 10 ** Math.floor(Math.log10(d)); return [1, 2, 5, 10].map(k => k * p).find(s => d / s <= 5.5) || p * 10; }, ax = (lo, hi) => { const s = step(hi - lo), a = Math.floor(lo / s + 1e-9) * s, b = Math.ceil(hi / s - 1e-9) * s, t = []; for (let v = a; v <= b + s / 1e3; v += s) t.push(v); return [a, b, t, Math.max(0, -Math.floor(Math.log10(s)))]; };
  const [x0, x1, tx, dx] = ax(...lim(X, 1)), [y0, y1, ty, dy] = ax(...lim(Y, 1)), f = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), L = 16 + 8 * Math.max(...ty.map(v => f(v, dy).length)), top = 26, bot = h - 44, px = v => L + (v - x0) / (x1 - x0) * (w - L - 14), py = v => bot - (v - y0) / (y1 - y0) * (bot - top), col = ['var(--c1)', 'var(--c2)', 'var(--c3,#00908f)', 'var(--ink)'];
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = ty.map(v => `<path class="g" d="M${L} ${py(v)}H${w - 14}"/><text class="m" x="${L - 7}" y="${py(v) + 4}" text-anchor="end">${f(v, dy)}</text>`).join('') + tx.map(v => `<text class="m" x="${px(v)}" y="${bot + 18}" text-anchor="middle">${f(v, dx)}</text>`).join('') + `<text class="m" x="${(L + w) / 2}" y="${h - 6}" text-anchor="middle">${esc(c.x)}</text><text class="m" x="2" y="13">${esc(c.y)}</text>` +
    c.lines.map((l, i) => { const p = l.x.map((v, k) => [px(v), py(l.y[k])]).filter(q => q.every(isFinite)); return l.dots ? p.map((q, k) => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="5" fill="${col[i % 4]}" stroke="var(--bg)" stroke-width="2"><title>${f(l.x[k], 2)}, ${f(l.y[k], 2)}</title></circle>`).join('') : `<path d="M${p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${col[i % 4]}" stroke-width="2.5" stroke-linejoin="round"/>`; }).join('');
}
const pyKey = c => c && c.lines.length > 1 ? c.lines.map((l, i) => `<span><i style="background:${['var(--c1)', 'var(--c2)', 'var(--c3,#00908f)', 'var(--ink)'][i % 4]};${l.dots ? 'border-radius:50%' : ''}"></i>${String(l.name).replace(/[&<>]/g, '')}</span>`).join('') : '';
