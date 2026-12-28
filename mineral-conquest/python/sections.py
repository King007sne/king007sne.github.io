"""Second version of the gold leaching, magnetic separation and process control models, written apart from the JavaScript ones.
Leaching: every gold balance is one line of a set of linear equations. Magnets: closed formulas. Control: the loops are stepped, and the margins come from complex numbers."""
import cmath, math
import numpy as np
from scipy.optimize import brentq


# ---------- Gold leaching ----------
def leach(p):
    water = p["t"] * (100 - p["solids"]) / p["solids"]; pulp = water + p["t"] / p["sg"]
    nL = 0 if p["cil"] else int(p["nL"]); nA = int(p["nA"]); n = nL + nA; S, cn, out, gain = p["head"], p["cn"], [], []
    for i in range(n):
        h = (p["vA"] if i >= nL else p["vL"]) / pulp
        cn = max(0.0, (cn - 3.43 * p["eat"] * h) / (1 + 0.0147 * p["eat"] * h))
        rate = p["kp"] * cn / 130 * (p["o2"] / 8) ** 0.25
        new = brentq(lambda s: S - s - rate * h * (s - p["dead"]) ** 2, min(p["dead"], S), S, xtol=1e-15, rtol=1e-14) if S > p["dead"] and rate > 0 else S
        gain.append(p["t"] * (S - new)); S = new; out.append(S)
    F = p["ct"] / 24; M = p["vA"] * p["conc"] / 1000; A = np.zeros((n + nA, n + nA)); b = np.zeros(n + nA)
    for i in range(n):                                   # solution
        A[i, i] = water; b[i] = gain[i]
        if i: A[i, i - 1] = -water
        else: b[i] += water * p["c0"]
        if i >= nL: A[i, i] += p["k"] * M * p["K"]; A[i, n + i - nL] = -p["k"] * M
    for j in range(nA):                                  # carbon
        r = n + j; A[r, r] = F + p["k"] * M; A[r, nL + j] = -p["k"] * M * p["K"]
        if j < nA - 1: A[r, r + 1] = -F
        else: b[r] = F * p["Ye"]
    x = np.linalg.solve(A, b); Y = x[n:]
    return out + list(x[:n]) + list(Y) + [cn, F * (Y[0] - p["Ye"]) / (p["t"] * p["head"] + water * p["c0"]), M * Y.sum() / 1000]


# ---------- Magnetic separation ----------
def lims(p, fit):
    iron = lambda s: fit["f0"] - fit["f1"] * s; bond = lambda P, F: max(0.0, 10 * p["wi"] * (P ** -0.5 - F ** -0.5)); r = p["r"] / 100
    mag = p["t"] * p["mag"] / 100; other = p["t"] - mag; P = p["P1"]
    def split(m, rest, P): l = min(rest, m * (72.36 / max(20, iron(5 * (P / p["P5"]) ** fit["m"])) - 1)); return l, rest - l
    l, f = split(mag, other, P); m = mag * r; l *= r; f *= fit["drag"]; E = bond(P, p["F"])
    if p["regrind"] and p["P2"] < P: E += bond(p["P2"], P) * (m + l + f) / p["t"]; P = p["P2"]; l, f = split(m, l + f, P)
    for _ in range(int(p["clean"])): m, l, f = m * r, l * r, f * fit["drag"]
    return [100 * m / (m + l + f) * .7236, m / mag, (m + l + f) / p["t"], E]


def high(feed, pure, k, B, scav, clean):
    a, b, c, n = k; x = 1 / (1 / (a * B) + 1 / (a * b)); rv, rg = -math.expm1(-x), -math.expm1(-c * x ** n); v = 100 * feed / pure
    keep = lambda r: (1 - (1 - r) ** 2 if scav else r) * (r if clean else 1)
    V, G = v * keep(rv), (100 - v) * keep(rg); return [V + G, pure * V / (V + G), V / v]


def pull(rho, chi, sat, B, grad, d):
    s = chi * 1e-8 * B / (4e-7 * math.pi); s = min(s, sat) if sat else s
    return [s * grad / (9.81 * (1 - 1000 / rho)), (d * 1e-6) ** 2 * rho * (s * grad - 9.81 * (1 - 1000 / rho)) / 0.018]


