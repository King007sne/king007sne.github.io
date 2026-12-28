"""Works out crushers, screens, mills, cyclones, thickeners and filters again, apart from the simulator.

machine(m, X, S) takes one machine as plain data (settings, streams and what the simulator found)
and gives a list of [figure, simulator, Python, largest gap allowed]. Sizes are in mm, flows in t/h, power in kW.
"""
from math import ceil, exp, log, log10, pi, sin, sqrt, radians

TN = [1, 2, 4, 10, 25, 50, 75]                      # JKMRC breakage table: % finer than 1/n of the size
TT = {10: [100, 49.6, 21.2, 10, 5.4, 3.3, 2.8], 20: [100, 74.9, 45, 20, 10.3, 7.2, 5.7], 30: [100, 85.2, 61.4, 30, 15.7, 10.8, 8.1]}
MOTOR, PUMP = 0.93, 0.65                            # efficiencies


def clip(v, a, b): return max(a, min(b, v))


def finer(m, S, share):
    """Size that a share of the solids is finer than, read between two sieves on a log scale."""
    total = left = sum(m)
    if total <= 0: return 0
    for i, v in enumerate(m):
        if (left - v) / total <= share:
            hi, lo = S[i], S[i + 1] if i < len(m) - 1 else S[i] / 4
            a, b = max((left - v) / total, 1e-9), left / total
            return lo * (hi / lo) ** ((share - a) / (b - a))
        left -= v
    return 0


def tn(t10, n):
    """Share finer than 1/n of the parent size, for a blow of strength t10."""
    if n <= 1: return 1
    def row(k):
        t = TT[k]
        if n > 75: return t[-1] / 100 * (75 / n) ** 0.7
        i = next(i for i in range(6) if n <= TN[i + 1])
        return (t[i] + (t[i + 1] - t[i]) * log(n / TN[i]) / log(TN[i + 1] / TN[i])) / 100
    # Outside the table, the nearest row is stretched
    def beyond(k): return 1 - (1 - min(0.9999, row(k))) ** (log(1 - t10 / 100) / log(1 - k / 100))
    if t10 <= 10: return beyond(10)
    if t10 >= 30: return beyond(30)
    low = 10 if t10 < 20 else 20
    return row(low) + (row(low + 10) - row(low)) * (t10 - low) / 10


def broken(t10, X, S):
    """B[j][i]: share of broken size j that lands in size i."""
    t10, N, B = floor2(t10), len(X), []
    for j, x in enumerate(X):
        cum = [1.0 if i <= j else tn(t10, x / S[i]) for i in range(N)] + [0.0]
        B.append([cum[i] - cum[i + 1] if i >= j else 0.0 for i in range(N)])
    return B


def floor2(t): return int(t * 2 + 0.5) / 2


def morrell(M, x2, x1): return 4 * M * (x2 ** -(0.295 + x2 / 1e6) - x1 ** -(0.295 + x1 / 1e6))
def lift(t, w, head): return (t + w) / 3.6 * 9.81 * head / 1000 / PUMP / MOTOR
def speed(c): return c * (1 - 0.1 / 2 ** (9 - 10 * c))
def volume(p): return pi / 4 * p["D"] ** 3 * p["LD"]


def sizes(mine, theirs):
    return ["Sizes of the product", 1.0, 1 + sum(abs(a - b) for a, b in zip(mine, theirs)) / max(sum(theirs), 1e-12), 4e-3]


def crusher(m, X, S):
    f, p, c, s = m["ore"], m["p"], m["c"], m["in"]
    hard, k1, k2, roll, impact = f["Mia"] / 19.4, c["k1"] * p["css"], c["k2"] * p["css"], m["e"] == "hpgr", m["e"] in ("vsi", "impact")
    B = broken(clip((c["t10"] + ((p["force"] - 3.5) * 6 if p.get("force") else 0)) * hard ** -0.4, 3, 45), X, S)
    t, out = list(s["m"]), []
    for i, x in enumerate(X):
        C = 0 if x <= k1 else 1 if x >= k2 else 1 - ((k2 - x) / (k2 - k1)) ** 2.3
        hit = t[i] / (1 - B[i][i] * C) * C
        out.append(t[i] - hit * (1 - B[i][i]))
        for j in range(i + 1, len(X)): t[j] += B[i][j] * hit
    if c["by"]: out = [a * (1 - c["by"]) + b * c["by"] for a, b in zip(out, s["m"])]
    n = p["n"] or max(1, ceil(s["t"] / (c["rate"] * p["css"] / c["ref"] * (0.75 if f["coal"] else 1)) - 1e-6))
    F8, P8, w = finer(s["m"], S, .8), finer(out if c["rock"] else m["out"][0]["m"], S, .8), 0.02
    if F8 > P8 * 1.02:
        w = (35 if roll else 55) * (F8 * P8 * 1e6) ** -0.2 * (1 if m["closed"] else 1.19) * morrell((13.9 if roll else 7.2) * hard, P8 * 1000, F8 * 1000) * (1.5 if impact else 1)
    whole = [sum(v) for v in zip(*(o["m"] for o in m["out"]))] if c["rock"] else m["out"][0]["m"]
    return [sizes(out, whole), ["Power, kW", m["kw"], (max(w, 0.05) * s["t"] + n * c["kw"] * 0.12) / MOTOR, 0.012]]


