"""Board items that have no model in cad.js: heaps, dams, products, leach tanks, magnets, scrubber and dryers. Simple shapes, metres, Z up."""
import math, random
from mathutils import Vector, noise
pi = math.pi
class Kit:
    def __init__(s, M, mesh): s.M, s.mesh, s.o = M, mesh, []
    def add(s, V, F, m, bevel=.012, angle=35): ob = s.mesh('part', V, F, s.M[m], angle=angle, bevel=bevel); s.o.append(ob); return ob
    def box(s, c, d, m, bevel=.03): x, y, z = [v / 2 for v in d]; V = [(c[0] + a * x, c[1] + b * y, c[2] + e * z) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1)]; return s.add(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel)
    def rev(s, P, m, c=(0, 0, 0), ax='z', n=64, bevel=.0):      # a profile [(radius, height)] turned about an axis
        V, F = [], []
        for i in range(n):
            a = 2 * pi * i / n
            for r, h in P: q = (r * math.cos(a), r * math.sin(a), h); q = q if ax == 'z' else (q[2], q[0], q[1]) if ax == 'x' else (q[0], q[2], q[1]); V.append(tuple(q[j] + c[j] for j in range(3)))
        k = len(P)
        for i in range(n):
            j = (i + 1) % n
            for t in range(k - 1): F.append((i * k + t, j * k + t, j * k + t + 1, i * k + t + 1))
        return s.add(V, F, m, bevel)
    def cyl(s, r, h, m, c=(0, 0, 0), ax='z', n=48): return s.rev([(0, 0), (r, 0), (r, h), (0, h)], m, c, ax, n, .015)
    def tube(s, r, h, m, c=(0, 0, 0), ax='z', t=.06, n=64): return s.rev([(r, 0), (r, h), (r - t, h), (r - t, 0), (r, 0)], m, c, ax, n)
    def bar(s, a, b, r, m, n=12):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); V = [tuple(p + (u * math.cos(2 * pi * i / n) + w * math.sin(2 * pi * i / n)) * r) for p in (a, b) for i in range(n)]
        return s.add(V, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], m, 0)
    def line(s, P, r, m):
        for a, b in zip(P, P[1:]): s.bar(a, b, r, m)
    def heap(s, r, h, m, c=(0, 0, 0), rough=.12, n=90, k=40, sq=1, top=0):    # a cone of loose material with a noisy face
        V = [(c[0], c[1], c[2] + h)]; F = []
        for j in range(1, k + 1):
            for i in range(n):
                a = 2 * pi * i / n; t = j / k; x, y = r * t * math.cos(a), r * t * math.sin(a) * sq; z = h * (1 - max(0, (t - top) / (1 - top))) if top else h * (1 - t) ** 1.05
                d = noise.noise(Vector((x * 1.3, y * 1.3, 3.1))) * rough * 2 + noise.noise(Vector((x * 5, y * 5, 7))) * rough; f = min(1, (1 - t) * 6)
                V.append((c[0] + x * (1 + d * .1), c[1] + y * (1 + d * .1), c[2] + max(0, z + d * f)))
        F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + (j - 1) * n + i, 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j - 1) * n + (i + 1) % n) for j in range(1, k) for i in range(n)]
        return s.add(V, F, m, 0, 60)
    def rock(s, c, r, m):
        import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=r); q = random.random() * 99
        V = [tuple(Vector(c) + v.co * (1 + .55 * noise.noise(v.co / r * .9 + Vector((q, q, 0))))) for v in b.verts]; F = [tuple(v.index for v in f.verts) for f in b.faces]; b.free(); return s.add(V, F, m, 0, 18)
    def rocks(s, n, r, h, m, size=(.12, .34), c=(0, 0, 0), sq=1):
        for _ in range(n):
            a, t = random.random() * 2 * pi, .25 + .85 * random.random(); R = random.uniform(*size); s.rock((c[0] + r * t * math.cos(a), c[1] + r * t * math.sin(a) * sq, c[2] + max(R * .35, h * (1 - t))), R, m)
    def conveyor(s, a, b, w, m='ore'):
        a, b = Vector(a), Vector(b); d = b - a; y = Vector((0, w / 2, 0)) if abs(d.x) > abs(d.y) else Vector((w / 2, 0, 0)); up = Vector((0, 0, .16))
        for k, mm, e in ((1, 'rubber', .0), (.55, m, .07)): V = [tuple(p + q * k + Vector((0, 0, e)) + z) for p in (a, b) for q in (-y, y) for z in (-up * .25, up * .25)]; s.add(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mm, .01)
        for q in (-y * 1.15, y * 1.15):
            s.bar(a + q - up, b + q - up, .07, 'blue'); s.bar(a + q - up * 3.4, b + q - up * 3.4, .05, 'blue'); n = max(3, int(d.length / .9))
            for i in range(n): p, r = a + d * (i / n) + q, a + d * ((i + 1) / n) + q; s.bar(p - up, r - up * 3.4, .03, 'blue') if i % 2 else s.bar(p - up * 3.4, r - up, .03, 'blue')
            for t in (.45, .9): p = a + d * t + q - up * 3.4; s.bar(p, (p.x, p.y, 0), .06, 'dark') if p.z > .3 else None
        for p in (a, b): s.cyl(.17, w * 1.1, 'steel', (p.x, p.y - w * .55, p.z - .18), 'y', 24)
    def motor(s, c, r, l, ax='x'):
        s.cyl(r, l, 'blue', c, ax, 32); s.cyl(r * .3, l * .5, 'steel', tuple(c[i] - (l * .45 if 'xyz'[i] == ax else 0) for i in range(3)), ax, 16)
    def rail(s, P, z, h=1.0):
        for a, b in zip(P, P[1:]):
            s.bar((*a, z + h), (*b, z + h), .035, 'yellow'); s.bar((*a, z + h * .5), (*b, z + h * .5), .025, 'yellow')
        for p in P: s.bar((*p, z), (*p, z + h), .035, 'yellow')
