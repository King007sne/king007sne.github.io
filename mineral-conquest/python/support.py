"""Second version of support.js: sampling, metal accounting, conveyors, bins, stockpiles, liberation, plant water, dust, gas and noise."""
import math
import numpy as np
from scipy.optimize import brentq, least_squares
from scipy.integrate import quad

g, pi = 9.81, math.pi
tan = lambda d: math.tan(math.radians(d))


class Draw:
    def __init__(self, seed): self.z = max(1, round(seed) % 2147483647)
    def __call__(self): self.z = self.z * 16807 % 2147483647; return self.z / 2147483647


def protocol(K, a, steps):
    return [math.sqrt(sum(K * d ** a * max(0, 1 / m - 1 / b) for (d, m), b in zip(steps, [math.inf] + [min(m for _, m in steps[:i + 1]) for i in range(len(steps))])))]


def cutter(t, gap, v, need): kg = t * 1000 / 3600 * (gap / 1000 / v); return [kg, max(1, math.ceil(need / kg))]


def reconcile(m):
    keys = "FCTfct"; z = [m[k][0] for k in keys]; s = [m[k][0] * m[k][1] / 100 for k in keys]
    full = lambda x: [x[0] + x[1], x[0], x[1], (x[0] * x[2] + x[1] * x[3]) / (x[0] + x[1]), x[2], x[3]]
    r = least_squares(lambda x: [(a - b) / e for a, b, e in zip(full(x), z, s)], [z[1], z[2], z[4], z[5]], x_scale=[z[1], z[2], z[4], z[5]], xtol=1e-15, ftol=1e-15, gtol=1e-15)
    y = full(r.x); return y + [y[1] * y[4] / (y[0] * y[3])]


def balance(m):
    p = [m[a][0] * m[b][0] for a, b in ("Ff", "Cc", "Tt")]; e = [q * math.sqrt(m[a][1] ** 2 + m[b][1] ** 2) / 100 for q, (a, b) in zip(p, ("Ff", "Cc", "Tt"))]
    f, c, t = (m[k][0] for k in "fct"); ef, ec, et = (m[k][0] * m[k][1] / 100 for k in "fct")
    df, dt, dc = c * t / (f * f * (c - t)), -c * (c - f) / (f * (c - t) ** 2), -t * (f - t) / (f * (c - t) ** 2)     # slopes found by hand
    return [(p[0] - p[1] - p[2]) / p[0] * 100, math.sqrt(sum(x * x for x in e)) / p[0] * 100, c * (f - t) / (f * (c - t)), math.sqrt((df * ef) ** 2 + (dt * et) ** 2 + (dc * ec) ** 2)]


def belt(Q, v, B, L, H, rho, sur=20, qB=None, qR=12, mu=.35, wrap=180, eff=.9):
    B /= 1000; roll = .38 * B; wing = .9 * B - .05 - roll; c, s = math.cos(math.radians(35)), math.sin(math.radians(35)); top = roll + wing * c      # width of the load
    area = top ** 2 * tan(sur) / 6 + (roll + top) / 2 * wing / 2 * s; slope = math.atan(H / max(L, abs(H) + .01)); qB = qB or 11.5 * B; load = Q / 3.6 / v
    pull = max(1.02, 1 + 85 / L) * .02 * L * g * (qR + math.cos(slope) * (2 * qB + load)) + H * g * load
    slack = max(max(0, pull) / (math.exp(mu * math.radians(wrap)) - 1), (qB + load) * g * 1.2 / .16)
    return [area * v * 3600 * rho * math.cos(slope), pull, pull * v / 1000 / eff, slack, pull + slack]


def bin_(rho, c0, slope, ff, wall, half, mdot, lump, slot, **k):
    s, w = math.sin(math.radians(k["del"])), math.sin(math.radians(min(wall, k["del"] * .999)))
    limit = 90 - math.degrees(math.acos((1 - s) / (2 * s)) + math.asin(w) + math.asin(w / s)) / 2
    strong = brentq(lambda x: x - (c0 + slope * ff * x), 0, 1e6) if slope * ff < 1 else math.inf; arch = (1 + half / 180 if slot else 2 + half / 60) * strong * 1000 / rho / g
    # Johanson's rule turned round for the opening: rate = 3.6 rho k sqrt(g / (2 (1 + m) tan)) B^2.5
    k = 3.6 * rho * (3 if slot else pi / 4) * math.sqrt(g / (2 * (1 if slot else 2) * tan(half))); return [limit, arch, (mdot / k) ** .4, max(arch, lump * (3 if slot else 6) / 1000, (mdot / k) ** .4)]


def janssen(rho, D, z, wall, K):
    from scipy.integrate import solve_ivp
    return [solve_ivp(lambda _, p: rho * g - 4 * tan(wall) * K / D * p, (0, z), [0.0], rtol=1e-10, atol=1e-8).y[0, -1]]