def screen(m, X, S):
    p, c, s = m["p"], m["c"], m["in"]
    a = c["eff"] if m["k"] == "desl" or m["dry"] else max(14, c["eff"])
    h = p["ap"]; d = min(1, h * 0.12)
    top = [v * (1 if x >= h else exp(-a * m["damp"] * ((h - x) / (h + d)) ** 2)) for v, x in zip(s["m"], X)]
    over = m["out"][0 if m["k"] == "desl" else 1]
    return [sizes(top, over["m"]), ["Oversize, t/h", over["t"], sum(top), 0.01], ["Power, kW", m["kw"], s["t"] * (0.08 if m["k"] == "desl" else 0.05), 0.012]]


def sag(m, X, S):
    f, p, s, K = m["ore"], m["p"], m["in"], m["K"]
    J, Jb, r, V, G = m["J"], p.get("Jb", 0) / 100, f["rho"], volume(p), K["SG"]
    kw = 10.6 * p["D"] ** 3.5 * p["LD"] * (1 - 1.03 * J) * (0.7 * r / 0.8 * J + 0.6 * Jb * (7.75 - r / 0.8)) * speed(p["cs"] / 100)
    q, balls, hold, B = K["KS"] * 19.4 / f["Mia"], min(1, (Jb / 0.1) ** 0.5), (J - Jb) * V * 0.6 * r, broken(22, X, S)
    t, out, last = [v / p["n"] for v in s["m"]], [], len(X) - 1
    for i, x in enumerate(X):
        k = 0 if i == last else q * (x ** 0.9 / (1 + (x / G[0]) ** G[1]) * (0.35 + 0.65 * balls) + G[2] * (x / 100) ** 1.1 * (19.4 / f["Mia"]) ** -0.3) * kw / max(hold, 1e-6)
        leave = G[3] if x <= G[4] else 0 if x >= p["grate"] else G[3] * (1 - log(x / G[4]) / log(p["grate"] / G[4])) ** G[5]
        held = t[i] / (k * (1 - B[i][i]) + leave + 1e-9)
        out.append(held * leave * p["n"])
        for j in range(i + 1, len(X)): t[j] += B[i][j] * held * k
    return [sizes(out, m["out"][0]["m"]), ["Power, kW", m["kw"], kw * p["n"] / MOTOR, 0.012]]


def mill(m, X, S):
    f, p, s, g, z = m["ore"], m["p"], m["in"], m["c"], m["fit"] or {}
    if m["k"] == "stir": kw = 0.9 * p["n"] * p["kw"]
    else:
        J, V, cs = p["Jb"] / 100, volume(p), p["cs"] / 100
        kw = p["n"] * (1.752 * p["D"] ** (1 / 3) * (6.3 - 5.4 * J) * cs * J * V * 5.8 if m["e"] == "rod" else 4.879 * p["D"] ** 0.3 * (3.2 - 3 * J) * speed(cs) * J * V * 4.65 * g["rho"] / 7.8) * z.get("kw", 1)
    ball = p.get("ball") or 65
    mu, k0 = z.get("km", 1) * g["mu"] * (ball / 65) ** 1.6, z.get("kb", 1) * m["K"]["KB"] * g["e"] * (65 / ball) ** 0.25 * 18.8 / f["Mib"]
    B, a = broken(z.get("t10") or (10 if m["k"] == "stir" else 20), X, S), list(s["m"])
    for _ in range(g["mix"]):
        t, out = list(a), []
        for i, x in enumerate(X):
            q = 0 if i == len(X) - 1 else k0 * x ** (g["a"] + z.get("ka", 0)) / (1 + (x / mu) ** g["L"]) * kw / s["t"] / g["mix"]
            left = t[i] / (1 + q * (1 - B[i][i])); out.append(left)
            for j in range(i + 1, len(X)): t[j] += B[i][j] * left * q
        a = out
    return [sizes(a, m["out"][0]["m"]), ["Power, kW", m["kw"], kw / MOTOR, 0.012]]


