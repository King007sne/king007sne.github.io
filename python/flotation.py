"""One flotation bank, written again in Python from the formulas.

This is separate from the simulator, which is JavaScript. The two are compared to
find mistakes: if both give the same recovery, a slip in one of them is unlikely.
It uses only the standard library, so it also runs inside the web page.

A bank is a dictionary. The classes of solids, in this order:
  0 fast free mineral   1 middling grains   2 contaminant (pyrite)
  3 waste rock          4 metal locked in waste (counted as metal, inside class 3)
  5 slow free mineral
Tonnes are t/h, water is t/h, grain size is mm and time is minutes.
"""
from math import exp

SOLID = (0, 1, 2, 3, 5)


def froth_and_bubbles(b):
    """Bubble size, bubble surface area flux, froth recovery and water carried."""
    jg, depth, frother = b["jg"], b["froth"], b["frother"]
    d32 = (0.9 + 1.9 * exp(-frother / 6)) * (0.62 + 0.36 * jg)              # mm
    sb = 6 * (jg / 100) / (d32 / 1000)                                       # 1/s
    beta = 0.034 * (1 + 0.5 * exp(-frother / 5)) * (1 + (b["collector"] / 120) ** 2)
    rf = exp(-beta * depth / jg) / (1 + exp((jg - 2.6) * 4))
    boil = 1 / (1 + exp((2.45 - jg) * 4))                                    # froth breaks up at high air
    rw = min(0.3, (1 + 2 * boil) * 0.05 * (jg / 1.4) ** 1.3 * (16 / depth) ** 0.7 * (0.55 + 0.45 * frother / 12))
    if b["bed"]:
        rf, rw = 0.95, 0.35
    else:
        rw = min(0.4, rw * b["rb"])
    return d32 * b["bubble"], sb / b["bubble"], rf, rw


def rates(b, sb, rf, rw):
    """Rate of every size and class, 1/min, before the effect of the froth load."""
    v0 = b["cell"] * b["kc"] * sb * 60                    # bubble surface each minute
    P, fine_um, coarse_um = b["P"], b["z"][0], b["z"][1] * b["coarse"]
    out = []
    for x in b["X"]:
        u = x * 1000
        fine = 1 + (fine_um * 0.3 / u) ** 1.6             # fine grains are hit less often
        if b["load"]:
            v = v0 * rf * (1 - rw) if b["bed"] else v0 * (1 - rw)
            out.append([k * v / fine for k in P])
        else:                                            # coal: froth recovery is fixed
            v = v0 * rf * (1 - rw)
            q = 1 / fine / (1 + (u / coarse_um) ** 3)
            out.append([P[0] * v * q, P[1] * v * q, P[2] * v * (min(1, q * 1.15) if P[2] < P[0] else 1),
                        P[3] * v * min(1, q * 1.2), P[4] * v * q, P[5] * v * q])
    return out


def bank(b):
    """Float the feed through the bank, cell by cell."""
    d32, sb, rf, rw = froth_and_bubbles(b)
    R, X, n, stay = rates(b, sb, rf, rw), b["X"], len(b["X"]), 1 - rw
    L, w, load = [list(c) for c in b["feed"]], b["water"], b["load"]
    en = [14 / (1 + (x / 0.13) ** 5) if b["bed"] else exp(-x * 1000 / b["ec"]) * b["ent"] * rw * b["en"] for x in X]
    metal = lambda: (sum(L[0]) + sum(L[5])) * b["G"] + sum(L[1]) * b["G1"] + sum(L[4])
    m0, tau, profile = metal(), 0, []
    for _ in range(b["cells"]):
        pulp = w + sum(sum(L[j]) / (b["rho"][0] if j == 5 else b["rho"][j]) for j in SOLID)     # m3/h
        t = b["tau"] or min(60, b["volume"] * 0.85 / max(pulp / 60, 1e-9))
        area = max(b["area"] or pulp / 60, 0.1)
        tau += t

        def effective_time(conc):
            """Time in the cell, times froth recovery, times the coarse limit, for a froth carrying conc t/h."""
            if not load:
                return [t] * n
            a = max(0, conc) / area
            r = 1 - (1 - (1 if b["bed"] else rf)) * exp(-(0 if b["bed"] else load["a"]) * a)
            z = 1 + (0 if b["bed"] else load["b"]) * (1 - exp(-a))
            return [t * r / (1 + (x * 1000 / (coarse * z)) ** load["cx"]) for x in X]

        def concentrate(conc):
            T, s = effective_time(conc), 0
            for i in range(n):
                for j in SOLID:
                    s += L[j][i] * (1 - stay / (R[i][j] * T[i] + stay + en[i] * (1 if j == 3 else 0.6)))
            return s

        coarse, conc = b["z"][1] * b["coarse"], 0
        if load and not b["bed"]:        # the load sets the froth and the froth sets the load: halve the gap until they agree
            lo, hi = 0, sum(sum(L[j]) for j in SOLID)
            for _ in range(70):
                conc = (lo + hi) / 2
                lo, hi = (conc, hi) if concentrate(conc) > conc else (lo, conc)
        T = effective_time(conc)
        for i in range(n):
            r, u, e = R[i], T[i], en[i]
            for j in (0, 1, 2, 5):
                L[j][i] *= stay / (r[j] * u + stay + e * (1 if b["bed"] else 0.6))
            carried = stay / (r[3] * u + stay + e)
            L[3][i] *= carried
            if L[4][i] > 0:              # a locked grain is mostly waste
                a, y = L[4][i] * carried, (1 - (b["gl"] if load else 0)) / (b["gl"] * b["G"])
                up = min(a - a * stay / (r[4] * u + stay), L[3][i] * 0.5 / y)
                L[4][i] = a - up
                L[3][i] -= up * y
        w *= stay
        profile.append(1 - metal() / m0 if m0 > 0 else 0)
    conc = [[f - l for f, l in zip(F, K)] for F, K in zip(b["feed"], L)]
    solids = sum(sum(conc[j]) for j in SOLID)
    return dict(tails=L, concentrate=conc, water_left=w, minutes=tau, profile=profile, recovery=profile[-1],
                solids=solids, grade=(m0 - metal()) / solids if solids > 0 else 0, bubble=d32, froth=rf)


def compare(b):
    """Largest gap between this file and the simulator, as a share of the solids fed."""
    r, s = bank(b), b["simulator"]
    fed = sum(sum(b["feed"][j]) for j in SOLID)
    gap = max(abs(p - q) for P, Q in zip(r["tails"], s["tails"]) for p, q in zip(P, Q)) / fed
    return r, max(gap, abs(r["recovery"] - s["recovery"]), abs(r["minutes"] / s["minutes"] - 1))
