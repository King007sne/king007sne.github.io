"""Fits the area factors of the cost model to published plants and tests each factor on the plant left out.
Then compares running costs with five concentrators. Writes results/cost.json."""
import json, math, pathlib
import cost as c

HP, MM = 0.7457, 1e6
gm = lambda a: math.exp(sum(map(math.log, a)) / len(a))
G, F, D, Y = [], [], [], []                                  # (plant, model in its own year before the factor, reported), million dollars

# Sizes and costs as printed. Toromocho 2005 (SEC exhibit 10.58), Cerro Casale 2004 (SEC, AMEC), Copper World 2022 (Hudbay), Copper Mountain ball mill 3, 2019
G.append(('Toromocho grinding, 2005', c.up(2 * c.sag(29000 * HP) + 2 * c.ball(16000 * HP) + c.stage(37500), 1984, 2005) / MM, 265.506))
G.append(('Copper Mountain third ball mill, 2019', c.up(c.ball(12600), 1984, 2019) / MM, 30.2))
kg = 1.2
for _ in range(20):                                          # regrind mills sit inside the flotation area, and cells inside the Copper World total, so the two factors are solved together
    F = [('Toromocho flotation, 2005', c.up(24 * c.cell(252) + 15 * c.cell(127) + 2 * c.cell(85) + 3 * c.column(5.05), 2013, 2005) / MM, 75.745 - kg * c.up(4 * c.ball(1500 * HP), 1984, 2005) / MM),
         ('Cerro Casale flotation, 2004', c.up(60 * c.cell(160) + 21 * c.cell(40) + 21 * c.cell(10), 2013, 2004) / MM, 112.8 - kg * c.up(4 * c.ball(1500 * HP), 1984, 2004) / MM)]
    kf = gm([r / m for _, m, r in F])
    cw = ('Copper World grinding, 2022', c.up(c.sag(16400) + 2 * c.ball(15000), 1984, 2022) / MM, 227 - kf * c.up(9 * c.cell(100), 2013, 2022) / MM - kg * c.up(c.ball(3000), 1984, 2022) / MM)
    kg = gm([r / m for _, m, r in G + [cw]])
G.append(cw)
D = [('Toromocho tailings thickeners, 2005', c.up(2 * c.thick(math.pi * 50 ** 2), 1984, 2005) / MM, 25.395),
     ('Toromocho concentrate thickeners and filters, 2005', c.up(c.thick(314) + c.thick(28) + 1.71 * c.filt(2300), 1984, 2005) / MM, 15.225)]
out = {'factor': {}, 'rows': []}
for name, L in (('grind', G), ('float', F), ('water', D)):
    k = gm([r / m for _, m, r in L])
    out['factor'][name] = round(k, 2)
    for i, (p, m, r) in enumerate(L):
        other = gm([b / a for j, (_, a, b) in enumerate(L) if j != i])
        out['rows'].append([name, p, round(r, 1), round(m * k, 1), round(m * other, 1), round((m * other / r - 1) * 100)])
kq = 24.2 / (c.up(2 * c.gyra(600), 1998, 2004) / MM)
haul = [c.up(120.764 - 2 * kq * c.up(c.gyra(448), 1998, 2005) / MM, 2005), c.up(17.4 + 34.1, 2004), c.up(31 - kq * c.up(c.gyra(600), 1998, 2022) / MM, 2022) / (54431 / 150000) ** 0.7]
out['factor'] |= {'gyra': round(kq, 2), 'haul': round(gm(haul), 1)}
print(out['factor'], 'haul each', [round(h) for h in haul])
for r in out['rows']:
    print('%-52s reported %6.1f  fitted %6.1f  left out %6.1f  %+d%%' % (r[1], *r[2:]))

# Whole flotation mills: USBM IC 9298 (Camm, 1991), 1989 dollars, short tons a day. Never used in the fit
def small_mill(tpd, kwh_sag=None):
    t = tpd / 24 / 0.92
    kw = 14 * t
    ms = [dict(k='crush', id='jaw', X=tpd, kw=0.3 * t), dict(k='crush', id='cone', X=tpd, kw=0.5 * t), dict(k='crush', id='conesh', X=tpd, kw=0.8 * t), dict(k='tumble', id='ball', X=tpd, kw=kw, steel=1),
          dict(k='fl', id='mech', X=tpd, kw=3 * t, nc=8, V=t * 2.4 * 20 / 60 / 8), dict(k='fl', id='mech', X=tpd * .1, kw=.4 * t, nc=8, V=t * 2.4 / 60 / 2), dict(k='thick', id='thhr', X=tpd * .03, kw=5, A=tpd * .03 * .3), dict(k='filter', id='press', X=tpd * .03, kw=20, press=1), dict(k='tail', id='dam', X=tpd, kw=t)]
    return ms
