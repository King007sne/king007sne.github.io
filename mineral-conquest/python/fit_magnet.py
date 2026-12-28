"""Fits the magnetic separation models to published tests and checks them on tests that were left out."""
import json, os, re, subprocess
import numpy as np
from scipy.optimize import least_squares
H = os.path.dirname(os.path.abspath(__file__)); JS = os.path.join(H, "..", "magnet.js")
D = json.loads(subprocess.check_output(["node", "-e", "const M=require(process.argv[1]);console.log(JSON.stringify({g:M.GRIND,t:M.TESTC,d:M.DRUM,o:M.ORES}))", JS], text=True, encoding="utf-8"))


def slope(ores):
    """One exponent for all ores, one size for each: a straight line in logs with a common slope."""
    num = den = 0
    for o in ores:
        x, y = np.log([r[0] for r in o[2]]), np.log([r[3] for r in o[2]]); num += ((x - x.mean()) * (y - y.mean())).sum(); den += ((x - x.mean()) ** 2).sum()
    return num / den


m = slope(D["g"]); res = {"m": m, "ores": {}, "blind": []}
for i, o in enumerate(D["g"]):
    x, y = np.log([r[0] for r in o[2]]), np.log([r[3] for r in o[2]]); res["ores"][o[0]] = float(np.exp(x.mean() - (y.mean() - np.log(5)) / m))
    mb = slope([q for j, q in enumerate(D["g"]) if j != i]); first = max(o[2], key=lambda r: r[0])      # only the coarsest test of this ore is used
    for r in o[2]:
        if r is not first: res["blind"].append((o[0], r[0], r[3], float(first[3] * (r[0] / first[0]) ** mb)))
Fe, Si = np.array([r[2] for o in D["g"] for r in o[2]]), np.array([r[3] for o in D["g"] for r in o[2]])
f1, f0 = np.polyfit(Si, Fe, 1); res["f0"], res["f1"] = f0, -f1; res["feErr"] = float(np.abs(f0 + f1 * Si - Fe).mean())
res["feTest"] = {t[0]: float(np.mean([abs(f0 + f1 * s - fe) for fe, s in t[2]])) for t in D["t"]}
drag = []
for n, P, mass, si, fsi, fe in D["d"]:
    s = 5 * (P / res["ores"][n]) ** m; mag = mass * fe / 72.36; lock = mag * (72.36 / (f0 + f1 * s) - 1); drag.append((mass - mag - lock) / (100 - mag - lock))
res["drag"] = float(np.mean(drag)); res["drags"] = drag
print({k: v for k, v in res.items() if k != "blind"}); print("silica blind, points out:", np.mean([abs(a[2] - a[3]) for a in res["blind"]]), res["blind"])

KS, res["high"] = {}, {}
def curve(k, B): x = k[0] * B / (1 + B / k[1]); return 1 - np.exp(-x), 1 - np.exp(-k[2] * x ** k[3])
def fit(rows, pure, u):
    B = np.array([r[0] for r in rows]) / u; rv = np.array([r[3] for r in rows]) / 100; mass = np.array([r[1] for r in rows]); val = mass * np.array([r[2] for r in rows]) / pure
    v = val / rv; rg = np.clip((mass - val) / (100 - v), 1e-4, .9999)
    x = -np.log(1 - rv); g = -np.log(1 - rg)
    r = least_squares(lambda p: 1 - np.exp(-np.exp(p[0]) * B / (1 + B / np.exp(p[1]))) - rv, [np.log(3), 0], bounds=([-5, -3], [6, np.log(50)]))
    a, b = np.exp(r.x); xx = a * B / (1 + B / b); q = least_squares(lambda p: 1 - np.exp(-np.exp(p[0]) * xx ** p[1]) - rg, [-1, 1], bounds=([-9, .5], [3, 5]))
    return [a, b, np.exp(q.x[0]), q.x[1]], rv, rg, B
for id, o in D["o"].items():
    u = 1000 if o["unit"] == "A" else 1; k, rv, rg, B = fit(o["rows"], o["pure"], u); v, g = curve(k, B)
    loo = []
    for i in range(1, len(o["rows"]) - 1):       # leave out each inner field in turn
        kk = fit([r for j, r in enumerate(o["rows"]) if j != i], o["pure"], u)[0]; a, b = curve(kk, B[i]); loo.append((o["rows"][i][0], float(rv[i] * 100), float(a * 100), float(rg[i] * 100), float(b * 100)))
    KS[id] = [float("%.5g" % (k[0] / u)), float("%.5g" % (k[1] * u)), float("%.5g" % k[2]), float("%.5g" % k[3])]
    res["high"][id] = dict(rec=float(np.abs(v - rv).mean() * 100), gang=float(np.abs(g - rg).mean() * 100), loo=loo)
    print(id, KS[id], "rec out %.1f gangue out %.1f" % (res["high"][id]["rec"], res["high"][id]["gang"]), "left out:", [tuple(round(z, 1) for z in q) for q in loo])
t = open(JS, encoding="utf-8").read(); t = re.sub(r"/\*KS\*/.*?/\*KS\*/", lambda _: "/*KS*/" + json.dumps(KS) + "/*KS*/", t, flags=re.S)
t = re.sub(r"const FIT = \{.*?\};", "const FIT = { m: %.4g, f0: %.4g, f1: %.4g, drag: %.3g };" % (m, f0, -f1, res["drag"]), t)
open(JS, "w", encoding="utf-8").write(t); json.dump(res, open(os.path.join(H, "results", "magnet.json"), "w"), indent=1)
