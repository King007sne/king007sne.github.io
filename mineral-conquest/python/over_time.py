"""The plant hour by hour, written a second time to check time.js. Same random numbers, so both must give the same year."""
from math import cos, exp, floor, gamma, log, pi, sqrt

DT, SHAPE, SPREAD = 0.25, 1.12, 0.9


def stream(seed):
    z = max(1, floor(seed) % 2147483647)
    for _ in range(5):
        z = z * 16807 % 2147483647
    while True:
        z = z * 16807 % 2147483647
        yield z / 2147483647


def normal(r):
    a = next(r)
    return sqrt(-2 * log(a)) * cos(2 * pi * next(r))


def life(r, mean):
    return mean / gamma(1 + 1 / SHAPE) * (-log(next(r))) ** (1 / SHAPE)


def repair(r, mean):
    return mean * exp(SPREAD * normal(r) - SPREAD ** 2 / 2)


def between(axis, v):
    v = min(axis[-1], max(axis[0], v))
    i = next((i for i in range(len(axis) - 1) if v <= axis[i + 1]), len(axis) - 2)
    return i, (v - axis[i]) / (axis[i + 1] - axis[i])


def look(sur, w, g):
    (i, a), (j, b) = between(sur['W'], w), between(sur['G'], g)
    return [sum(p * q * sur[k][m][n] for m, p in ((i, 1 - a), (i + 1, a)) for n, q in ((j, 1 - b), (j + 1, b))) for k in ('rate', 'rec', 'con')]


class Machine:
    """Runs for a random time, then needs a random repair"""
    def __init__(self, a, b, every, fix):
        self.a, self.b, self.every, self.fix = a, b, every, fix
        self.up, self.left, self.wait = True, life(a, every), 0.0

    def mend(self):
        if not self.up:
            self.wait -= DT
            if self.wait <= 0:
                self.up, self.left = True, life(self.a, self.every)

    def use(self):
        self.left -= DT
        if self.left <= 0:
            self.up, self.wait = False, repair(self.b, self.fix)


def year(c, sur, base, seed, days=365):
    r = [stream(seed * 1009 + k) for k in (11, 23, 37, 53, 71, 97, 113)]
    crusher, mill, filt, ore = Machine(r[0], r[1], c['cb'], c['cr']), Machine(r[2], r[3], c['mb'], c['mr']), Machine(r[4], r[5], c['fb'], c['fr']), r[6]
    T, head = base['t'], base['head']
    rate0, rec0, con0 = look(sur, 1, 1)
    make = rate0 * head * rec0 / con0
    pile, room = T * c['stock'], make * c['tank']
    stock, tank, held, heldm = pile * 0.6, room * 0.3, T * c['tau'], T * c['tau'] * head
    sg = sw = 1.0
    og = ow = 0.0
    feeding = pulling = True
    full = empty = False
    froth, since, reline, h = 1.0, 9.0, 0.0, 0.0
    keep = exp(-DT / 24 / c['mem'])
    new = sqrt(1 - keep * keep)
    hours, lost = dict.fromkeys(('run', 'slow', 'ore', 'mill', 'reline', 'full'), 0.0), dict.fromkeys(('slow', 'ore', 'mill', 'reline', 'full'), 0.0)
    treated = metal = fed = shipped = 0.0
    for _ in range(round(days * 24 / DT)):
        h += DT
        og = og * keep + new * normal(ore)
        ow = ow * keep + new * normal(ore)
        g, w = max(0.2, 1 + c['cvg'] / 100 * og), max(0.5, 1 + c['cvw'] / 100 * ow)
        crusher.mend()
        if stock >= pile * 0.999: feeding = False
        elif stock < pile * 0.9: feeding = True
        if crusher.up and feeding:
            put = min(T * c['over'], (pile - stock) / DT) * DT
            crusher.use()
            if put > 0:
                sg, sw, stock = (sg * stock + g * put) / (stock + put), (sw * stock + w * put) / (stock + put), stock + put
        why, gap = 'run', c['every'] * 168
        if gap > 0 and floor(h / gap) > floor((h - DT) / gap): reline = c['reline']
        if reline > 0: reline, why = reline - DT, 'reline'
        elif not mill.up: why = 'mill'
        mill.mend()
        if why == 'run':
            if tank >= room * 0.999: full = True
            elif tank < room * 0.85: full = False
            if stock < T * DT * 1.01: empty = True
            elif stock > min(pile * 0.5, T * 2): empty = False
            why = 'full' if full else 'ore' if empty else 'run'
        rate, rec, con = look(sur, sw, sg)
        feed = 0.0
        if why == 'run':
            since += DT
            feed = rate * min(1, since)
            froth += (1 - froth) * (1 - exp(-DT / max(c['settle'], 0.01)))
            mill.use()
            if feed < T * 0.97: why = 'slow'
        else:
            since, froth = 0.0, froth * exp(-DT / 2)
        f = feed * DT
        stock, treated, fed = stock - f, treated + f, fed + f * head * sg
        held, heldm = held + f, heldm + f * head * sg
        k = 1 - exp(-DT / c['tau']) if feed > 0 else 0
        got = heldm * k * rec * froth
        held, heldm, metal, tank = held * (1 - k), heldm * (1 - k), metal + got, tank + got / con
        filt.mend()
        if tank < room * 0.02: pulling = False
        elif tank > room * 0.1: pulling = True
        if filt.up and pulling:
            out = min(make * c['fover'], tank / DT) * DT
            tank, shipped = tank - out, shipped + out
            filt.use()
        hours[why] += DT
        lost['slow' if why == 'run' else why] += max(0, T - feed) * DT
    H = sum(hours.values())
    return dict(run=(hours['run'] + hours['slow']) / H, use=treated / T / H, rec=metal / fed, share=metal / (T * H * head * rec0), hours=hours, lost=lost, shipped=shipped)