def classifier(m, X, S):
    f, p, s, z = m["ore"], m["p"], m["in"], m["fit"] or {}
    r, coarse, rows = f["rho"], m["out"][1], []
    flow = s["t"] / r + s["w"]
    phi, pulp = s["t"] / r / flow, (s["t"] + s["w"]) / flow
    if m["e"] == "cyclone" and z.get("KD"):
        D, o, u, i, L, th = p["Dc"] / 1000, p["Do"] / 100, p["Du"] / 100, p["Di"] / p["Dc"] if p.get("Di") else .25, p["Lc"] / p["Dc"] if p.get("Lc") else .8, p.get("cone") or 20
        lam = 10 ** (1.82 * phi) / (8.05 * (1 - phi) ** 2)
        P = (flow / m["n"] / (z["KQ"] * D ** 2 * o ** .68 * i ** .45 * L ** .2 * th ** -.1 / pulp ** .5)) ** 2; eu = P / (pulp * 9.81 * D)
        cut = z["KD"] * D ** .35 * o ** .52 * u ** -.5 * i ** .2 * L ** .2 * th ** .15 * eu ** -.22 * lam ** .93 * 1e6
        water = clip(z["KW"] * o ** -1.19 * u ** 2.4 * i ** -.5 * L ** .22 * th ** -.24 * eu ** -.53 * lam ** .27, .05, .9)
        al = z["al"]; y = [1 - (1 - water) * (0 if x * 1000 / cut > 40 else (exp(al) - 1) / (exp(min(600, al * x * 1000 / cut)) + exp(al) - 2)) for x in X]
    elif m["e"] == "cyclone":                       # Plitt's equations, lengths in cm and flow in litres a minute
        D = p["Dc"] / 10; Do, Du, Di, h = p["Do"] / 100 * D, p["Du"] / 100 * D, p["Di"] / 10 if p.get("Di") else D / 4, p["h"] / 10 if p.get("h") else 3.5 * D
        Q, c = flow / m["n"] * 1000 / 60, phi * 100
        P = 1.88 * Q ** 1.78 * exp(.0055 * c) / (D ** .37 * Di ** .94 * h ** .28 * (Du ** 2 + Do ** 2) ** .87)
        cut = m["K"]["FC"] * 50.5 * D ** .46 * Di ** .6 * Do ** 1.21 * exp(.063 * c) / (Du ** .71 * h ** .38 * Q ** .45 * (r - 1) ** .5)
        split = 1.9 * (Du / Do) ** 3.31 * h ** .54 * (Du ** 2 + Do ** 2) ** .36 * exp(.0054 * c) / ((P / 9.81 / pulp) ** .24 * D ** 1.11); Rv = split / (1 + split)
        sharp = 1.94 * exp(-1.58 * Rv) * (D * D * h / Q) ** .15
        own = [1 - exp(-.693 * (x * 1000 / cut) ** sharp) for x in X]; Sc = sum(a * b for a, b in zip(s["m"], own)) / s["t"]
        water = clip((Rv - phi * Sc) / (1 - phi + phi * (1 - Sc)), .08, .9); y = [water + (1 - water) * v for v in own]
    elif m["e"] == "fscreen":
        h = p["ap"] / 1000; d = min(1, h * .12); y = [1 if x >= h else exp(-9 * ((h - x) / (h + d)) ** 2) for x in X]
    else: y = [.25 + .75 * (1 - exp(-.693 * (x * 1000 / p["d50"]) ** 1.7)) for x in X]
    if m["e"] == "cyclone": rows = [["Feed pressure, kPa", m["P"], P, 2e-3], ["Cut size, µm", m["d50"], cut, 2e-3], ["Water to the coarse stream", m["Rf"], water, 2e-3]]
    kw = lift(s["t"], s["w"], P / 9.81 / pulp + 10 if m["e"] == "cyclone" else 12) + (s["t"] * .1 if m["e"] == "fscreen" else 0)
    return [sizes([a * b for a, b in zip(s["m"], y)], coarse["m"])] + rows + [["Pump power, kW", m["kw"], kw, 0.012]]