S = dict(avail=92, price=100, power=0.09, balls=1.4, liners=3.5, wage=45, parts=3, mine=0, tailc=0.6, site=30, ind=32, cont=20, own=5, sust=1.5, life=15, tax=27, disc=8, build=2, ramp=1, haul=1, out=0)
out['camm'] = []
for st in (1000, 3000, 10000, 20000):
    t = st * 0.9072
    r = c.run(dict(t=t / 24 / 0.92, ms=small_mill(t), nsr=0, reag=1, kwh=20, Ai=0.25), {**S, 'haul': 0, 'cont': 0})
    camm = c.up(92600 * st ** 0.667, 1989) / MM
    out['camm'].append([round(t), round(camm, 1), round(r['capex'] / MM, 1), round((r['capex'] / MM / camm - 1) * 100)])
    print('Camm mill %6d t/d: %6.1f, this model %6.1f million (%+d%%)' % tuple(out['camm'][-1]))

# Running cost of real or planned concentrators. Power is given by the report where it can be; wages follow the country
def big(tpd, sagkw, ballkw, nb, cells, vol, con, **k):
    t = tpd / 24 / 0.92
    return dict(t=t, Ai=k.get('Ai', 0.2), nsr=0, reag=k['reag'], kwh=k['kwh'], ms=[dict(k='crush', id='gyratory', X=tpd, mk=600, n=k.get('g', 1), kw=0.25 * t), dict(k='sag', id='sag', X=tpd, n=k.get('ns', 1), kw=sagkw * 0.85, steel=1), dict(k='tumble', id='ball', X=tpd, n=nb, kw=ballkw * 0.85, steel=1),
                dict(k='fl', id='mech', X=tpd, nc=cells, V=vol, kw=1), dict(k='thick', id='thhr', X=tpd, n=k.get('nt', 2), A=5000, kw=1), dict(k='filter', id='press', X=con, press=1, kw=1), dict(k='tail', id='dam', X=tpd, kw=1)])
P = [('Copper Mountain, plan 2028 on', big(50000, 13560, 39620, 3, 17, 160, 500, reag=0.35, kwh=30), dict(power=0.046, wage=45, tailc=0), 5.70 / 1.35, 'C$5.70/t at 1.35'),
     ('Quebrada Blanca, life of mine', big(143000, 48000, 65600, 4, 40, 300, 2500, ns=2, g=1, reag=0.6, kwh=21), dict(power=0.10, wage=35, tailc=0), 6.20, '$6.20/t without the tailings dam'),
     ('Kingking, plan 2025', big(60000, 28000, 40000, 2, 24, 220, 900, reag=0.45, kwh=26.4), dict(power=0.102, wage=15, tailc=0), 5.61 - 0.72, '$5.61/t less $0.72 of tailings filters'),
     ('Toromocho, plan 2005', big(150000, 43250, 23862, 2, 41, 200, 2300, ns=2, g=2, reag=0.6, kwh=17), dict(power=0.041 * c.CE[2023] / c.CE[2005], wage=30, tailc=0), c.up(2.92, 2005), '$2.92/t in 2005 money'),
     ('Cerro Casale, plan 2004', big(150000, 60000, 75000, 6, 60, 160, 2000, ns=3, g=2, reag=c.up(0.31, 2004), kwh=26, Ai=0.3), dict(power=c.up(0.80 / 26, 2004), wage=30, tailc=0), c.up(2.63, 2004), '$2.63/t in 2004 money')]
out['run'] = []
for n, x, k, rep, note in P:
    r = c.run(x, {**S, **k})
    out['run'].append([n, note, round(rep, 2), round(r['opex'], 2), round((r['opex'] / rep - 1) * 100)])
    print('%-32s reported %.2f  model %.2f  %+d%%' % (n, rep, r['opex'], out['run'][-1][4]), {a: round(b, 2) for a, b in r['lines'].items() if b}, 'people %d capex %d' % (r['people'], r['capex'] / MM))
# Casino 2022: read after the model was finished, so the first true test on a large copper plant
r = c.run(big(120000, 29000, 44000, 2, 40, 300, 900, reag=1.07 / 1.25, kwh=19.2, Ai=0.265), {**S, 'power': 0.098 / 1.25, 'tailc': 0}); rep = (6.42 - 0.79) / 1.25
out['run'].append(['Casino, plan 2022 (new)', 'C$6.42/t less C$0.79 for tailings, at 1.25', round(rep, 2), round(r['opex'], 2), round((r['opex'] / rep - 1) * 100)])