ALL = {}
def item(f): ALL[f.__name__] = lambda M, mesh, f=f: (lambda k: (f(k), k.o)[1])(Kit(M, mesh)); return f
def tank(k, x, y, r, h, top='pulp', agit=True):
    k.tube(r, h, 'paint', (x, y, 0), t=.08); k.cyl(r - .07, .05, top, (x, y, h - .45))
    for z in (.02, h * .33, h * .66, h - .12): k.tube(r + .07, .12, 'paint', (x, y, z), t=.16)
    if agit: k.box((x, y, h + .14), (2 * r + .5, .7, .22), 'dark'); k.cyl(.3, .55, 'dark', (x, y, h + .25)); k.cyl(.36, .9, 'blue', (x, y, h + .8), n=32); k.bar((x, y, h), (x, y, h - .5), .09, 'steel'); k.rail([(x - r, y - .38), (x, y - .38), (x + r, y - .38)], h + .25, .8)

@item
def feed(k): k.heap(3.2, 2.5, 'ore', rough=.2); k.rocks(75, 3.0, 2.3, 'ore', (.14, .42)); k.conveyor((-6.2, 0, 1.0), (-.9, 0, 3.9), 1.0)
@item
def pile(k): k.heap(3.6, 2.9, 'ore', rough=.16); k.rocks(50, 3.4, 2.6, 'ore', (.08, .22)); k.conveyor((-6.6, 0, 1.3), (-.7, 0, 4.2), 1.0)
@item
def dump(k): k.heap(4.6, 2.3, 'waste', rough=.25, top=.42); k.rocks(70, 4.6, 2.1, 'waste', (.14, .4))
@item
def sold(k):
    k.box((0, 1.9, .9), (7.2, .3, 1.8), 'concrete'); [k.box((x, 0, .9), (.3, 4.1, 1.8), 'concrete') for x in (-3.5, 0, 3.5)]
    k.heap(1.65, 1.5, 'conc', (-1.75, -.1, 0), .05); k.heap(1.65, 1.25, 'conc', (1.75, -.2, 0), .05)