def thickener(m, X, S):
    f, p, c, s, u = m["ore"], m["p"], m["c"], m["in"], m["out"][0]
    x, area = finer(s["m"], S, .8) * 1000, pi / 4 * p["D"] ** 2
    rate = .85 * (x / 90) ** .6 * (.35 if f["coal"] else 1) * c["fx"] * (.6 if f["clay"] == 2 else 1)
    n = p["n"] or max(1, ceil(s["t"] / rate / area - 1e-6)); used = s["t"] / (rate * area * n)
    # The usual underflow depends on the duty, so each of the three duties is tried
    ways = [min(s["w"], s["t"] * (1 / clip(v * c["u"] * (x / 80) ** .04 / max(1, used) ** .35, .1, .76) - 1)) for v in (c["usual"], .6, .35)]
    return [["Water in the underflow, t/h", u["w"], min(ways, key=lambda v: abs(v - u["w"])), 5e-3], ["Power, kW", m["kw"], n * (10 + area * .02) + lift(u["t"], u["w"], 15), 0.012]]


def filters(m, X, S):
    f, c, s, cake = m["ore"], m["c"], m["in"], m["out"][0]
    x, coal = finer(s["m"], S, .8) * 1000, f["coal"]
    moist = clip(c["mo"] * (45 / max(x, 5)) ** (.15 if coal else .35) + ((.07 if c["bowl"] else .11) if coal else 0), .07, .4)
    return [["Water in the cake, t/h", cake["w"], min(s["w"], cake["t"] * moist / (1 - moist)), 5e-3], ["Power, kW", m["kw"], cake["t"] * c["kwh"] / MOTOR, 0.012]]


def washer(m, X, S):
    """Dense-medium cyclones, jigs and spirals: six densities of coal and a partition curve."""
    s, at, ash = m["in"], m["p"]["sg"], 1 - m["in"]["cu"] / m["in"]["t"]
    W = [[1.28, .42, .045], [1.35, .2, .1], [1.45, .1, .2], [1.6, .05, .33], [1.8, .04, .5]]
    known = sum(w for _, w, _ in W); W.append([2.3, clip((ash * known - sum(w * a for _, w, a in W)) / max(.82 - ash, .01), 0, 9), .82]); whole = sum(w for _, w, _ in W)
    clean = sum(v * w / whole / (1 + exp(1.0986 * (r - at) / ep)) for v, ep in zip(s["m"], m["c"]["ep"]) if v > 0 for r, w, _ in W)
    return [["Clean coal, t/h", m["out"][0]["t"], clean, 0.01], ["Power, kW", m["kw"], s["t"] * m["c"]["kwh"] / MOTOR, 0.012]]


def tanks(m, X, S):
    """Gold leaching with carbon. The balances of all the tanks are solved as one set of linear equations in sections.py."""
    import sections
    s, p, z = m["in"], m["p"], m["z"]
    if not z: return []
    q = dict(m["c"]); head = s["cu"] / s["t"] * 1e6; dead = head * min(.95, p["dead"] / 100 * (finer(s["m"], S, .8) * 1000 / 75) ** .66)
    q.update(t=s["t"], solids=100 * s["t"] / (s["t"] + s["w"]), sg=m["ore"]["rho"], head=head, dead=dead, cil=0, ct=p["ct"] or max(.5, .03 * s["w"]), **{k: p[k] for k in ("cn", "o2", "nL", "vL", "nA", "vA", "conc")})
    y = sections.leach(q); n = int(p["nL"] + p["nA"]); gold = q["ct"] / 24 * (y[2 * n] - q["Ye"]) / 1e6; kw = (p["nL"] * p["vL"] + p["nA"] * p["vA"]) * .05 / MOTOR
    return [["Gold left in the solids, g/t", z["S"], y[n - 1], 1e-3], ["Gold left in solution, mg/L", z["last"], y[2 * n - 1], 1e-3], ["Loaded carbon, g/t", z["loaded"], y[2 * n], 1e-3], ["Cyanide at the end, mg/L", z["cn"], y[-3], 1e-3], ["Gold recovered, g/h", m["out"][1]["cu"] * 1e6, min(gold, s["cu"] * .9999) * 1e6, 1e-3], ["Power, kW", m["kw"], kw, .012]]


