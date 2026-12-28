// Runs the calculators of the mechanics page for python/check_mechanics.py, with full numbers in place of rounded ones
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const L = {}, full = [1, 2, 3].map(i => fs.readFileSync(path.join(root, `elements-${i}.js`), 'utf8')).join('\n');
const calcs = []; { let i = 0; while ((i = full.indexOf('calcs: [', i)) >= 0) { let d = 0, k = i + 7, q = ''; for (; k < full.length; k++) { const c = full[k]; if (q) { if (c === '\\') k++; else if (c === q) q = ''; continue; } if (c === "'" || c === '`') q = c; else if (c === '[') d++; else if (c === ']' && !--d) break; } calcs.push([[...full.slice(0, i).matchAll(/mach\(\{ id: '([^']+)'/g)].pop()[1], full.slice(i + 7, k + 1)]); i = k; } }
const PRE = "const PI = Math.PI, F = (v, u = '') => ({ v, toString() { return `<${v}>`; } }), life = (e, o) => o;";
for (const [id, code] of calcs) L[id] = new Function(PRE + 'return ' + code)();
const num = rows => rows.flatMap(([, v]) => v && typeof v === 'object' ? [v.v] : [...String(v).matchAll(/<([^>]+)>/g)].map(m => +m[1]));
require('readline').createInterface({ input: process.stdin }).on('line', l => { const q = JSON.parse(l); let a; try { a = q.list ? Object.fromEntries(Object.entries(L).map(([k, c]) => [k, c.map(x => ({ n: x.n, d: x.in.map(v => v[2]) }))])) : num(L[q.id][q.i].f(q.x)); } catch (e) { a = { error: String(e) }; } process.stdout.write(JSON.stringify(a) + '\n'); });