@item
def split(k):
    k.rev([(1.3, 2.2), (1.3, 3.6), (1.22, 3.6), (1.22, 2.25), (.3, 2.2)], 'paint'); k.cyl(1.22, .04, 'pulp', (0, 0, 3.35)); k.line([(0, 0, 5.2), (0, 0, 3.7)], .34, 'paint'); k.box((0, 0, 3.55), (2.4, .08, .5), 'steel')
    for x in (-1, 1): k.line([(x * .65, 0, 2.3), (x * 1.3, 0, 1.2), (x * 2.6, 0, 1.2)], .26, 'paint'); k.cyl(.42, .12, 'steel', (x * 2.6 - .06, 0, 1.2), 'x')
    [k.bar((x, y, 0), (x, y, 2.5), .08, 'dark') for x in (-1, 1) for y in (-1, 1)]
def pond(k, m, water=True):
    V, F, n = [], [], 120; P = [(7.0, 0), (5.3, 1.5), (4.9, 1.5), (4.3, 1.05), (0, .95)]
    for i in range(n):
        a = 2 * pi * i / n; w = 1 + .05 * math.sin(3 * a + 1) + .03 * math.sin(7 * a)
        for r, z in P: V.append((r * math.cos(a) * w * 1.2, r * math.sin(a) * w * .8, z + noise.noise(Vector((r * math.cos(a), r * math.sin(a), 0))) * .1 * (z > 0)))
    L = len(P); F = [(i * L + t, (i + 1) % n * L + t, (i + 1) % n * L + t + 1, i * L + t + 1) for i in range(n) for t in range(L - 1)]; f1 = [f for j, f in enumerate(F) if j % (L - 1) < 3]; f2 = [f for j, f in enumerate(F) if j % (L - 1) == 3]
    k.add(V, f1, 'earth', 0, 50); k.add(V, f2, m, 0, 60)
    if water: k.add([(1.3 + 2.9 * math.cos(2 * pi * i / 60) * (1 + .12 * math.sin(5 * 2 * pi * i / 60)), .2 + 1.9 * math.sin(2 * pi * i / 60) * (1 + .1 * math.cos(3 * 2 * pi * i / 60)), 1.1) for i in range(60)], [tuple(range(60))], 'water', 0)
    k.line([(-8.2, -1, .5), (-6.3, -.7, 1.75), (-3.9, -.4, 1.6)], .16, 'dark'); [k.bar((-5.9 + i * .9, -4.1, 1.5), (-5.9 + i * .9, -3.6, 1.1), .09, 'dark') for i in range(0)]
@item
def dam(k): pond(k, 'waste')
@item
def pdep(k): pond(k, 'waste', False); k.heap(3.6, .9, 'waste', (-.6, 0, .95), .06, sq=.66)
@item
def pwt(k): pond(k, 'water', False)
@item
def stack(k): k.heap(5.2, 2.4, 'waste', (1.2, 0, 0), .1, sq=.7, top=.5); k.conveyor((-7.6, 0, .9), (-.6, 0, 4.0), 1.0, 'waste')
@item
def fill(k):
    k.add([(x, y, z) for y in (-2, 2) for x, z in [(-4, 0), (4, 0), (4, 5), (-4, 5)]], [(4, 5, 6, 7), (0, 1, 5, 4)], 'earth', 0); k.box((-3.4, 0, 2.5), (1.2, 4, 5), 'earth', .1); k.box((3.4, 0, 2.5), (1.2, 4, 5), 'earth', .1); k.box((0, 0, 4.7), (5.6, 4, .6), 'earth', .1); k.box((0, .1, 1.2), (5.6, 3.7, 2.4), 'concrete', .05); k.rocks(26, 2.6, 0, 'waste', (.1, .25), (0, .2, 2.35), .6); k.line([(.6, 0, 7), (.6, 0, 4.0)], .22, 'paint')
@item
def cil(k):
    for i in range(3): tank(k, i * 4.7 - 4.7, 0, 2.1, 5.2 - i * .35)
    for i in range(2): k.line([(i * 4.7 - 2.7, 0, 4.6 - i * .35), (i * 4.7 - 1.9, 0, 4.4 - i * .35)], .3, 'paint')
def frame(k, x, y, z, m='dark'):
    for a in (-x, x):
        for b in (-y, y): k.box((a, b, z / 2), (.16, .16, z), m)
    for b in (-y, y): k.box((0, b, z), (2 * x + .2, .18, .2), m)