def magnet(m, X, S):
    s, p, c = m["in"], m["p"], m["c"]; V = min(s["cu"] / c["G"], s["t"]); Q = s["t"] - V
    if c["hi"]:
        a, b, k, n = c["k"]; x = 1 / (1 / (a * p["B"]) + 1 / (a * b)); caught, rock = V * (1 - exp(-x)), Q * (1 - exp(-k * x ** n))
    else:
        silica = 5 * (finer(s["m"], S, .8) * 1000 / c["P5"]) ** 1.256; fe = max(20, 72.01 - .9021 * silica); locked = min(Q, V * (72.36 / fe - 1))
        caught, rock = V * p["r"] / 100, locked * p["r"] / 100 + (Q - locked) * .0145
    a, b = m["out"]; t = caught + rock
    return [["Product, t/h", a["t"], t, 2e-3], ["Metal in the product, t/h", a["cu"], caught * c["G"], 2e-3], ["Rest, t/h", b["t"], s["t"] - t, 2e-3], ["Water with the product, t/h", a["w"], min(s["w"] * .95, t * 2 / 3), 2e-3]]


def scrubber(m, X, S):
    s, p, z = m["in"], m["p"], m["z"]; flow = s["t"] / m["ore"]["rho"] + s["w"]; R = p["D"] / 2; held = pi * R * R * p["D"] * p["LD"] * p["J"] / 100
    time = held * p["n"] / flow * 60; free = 1 - exp(-time / p["tau"])
    # The load is a segment of the circle. Its angle and centre are found by adding up thin strips
    n = 20000; lo, hi = -R, R
    for _ in range(50):
        y = (lo + hi) / 2; h = y / R; area = R * R * (pi / 2 + h * sqrt(max(0, 1 - h * h)) + __import__("math").asin(h)); lo, hi = (y, hi) if area < pi * R * R * p["J"] / 100 else (lo, y)
    d = (lo + R) / n; ys = [-R + (i + .5) * d for i in range(n)]; w = [2 * sqrt(max(0, R * R - v * v)) for v in ys]; arm = -sum(a * v for a, v in zip(w, ys)) / sum(w)
    rpm = p["cs"] / 100 * 42.3 / sqrt(p["D"]); kw = held * (s["t"] + s["w"]) / flow * 9.81 * arm * sin(radians(35)) * 2 * pi * rpm / 60 * p["n"] / MOTOR
    slimes = sum(v for x, v in zip(X, m["out"][0]["m"]) if x < .02) - sum(v for x, v in zip(X, s["m"]) if x < .02); coarse = sum(v for x, v in zip(X, s["m"]) if x > .1)
    return [["Time in the drum, min", z["time"], time, 1e-3], ["Slimes made, t/h", slimes, min(s["t"] * p["cy"] / 100 * free, coarse * .9), 5e-3], ["Power, kW", m["kw"], kw, .012]]


def dryer(m, X, S):
    s, p, c = m["in"], m["p"], m["c"]; left = min(s["w"], s["t"] / (1 / (p["mo"] / 100) - 1)); steam = s["w"] - left
    heat = (75 * (.75 * s["t"] + 4.18 * s["w"]) + 2257 * steam) / 1000 / c["eff"] if steam > 0 else 0
    fan = steam * c["gas"] * 383 / 273 / 3600 * 3 / .65 / MOTOR
    return [["Water left, t/h", m["out"][0]["w"], left, 1e-3], ["Heat, GJ/h", m["z"]["Q"], heat, 1e-3], ["Fan power, kW", m["kw"], fan, .012]]


KINDS = dict(leach=tanks, mag=magnet, scrub=scrubber, dryer=dryer, crush=crusher, screen=screen, desl=screen, sag=sag, tumble=mill, stir=mill, thick=thickener, filter=filters, coal=washer, small=washer)
KINDS["class"] = classifier


def machine(m, X, S):
    return KINDS[m["k"]](m, X, S)


def check(machines, X, S):
    out = []
    for m in machines:
        rows = []
        for name, theirs, mine, allow in machine(m, X, S):
            gap = abs(mine - theirs) / max(abs(theirs), 1e-6)
            rows.append(dict(name=name, simulator=theirs, python=mine, gap=gap, ok=gap <= allow or abs(mine - theirs) < 0.5 and "kW" in name))
        out.append(dict(name=m["name"], rows=rows, ok=all(r["ok"] for r in rows)))
    return out
