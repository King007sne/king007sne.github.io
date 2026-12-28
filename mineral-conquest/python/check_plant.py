"""Compares the cost and time models of the simulator with cost.py and over_time.py, on every ready plant and on random settings.
Run: python check_plant.py [cases, 300 if left out]"""
import json, os, random, subprocess, sys
import cost, over_time
H = os.path.dirname(os.path.abspath(__file__))


def main(n):
    p = subprocess.Popen(['node', os.path.join(H, 'bridge_plant.js')], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding='utf-8')
    def ask(f, q=None):
        p.stdin.write(json.dumps([f, q]) + '\n'); p.stdin.flush(); a = json.loads(p.stdout.readline())
        if isinstance(a, dict) and 'error' in a: raise RuntimeError((f, a['error']))
        return a
    R = random.Random(5); U = R.uniform; worst = dict(cost=0.0, time=0.0, balance=0.0); cases = dict(cost=0, time=0)
    money, mine, sup, hours = ask('def'); plants = ask('list'); seen = {}; none = []
    def gap(a, b): assert len(a) == len(b); return max(abs(x - y) / max(abs(x), abs(y), 1e-9) for x, y in zip(a, b))
    lim = dict(avail=(50, 98), price=(40, 200), power=(.02, .3), balls=(.6, 3), liners=(1.5, 8), wage=(3, 100), parts=(1, 8), mine=(0, 250), sup=(0, 20), tailc=(0, 8), site=(0, 80), ind=(10, 60), cont=(0, 50), own=(0, 10), sust=(0, 5), life=(3, 40), tax=(0, 45), disc=(0, 20), build=(1, 3), ramp=(0, 2), out=(0, 200))
    for o, k in plants:
        x = ask('read', [o, k])
        if not x: none.append(f'{o} {k}'); continue
        seen[f'{o}, {k}'] = x; q = cost.run(x, dict(money, mine=mine[o], sup=sup.get(o, 0), tailc=x['tailc'])); irr = f"{q['irr'] * 100:.0f}%" if q['irr'] else 'none'
        print(f"  {o:10} {k:10} {x['t']:5.0f} t/h  build ${q['capex'] / 1e6:5.0f}M  run ${q['opex']:5.2f}/t  sales ${x['nsr']:6.2f}/t  value ${q['npv'] / 1e6:6.0f}M  return {irr}")
    X = list(seen.values())
    for i in range(max(n, len(X))):
        x = X[i % len(X)]; s = dict(money)
        for k, (a, b) in lim.items(): s[k] = R.randint(a, b) if k in ('life', 'build', 'ramp') else U(a, b)
        s['haul'] = R.randint(0, 1); q = cost.run(x, s); a = ask('cost', [x, s]); a[3] = a[3] / a[0] + 1000; a[4] += 1; g = gap(a, [q['capex'], q['opex'], q['people'], q['npv'] / q['capex'] + 1000, (q['irr'] or 0) + 1, q['direct']]); assert g < 1e-4, (g, x['ore'], ask('cost', [x, s]), q['capex'], q['opex'], q['people'], q['npv'], q['irr'], q['direct'], q['lines']); worst['cost'] = max(worst['cost'], g); cases['cost'] += 1
    lim = dict(stock=(1, 48), over=(1.05, 2), cb=(5, 200), cr=(.5, 24), mb=(20, 500), mr=(1, 48), every=(4, 40), reline=(12, 160), settle=(.25, 8), tank=(2, 72), fb=(5, 300), fr=(.5, 24), cvg=(0, 35), cvw=(0, 25), mem=(.5, 30), tau=(.25, 6)); tables = []
    for o, k in plants:
        for hold in ('grind', 'tonnes'):
            z = ask('table', [o, k, hold])
            if z: tables.append(z)
            else: none.append(f'{o} {k} over time, {hold}')
    for i in range(max(n // 3, len(tables))):
        z = tables[i % len(tables)]; c = {**hours, **{k: U(a, b) for k, (a, b) in lim.items()}}; seed = R.randint(1, 5000); a, bal = ask('year', [c, z, seed, 60]); q = over_time.year(c, z['sur'], z['base'], seed, 60)
        b = [q['run'], q['use'], q['rec'], q['share']] + [q['lost'][k] / z['base']['t'] + 1 for k in ('slow', 'ore', 'mill', 'reline', 'full')]; g = gap(a, b); assert g < 1e-6, (g, a, b, c, seed); assert bal < 1e-9, bal
        worst['time'] = max(worst['time'], g); worst['balance'] = max(worst['balance'], bal); cases['time'] += 1
    p.stdin.close(); print('no answer for', none); print('cases', cases, 'worst', worst, 'plants', len(X))
    json.dump(dict(cases=cases, worst=worst, plants=len(X)), open(os.path.join(H, 'results', 'plant.json'), 'w'), indent=1)


if __name__ == '__main__':
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 300)