@item
def wlims(k):
    frame(k, 2.2, 1.1, 1.0); k.rev([(0, -1.9), (.3, -1.9), (.9, -1.75), (.9, 1.75), (.3, 1.9), (0, 1.9)], 'steel', (0, 0, 1.95), 'x', 96); [k.tube(.93, .08, 'rubber', (x, 0, 1.95), 'x', .05) for x in (-1.6, -.8, 0, .8, 1.5)]
    V = []; n = 24
    for x in (-1.95, 1.95):
        for i in range(n + 1): a = pi + pi * i / n; V.append((x, 1.25 * math.cos(a), 1.95 + 1.2 * math.sin(a)))
    N = n + 1; k.add(V, [(i, i + 1, N + i + 1, N + i) for i in range(n)] + [tuple(range(N)), tuple(range(N, 2 * N))[::-1]], 'paint', 0); k.box((0, 1.35, 2.15), (3.9, .5, .9), 'paint'); k.motor((2.25, 0, 1.95), .36, .9); k.line([(0, 0, .8), (0, 0, .25), (0, -1.8, .25)], .2, 'paint')
def slon(k):
    frame(k, 2.3, 1.3, 1.0); k.box((0, 0, 1.25), (4.2, 1.9, .9), 'blue', .08); k.rev([(1.95, -.35), (1.95, .35), (1.35, .35), (1.35, -.35), (1.95, -.35)], 'steel', (0, 0, 2.6), 'y', 96); [k.bar((1.35 * math.cos(a), 0, 2.6 + 1.35 * math.sin(a)), (.2 * math.cos(a), 0, 2.6 + .2 * math.sin(a)), .07, 'dark') for a in [pi * i / 4 for i in range(8)]]
    k.rev([(1.99, -.42), (1.99, -.34), (1.4, -.34), (1.4, -.42), (1.99, -.42)], 'yellow', (0, 0, 2.6), 'y', 96); k.cyl(.26, 1.5, 'brass', (0, -.75, 2.6), 'y'); [k.box((x, y, 2.1), (.3, .3, 1.2), 'paint') for x in (-2.15, 2.15) for y in (-.7, .7)]; [k.box((x, .0, 4.1), (.9, .7, .7), 'paint', .05) for x in (-1.6, 1.6)]; k.line([(0, 0, 5.1), (0, 0, 4.5)], .16, 'copper'); k.motor((.5, -1.15, 1.95), .24, .7)
ALL['slon'] = ALL['slonc'] = lambda M, mesh: (lambda k: (slon(k), k.o)[1])(Kit(M, mesh))
def kiln(k, r, L, tilt, m, hood):
    n = 96; zc = r + 1.5; k.rev([(r - .08, -L / 2), (r, -L / 2), (r, L / 2), (r - .08, L / 2)], m, (0, 0, zc), 'x', n)
    for x in (-L * .3, L * .3): k.rev([(r, -.16), (r + .17, -.16), (r + .17, .16), (r, .16)], 'steel', (x, 0, zc), 'x', n); k.box((x, 0, .35), (.9, 2 * r + .5, .7), 'concrete'); [k.cyl(.3, .4, 'cast', (x - .2, y * r * .72, .98), 'x') for y in (-1, 1)]
    V, F, t = [], [], 72
    for i in range(t * 2):
        a = 2 * pi * i / (2 * t); R = r + (.3 if i % 2 else .13)
        for x in (-.14, .14): V += [(x, r * math.cos(a), zc + r * math.sin(a)), (x, R * math.cos(a), zc + R * math.sin(a))]
    T = 2 * t
    for i in range(T): j = (i + 1) % T; F += [(4 * i + 1, 4 * j + 1, 4 * j + 3, 4 * i + 3), (4 * i, 4 * i + 1, 4 * i + 3, 4 * i + 2)[:0] or (4 * i, 4 * j, 4 * j + 1, 4 * i + 1), (4 * i + 2, 4 * i + 3, 4 * j + 3, 4 * j + 2)]
    k.add(V, F, 'cast', 0, 20); k.box((0, -r - .75, .3), (1.6, 1.1, .6), 'concrete'); k.motor((.2, -r - .75, 1.0), .36, 1.0)
