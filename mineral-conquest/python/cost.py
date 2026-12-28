"""Plant cost model written a second time in Python, used to check cost.js and to fit its area factors.

Building cost: US Bureau of Mines IC 9143 curves (1984 dollars), DOE/NETL-2002/1169 crusher prices (1998)
and Arfania and others (2017) flotation machine prices (2013), raised with the CEPCI."""
import math

CE = {1984: 322.7, 1989: 355.4, 1998: 389.5, 2004: 444.2, 2005: 468.2, 2013: 567.3, 2018: 603.1, 2019: 607.5, 2022: 816.0, 2023: 797.9}
K = dict(grind=1.21, float=4.7, water=5.4, gyra=4.9, haul=65e6, other=2)
MONEY = 2023


def up(v, a, b=MONEY):
    return v * CE[b] / CE[a]


def ball(kw):   return 4457.437 * (kw * 24 / 7.865) ** 0.806
def sag(kw):    x = kw / 0.435; return max(47897.164 * x ** 0.467, 563.836 * x ** 0.972)
def stage(x):   return 2392.492 * x ** 0.775 / 3
def gyra(kw):   return 253600 * (kw / 111.9) ** 1.274
def cell(v):    return 16200 + 4970 * v ** 0.8
def column(d):  return 55057 + 70939 * d
def thick(a):   return 5465.673 * (a / 0.77) ** 0.625
def filt(x):    return 5716.967 * x ** 0.650
def dryer(x):   return 47412.206 * x ** 0.370 if x > 400 else 64759.148 * x ** 0.333
def cip(x):     return 85471 * x ** 0.617


def machine(m):
    """(area, 2023 dollars) of one machine, or None"""
    k, i, n, x = m['k'], m['id'], m.get('n') or 1, m['X']
    if x <= 0:
        return None
    o = K['other']
    small = lambda c, e, f=1: ('Other', up(c * x ** e, 1984) * o * f)
    if k == 'crush':
        return ('Crushing', up(n * gyra(m['mk']), 1998) * K['gyra']) if i == 'gyratory' else ('Crushing', up(stage(x) * (2 if i == 'hpgr' else 1), 1984) * o)
    if k == 'sag':
        return 'Grinding', up(n * sag(m['kw'] / n), 1984) * K['grind']
    if k in ('tumble', 'stir'):
        return 'Grinding', up(n * ball(m['kw'] / n), 1984) * K['grind']
    if k == 'fl':
        each = column(math.sqrt(m['V'] / 12 * 4 / math.pi)) if i == 'column' else cell(100) * max(1, x / 15000) if i == 'jameson' else cell(m['V'])
        return 'Flotation', up(m['nc'] * (1 if i == 'jameson' else n) * each, 2013) * K['float']
    if k == 'grav':
        return ('Flotation', up(cell(50), 2013) * K['float']) if i == 'flash' else ('Other', up(1820.196 * (x * m['cut'] / 100) ** 0.740, 1984) * o)
    if k == 'cond':
        return 'Flotation', up(cell(x / 24 / 0.5 * 3 / 60), 2013) * K['float']
    if k == 'thick':
        return 'Dewatering', up(n * thick(m['A']), 1984) * K['water'] * (1.5 if i == 'thpaste' else 1)
    if k == 'filter':
        return 'Dewatering', up(filt(x) * (1.71 if m['press'] else 1), 1984) * K['water']
    if k == 'dryer':
        return 'Dewatering', up(dryer(x), 1984) * o
    if k == 'leach':
        return 'Leaching', up(cip(x) * (0.75 if m['cil'] else 1), 1984) * o
    if k == 'mag':
        return small(4597, 0.668) if i == 'wlims' else small(515.411, 0.970)
    if k in ('scrub', 'desl') or (k == 'screen' and i != 'grizzly' and m.get('alone')):
        return small(12518.812, 0.353)
    if k in ('pre', 'coal'):
        return small(1820.196, 0.740) if i == 'jig' else small(3763.892, 0.742)
    if k == 'small':
        return small(1481.236, 0.738)
    if k == 'tail':
        return 'Tailings', up(599.252 * x ** 0.630, 1984) * o
    return None