# Smaller plants that make other products. One rule for all: 45 kWh/t (40 for platinum), $0.50/t of collector and frother, abrasion index 0.2, wages by country.
# Without the extra line the model was too cheap for every one of them. One sum a tonne is fitted, and each plant is tested with the sum from the other seven
def fine(tpd):
    t = tpd / 24 / 0.92
    return [dict(k='crush', id='jaw', X=tpd, kw=.3 * t), dict(k='crush', id='cone', X=tpd, kw=.5 * t), dict(k='tumble', id='ball', X=tpd, kw=18 * t, steel=1), dict(k='stir', id='vertimill', X=tpd * .2, kw=5 * t),
            dict(k='fl', id='mech', X=tpd, kw=3 * t, nc=8, V=t * .1), dict(k='fl', id='mech', X=tpd, kw=3 * t, nc=8, V=t * .1), dict(k='fl', id='mech', X=tpd * .1, kw=t, nc=12, V=t * .02),
            dict(k='thick', id='thhr', X=tpd * .06, n=2, kw=5, A=max(20, tpd * .009)), dict(k='filter', id='press', X=tpd * .12, kw=20, press=1), dict(k='tail', id='dam', X=tpd, kw=t)]
CE = {2012: 584.6, 2017: 567.5, 2021: 708.8, 2022: 816.0, 2023: 797.9}
Q = [('Greens Creek, 2021 result', 2094, 45, .17, 35.12 / .9072, 2021, 45, '$35.12 a short ton'), ('Keno Hill, plan 2024', 400, 45, .17, 47.04, 2023, 45, '$47.04/t'), ('El Porvenir, plan 2023', 6080, 15, .08, 13.07, 2023, 45, '$13.07/t'),
     ('777 at Flin Flon, plan 2012', 6000, 45, .04, 13.38, 2012, 45, 'C$13.38/t at 1.00'), ('Juanicipio, plan 2017', 4000, 15, .09, 20.37, 2017, 45, '$20.37/t'), ('Neves-Corvo, plan 2024', 14000, 25, .10, 68.9 / 5.1 * 1.05, 2022, 45, 'EUR 68.9 million for 5.1 Mt at 1.05'),
     ('Nova, year to June 2023', 4115, 45, .17, 69.9 / 1.502 * .67, 2023, 45, 'A$69.9 million for 1.50 Mt at 0.67'), ('Rustenburg, plan 2022', 34400, 15, .08, 235 / 16.4, 2022, 40, 'R235/t at 16.4')]
W = []
for n, tpd, wage, power, rep, yr, kwh, note in Q:
    r = c.run(dict(t=tpd / 24 / .92, ms=fine(tpd), nsr=0, reag=.5, kwh=kwh, Ai=.2), {**S, 'haul': 0, 'tailc': 0, 'wage': wage, 'power': power}); W.append((n, note, rep * CE[2023] / CE[yr], r['opex']))
def extra(L):
    from scipy.optimize import least_squares
    return least_squares(lambda p: [math.log((m + p[0]) / rep) for _, _, rep, m in L], [7.0], loss='soft_l1', f_scale=.3).x[0]
out['factor']['sup'] = round(extra(W), 1); out['small'] = []
for i, (n, note, rep, m) in enumerate(W):
    v = m + extra(W[:i] + W[i + 1:]); out['small'].append([n, note, round(rep, 1), round(v, 1), round((v / rep - 1) * 100), round((m / rep - 1) * 100)]); print('%-30s reported %5.1f  left out %5.1f %+d%%  without the line %+d%%' % (n, rep, v, out['small'][-1][4], out['small'][-1][5]))
print('other reagents and supplies', out['factor']['sup'])
out['mean'] = dict(small=round(sum(abs(r[4]) for r in out['small']) / len(W)), smallwas=round(sum(abs(r[5]) for r in out['small']) / len(W)), build=round(sum(abs(r[5]) for r in out['rows']) / len(out['rows'])), run=round(sum(abs(r[4]) for r in out['run']) / len(out['run'])), camm=round(sum(abs(r[3]) for r in out['camm']) / len(out['camm'])))
print(out['mean'])
pathlib.Path(__file__).with_name('results').joinpath('cost.json').write_text(json.dumps(out, indent=1))