@item
def scrub(k):
    kiln(k, 1.5, 7.0, 0, 'paint', 0); k.line([(-4.9, 0, 4.9), (-3.5, 0, 3.4)], .5, 'paint'); k.box((-4.9, 0, 5.1), (1.7, 1.7, .9), 'paint')
    for i in range(28): a = 2 * pi * i / 28; k.bar((3.5, 1.2 * math.cos(a), 3 + 1.2 * math.sin(a)), (5.3, 1.2 * math.cos(a), 3 + 1.2 * math.sin(a)), .035, 'steel')
    [k.tube(1.25, .08, 'steel', (x, 0, 3), 'x', .08) for x in (4.1, 4.7, 5.25)]
@item
def drot(k):
    kiln(k, 1.35, 11.0, 0, 'paint', 1); k.cyl(1.0, 1.9, 'dark', (-8.2, 0, 2.85), 'x'); k.box((-6.0, 0, 2.5), (1.0, 3.3, 3.7), 'paint'); k.box((6.0, 0, 2.6), (1.2, 3.3, 4.4), 'paint'); k.line([(6.0, 0, 4.8), (6.0, 0, 7.6)], .42, 'steel'); k.line([(-9.4, 0, 2.85), (-8.1, 0, 2.85)], .2, 'copper'); k.box((-7.3, 0, .9), (2.2, 1.5, 1.8), 'concrete')
@item
def dflash(k):
    k.line([(0, 0, 1), (0, 0, 9.5), (2.9, 0, 9.5)], .5, 'paint'); k.cyl(.95, 1.8, 'dark', (-2.7, 0, .6), 'x'); k.cyl(.55, 1, 'paint', (-.9, 0, 1.0), 'x'); k.rev([(.25, 3.2), (1.25, 6.4), (1.25, 9.2), (.6, 9.9), (0, 9.9)], 'paint', (3.5, 0, 0)); k.line([(3.5, 0, 9.8), (3.5, 0, 11.2), (6.1, 0, 11.2), (6.1, 0, 7.5)], .4, 'steel'); k.cyl(.35, .8, 'dark', (3.5, 0, 2.5)); k.box((6.1, 0, 5.7), (2.1, 2.1, 3.6), 'paint'); k.rev([(.2, 2.3), (1.0, 3.9)], 'paint', (6.1, 0, 0), n=4); k.box((.0, 0, 2.7), (1.3, 1.1, .9), 'paint')
    [k.bar((x, y, 0), (x, y, 6.2), .09, 'dark') for x in (2.4, 4.6, 5.1, 7.1) for y in (-1.1, 1.1)]; k.box((.3, 0, .2), (8, 2.6, .4), 'concrete')
@item
def dsteam(k):
    L = 8.5; k.rev([(0, -L / 2), (1.5, -L / 2), (1.5, L / 2), (0, L / 2)], 'paint', (0, 0, 2.6), 'x', 96, .03)
    for x in (-2.7, 2.7): k.rev([(1.5, -.16), (1.68, -.16), (1.68, .16), (1.5, .16)], 'steel', (x, 0, 2.6), 'x', 96); k.box((x, 0, .4), (.9, 3.2, .8), 'concrete'); [k.cyl(.28, .4, 'cast', (x - .2, y, 1.1), 'x') for y in (-1.05, 1.05)]
    for ring, n in ((1.25, 30), (.95, 22)):
        for i in range(n): a = 2 * pi * i / n; k.cyl(.07, .5, 'copper', (L / 2, ring * math.cos(a), 2.6 + ring * math.sin(a)), 'x', 12)
    k.cyl(.3, 1.3, 'steel', (L / 2, 0, 2.6), 'x'); k.line([(L / 2 + 1.3, 0, 2.6), (L / 2 + 2, 0, 2.6), (L / 2 + 2, 0, .4)], .2, 'copper'); k.box((-5, 0, 2.7), (1.5, 3.2, 3.8), 'paint'); k.line([(-5, 0, 4.6), (-5, 0, 6.8)], .4, 'steel'); k.motor((-1, -2.3, 1.1), .38, 1.0); k.box((-.6, -2.3, .35), (1.7, 1, .7), 'concrete')

def build(i, M, mesh): return ALL[i](M, mesh)
# The same heaps with coal on them
for a in ('feed', 'pile', 'sold'): ALL[a + 'c'] = lambda M, mesh, a=a: ALL[a]({**M, 'ore': M['coal'], 'conc': M['coal']}, mesh)