# ---------- Control ----------
def margins(plant, c):
    g = (lambda s: plant["ks"] / s) if plant.get("ks") else (lambda s: plant["k"] / (plant["T"] * s + 1))
    L = lambda w: g(1j * w) * c["K"] * (1 + (1 / (c["Ti"] * 1j * w) if c["Ti"] else 0) + c.get("Td", 0) * 1j * w) * cmath.exp(-1j * w * plant["h"])
    ws = np.logspace(-4, 2, 60001) / plant["h"]; v = np.array([L(w) for w in ws]); ph = np.unwrap(np.angle(v))
    ph += 2 * math.pi * round((-math.pi / 2 - ph[0]) / (2 * math.pi)) if not (plant.get("ks") and c["Ti"]) else 2 * math.pi * round((-math.pi - ph[0]) / (2 * math.pi))
    i = [j for j in range(len(ws) - 1) if abs(v[j]) >= 1 > abs(v[j + 1])][-1]; wc = brentq(lambda w: abs(L(w)) - 1, ws[i], ws[i + 1]); pm = 180 + math.degrees(np.interp(wc, ws, ph))
    j = [q for q in range(len(ws) - 1) if ph[q] > -math.pi >= ph[q + 1]]; gm = min(1 / abs(L(np.interp(-math.pi, [ph[q + 1], ph[q]], [ws[q + 1], ws[q]]))) for q in j)
    return [gm, pm, float(max(1 / np.abs(1 + v)))]


def mill(x, u, hard=1.0, ff=29.6, ar=0.465):
    """Hulbert's mill, sump and cyclone. x: water, solids, fines, rocks and balls in the mill, then water, solids and fines in the sump, m3. Returns rates of change and results."""
    mw, ms, mf, mr, mb, sw, ss, sf = x; MIW, MFS, MFB, SFW, CFF = u; load = mw + ms + mr + mb; phi = math.sqrt(max(0, 1 - (1 / .6 - 1) * ms / mw))
    P = 1662 * .712 * (1 - .5 * (load / (59.12 * .34) - 1) ** 2 - .5 * (phi / .57 - 1) ** 2)
    rocks = P * phi / (3.2 * 6.03 * hard) * mr / (mr + ms); balls = P * phi / 90 * mb / (3.2 * (mr + ms) + 7.85 * mb); fines = P / (3.2 * ff * hard * (1 + .01 * (load / 59.12 - .34)))
    q = 84 * phi * mw / (mw + ms); V = sw + ss; Cw, Cs, Cf = CFF * sw / V, CFF * ss / V, CFF * sf / V; coarse = Cs - Cf
    under = coarse * (1 - .6 * math.exp(-CFF / 129)) * (1 - (Cs / CFF / .7) ** 4) * (1 - (Cf / Cs) ** 4); fu = .6 - (.6 - Cs / CFF) * math.exp(-under / (.87 * 129))
    k = under * (1 - fu) / (fu * (Cw + Cf) - Cf); fines_u = Cf * k; over = (coarse - under, Cf - fines_u)
    return [MIW + Cw * k - q * mw, MFS / 3.2 * (1 - ar) + under + fines_u - q * ms + rocks, MFS / 3.2 * .055 + fines_u - q * mf + fines, MFS / 3.2 * ar - rocks, MFB / 7.85 - balls, q * mw - Cw + SFW, q * ms - Cs, q * mf - Cf], [over[1] / sum(over), P, load / 59.12, V / 3.52, 3.2 * sum(over)]


def loops(x, u, sp, gains, hours, hard):
    """Three PI loops on the mill: feed for filling, pump for sump level, water for size."""
    x, u, dt, I = list(x), list(u), 2 / 3600, [0, 0, 0]; base = [u[1], u[4], u[3]]; ratio = (u[0] / u[1], u[2] / u[1]); lim = [(0, 110), (100, 600), (20, 300)]
    for _ in range(round(hours * 1800)):
        r = mill(x, u, hard)[1]; e = [sp[0] - r[2], r[3] - sp[1], sp[2] - r[0]]; o = []
        for i, (K, Ti) in enumerate(gains):
            d = K * e[i] * dt / Ti; v = base[i] + K * e[i] + I[i] + d; w = min(max(v, lim[i][0]), lim[i][1]); o.append(w)
            if v == w or (v - w) * d < 0: I[i] += d
        u = [ratio[0] * o[0], o[0], ratio[1] * o[0], o[2], o[1]]; d = mill(x, u, hard)[0]; x = [a + b * dt for a, b in zip(x, d)]
    return mill(x, u, hard)[1] + u