HOURS = dict(crush=lambda x: 187.2 * x ** 0.279 / 16.54, grind=lambda x: 144.5 * x ** 0.301 / 15.33,
             float=lambda x: (483.344 + 0.026 * x if x > 250 else 9.807 * x ** 0.757) / 14.44, thick=lambda x: (33.289 + 0.005 * x) / 14.89,
             filter=lambda x: 18.964 * x ** 0.470 / 16.22, dry=lambda x: 48.296 * x ** 0.237 / 15.33, leach=lambda x: 14.002 * x ** 0.617 / 16.81,
             mag=lambda x: 5.985 * x ** 0.496 / 15.34, small=lambda x: 18.456 * x ** 0.438 / 14.89, heavy=lambda x: 80.029 * x ** 0.310 / 16.10,
             tail=lambda x: 0.728 * x ** 0.682 / 15.05)
SECTION = dict(crush='crush', sag='grind', tumble='grind', stir='grind', fl='float', thick='thick', filter='filter', dryer='dry', leach='leach', mag='mag', small='small', pre='heavy', coal='heavy', tail='tail')
RAMP = [(1, 1, 1), (0.68, 0.86, 0.96), (0.85, 1, 1)]


def run(x, s):
    tonnes, day = x['t'] * 8760 * s['avail'] / 100, x['t'] * 24
    area = {}
    for m in x['ms']:
        c = machine(m)
        if c:
            area[c[0]] = area.get(c[0], 0) + c[1]
    kinds = {m['k'] for m in x['ms']}
    if s['haul'] and 'crush' in kinds and kinds & {'sag', 'tumble'}:
        area['Stockpile and conveyors'] = K['haul'] * (day / 150000) ** 0.7
    direct = sum(area.values()) * (1 + s['site'] / 100)
    build = direct * (1 + s['ind'] / 100 + s['own'] / 100) * (1 + s['cont'] / 100) * (1 + s['out'] / 100)
    w = 0.080 * max(x['Ai'], 0.005) ** 0.299
    balls = liners = 0.0
    top = {}
    for m in x['ms']:
        if m['X'] <= 0:
            continue
        e = m['kw'] / x['t']
        if m['k'] in ('sag', 'tumble'):
            balls += e * w * bool(m['steel'])
            liners += e * w * 0.11
        elif m['k'] == 'stir':
            balls += e * w / 2
        elif m['k'] == 'crush':
            liners += e * (x['Ai'] + 0.22) / 11 * 0.4536
        sec = SECTION.get(m['k'])
        if sec:
            top[sec] = max(top.get(sec, 0), min(m['X'], day) if sec in ('crush', 'grind') else m['X'])
    hours = 4.041 * day ** 0.692 / 16.13 + 43.589 * day ** 0.488 / 17.93 + sum(HOURS[k](v) for k, v in top.items())
    people = hours * 365 / 1900
    lines = {'Power': x['kwh'] * s['power'], 'Grinding balls': balls * s['balls'], 'Liners and crusher wear': liners * s['liners'], 'Reagents': x['reag'], 'Other reagents and supplies': s.get('sup', 0),
             'Labour': people * 1900 * s['wage'] / tonnes, 'Repair parts': direct * s['parts'] / 100 / tonnes, 'Tailings': s['tailc'], 'Heat for drying': x.get('heat', 0)}
    opex = sum(lines.values())
    work = (opex + s['mine']) * tonnes * 10 / 52
    rows = cash(x['nsr'] * s['price'] / 100 * tonnes, (opex + s['mine']) * tonnes, build, work, s)
    value = lambda d: sum(v / (1 + d) ** i for i, v in enumerate(rows))
    irr = None
    if sum(rows) > 0:
        a, b = 0.0, 5.0
        for _ in range(80):
            c = (a + b) / 2
            a, b = (c, b) if value(c) > 0 else (a, c)
        irr = a
    return dict(area=area, direct=direct, capex=build, lines=lines, opex=opex, people=people, npv=value(s['disc'] / 100), irr=irr, tonnes=tonnes)


def cash(sales, cost, build, work, s):
    years, before, ramp = round(s['life']), round(s['build']), RAMP[s['ramp']]
    out = [-build * v for v in ([1], [0.4, 0.6], [0.2, 0.45, 0.35])[before - 1]]
    out[-1] -= work
    off, loss = min(10, years), 0.0
    for y in range(1, years + 1):
        r = ramp[y - 1] if y <= 3 else 1
        keep = build * s['sust'] / 100 if y < years else 0
        got = sales * r - cost * (0.35 + 0.65 * r) - keep
        profit = got - (build / off if y <= off else 0)
        if profit < 0:
            loss, taxed = loss - profit, 0
        else:
            used = min(loss, profit)
            loss, taxed = loss - used, profit - used
        out.append(got - taxed * s['tax'] / 100 + (work if y == years else 0))
    return out