def live_one(angle): a, b = tan(angle), tan(angle + 10); return [quad(lambda r: 2 * pi * r * max(0, 1 - r * (a + b)), 0, 1 / (a + b))[0] / (pi / 3 / a ** 2)]


def cut(d, gr, phi, n=6, N=700, seed=3, rhoM=4.2, rhoG=2.7):
    r, R = Draw(seed), gr / 2; w = d + gr; lam = -math.log(1 - phi) * w ** 3 / (4 / 3 * pi * R ** 3); stop = math.exp(-lam); q = np.zeros((4, 2)); none = 0; ax = (np.arange(n) + .5) * d / n; P = np.stack(np.meshgrid(ax, ax, ax, indexing="ij"), -1).reshape(-1, 3)
    for _ in range(N):
        k, p = 0, r()
        while p > stop: k += 1; p *= r()
        S = np.array([[r() * w - R for _ in range(3)] for _ in range(k)]).reshape(-1, 3)
        v = (((P[:, None] - S[None]) ** 2).sum(-1) < R * R).any(1).mean() if k else 0.0
        q[int(v >= .3) + int(v >= .6) + int(v >= .9)] += (v * rhoM, (1 - v) * rhoG); none += v == 0
    return q / N, none / N


def barren(d, gr, phi):
    R = gr / 2; return (1 - phi) ** ((d ** 3 + 6 * d * d * R + 3 * pi * d * R * R + 4 / 3 * pi * R ** 3) / (4 / 3 * pi * R ** 3))


SIZES = [212, 150, 106, 75, 53, 38, 27, 19, 13, 7]


def float_(P80, g, head, pure, rhoM, rhoG, Rf, R0, fine, Wi, F80, **_):
    gr = g; vm, vg = head / pure / rhoM, (1 - head / pure) / rhoG; phi = vm / (vm + vg); e = [math.inf, 180, 126, 89, 63, 45, 32, 23, 16, 10, 0]; small = lambda x: 1 - .2 ** (x / P80)
    met = rock = up = drag = free = 0.0
    for i, d in enumerate(SIZES):
        q = cut(d, gr, round(phi, 15), rhoM=rhoM, rhoG=rhoG)[0]; q = q * (small(e[i]) - small(e[i + 1])) / q.sum()
        for m, o in q:
            s = m / rhoM / (m / rhoM + o / rhoG) if m + o else 0; R = (R0 + (Rf - R0) * s / (1 + fine / d)) / 100; met += m; rock += o; up += m * R; drag += o * R
        free += q[3, 0]
    return [free / met, up / met, up / (up + drag) * pure, 10 * Wi * (P80 ** -.5 - F80 ** -.5)]


ION = dict(Ca=(40.08, 2), Mg=(24.305, 2), Na=(22.99, 1), Cl=(35.45, 1), SO4=(96.06, 2), NO3=(62.0, 1), CO3=(60.01, 2))
strength = lambda w: sum(w.get(k, 0) / 1000 / m * z * z for k, (m, z) in ION.items()) / 2
act2 = lambda I: 10 ** (-.509 * 4 * (math.sqrt(I) / (1 + math.sqrt(I)) - .3 * I))


def circuit(t, use, lost, raw, ore, treat=0, out=.95, **_):
    away = t * min(use, lost); clean = (t * use - away) * treat * out; c = {k: (raw.get(k, 0) * away + ore.get(k, 0) * t) / (away + clean) for k in ION}
    s0 = 2.6 / 172.17; K = (s0 * act2(4 * s0)) ** 2; ca, so = c["Ca"] / 40080, c["SO4"] / 96060
    def over(x): return (ca - x) * (so - x) * act2(min(.5, strength({**c, "Ca": (ca - x) * 40080, "SO4": (so - x) * 96060}))) ** 2 / K - 1
    x = brentq(over, 0, min(ca, so), xtol=1e-16) if over(0) > 0 else 0; c["Ca"] -= x * 40080; c["SO4"] -= x * 96060
    return [c[k] for k in ION] + [strength(c), x * 172.17 * (away + clean)]


def dust(t, counts, wet, cover, U, M, piles, sil, resp, air, vol, h):
    F = dict(crush=(1.2, .27), fine=(7.5, .6), screen=(4.3, .37), fscreen=(36, 1.1), belt=(.55, .023)); inside = t * sum(counts.get(k, 0) * F[k][int(wet)] for k in F)
    out = piles * t * .56 * (U / 2.2) ** 1.3 / (M / 2) ** 1.4; mg = inside * (1 - cover / 100) * 1000 * resp / 100 / (vol * air); return [out, inside, mg, mg * sil / 100 * h / 8]


def hcn(cn, pH, T=25): H, K = 10 ** -pH, 10 ** -9.2; return [H / (H + K), cn / 26020 * H / (H + K) / (12 * math.exp(5000 / (T + 273.15) - 5000 / 298.15)) / 1.01325 * 1e6]


def noise(L): t = 10 * math.log10(sum(10 ** (v / 10) for v in L)); return [t, 8 * 2 ** ((85 - t) / 3)]
