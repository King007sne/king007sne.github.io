"""Matches the adsorption rate equation to six measured carbon-in-pulp profiles, then predicts each plant from the other five."""
import json, os, subprocess
import numpy as np
from scipy.optimize import least_squares
H = os.path.dirname(os.path.abspath(__file__))
D = json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require(process.argv[1]).PLANTS))", os.path.join(H, "..", "leach.js")], text=True, encoding="utf-8"))


def solve(d, kM, K, Ye, F):
    """Gold balances on solution and carbon in every tank, as one set of linear equations."""
    m = np.array(d.get("m", [1] * len(d["C"]))); kMs = kM * m / m.mean()   # carbon is not spread evenly in three of the plants
    n = len(d["C"]); A = np.zeros((2 * n, 2 * n)); b = np.zeros(2 * n)
    for i in range(n):
        kM = kMs[i]
        A[i, i] = d["w"] + kM * K; A[i, n + i] = -kM; b[i] = d["t"] * (d["S"][i] - d["S"][i + 1])
        if i: A[i, i - 1] = -d["w"]
        else: b[i] += d["w"] * d["c0"]
        A[n + i, n + i] = F + kM; A[n + i, i] = -kM * K
        if i < n - 1: A[n + i, n + i + 1] = -F
        else: b[n + i] += F * Ye
    x = np.linalg.solve(A, b); return x[:n], x[n:]


def flow(d, Ye):
    got = d["w"] * (d["c0"] - d["C"][-1]) + d["t"] * (d["S"][0] - d["S"][-1])
    return got / (d["Y"][0] - Ye)


def fold(a, b): return float(np.exp(np.mean(np.abs(np.log(np.maximum(a, 1e-4) / np.array(b))))))


out = []
for d in D:
    known = d.get("Ye")
    def parts(p): Ye = known if known is not None else p[2] * d["Y"][-1]; return np.exp(p[0]), np.exp(p[1]), Ye
    def res(p):
        kM, K, Ye = parts(p); C, Y = solve(d, kM, K, Ye, flow(d, Ye)); return np.r_[np.log(np.maximum(C, 1e-5) / d["C"]), np.log(np.maximum(Y, 1e-2) / d["Y"])]
    if d.get("given"):   # constants that the authors measured in batch tests, with the carbon that was really in the tanks
        kM, K = d["given"]; F = flow(d, known); C, Y = solve(d, kM, K, known, F)
        out.append(dict(id=d["id"], kM=kM, K=K, Ye=known, F=F, NTU=kM * K / d["w"], C=C.tolist(), Y=Y.tolist(), foldC=fold(C, d["C"]), foldY=fold(Y, d["Y"]), given=1)); continue
    best = None
    for K0 in (3000, 9000, 25000):
        for u in (0.3, 1, 3):
            x0 = [np.log(d["w"] * u / K0), np.log(K0)] + ([] if known is not None else [0.6])
            lo, hi = [-20, np.log(500)] + ([] if known is not None else [0]), [12, np.log(80000)] + ([] if known is not None else [0.98])
            r = least_squares(res, x0, bounds=(lo, hi))
            if best is None or r.cost < best.cost: best = r
    kM, K, Ye = parts(best.x); F = flow(d, Ye); C, Y = solve(d, kM, K, Ye, F)
    out.append(dict(id=d["id"], kM=kM, K=K, Ye=Ye, F=F, NTU=kM * K / d["w"], C=C.tolist(), Y=Y.tolist(), foldC=fold(C, d["C"]), foldY=fold(Y, d["Y"])))
# Each plant from the others: number of transfer units per tank and K taken as the middle value of the other plants
for i, (d, o) in enumerate(zip(D, out)):
    rest = [q for q in out if q["id"][:2] != o["id"][:2]]
    N, K = np.exp(np.mean([np.log(q["NTU"]) for q in rest])), np.exp(np.mean([np.log(q["K"]) for q in rest]))
    C, Y = solve(d, N * d["w"] / K, K, o["Ye"], o["F"]); o["blind"] = dict(C=C.tolist(), Y=Y.tolist(), foldC=fold(C, d["C"]), foldY=fold(Y, d["Y"]), NTU=N, K=K, caught=float(1 - C[-1] / d["c0"]), real=1 - d["C"][-1] / d["c0"])
json.dump(out, open(os.path.join(H, "results", "leach.json"), "w"), indent=1)
for o in out: print(o["id"], "kM %.4g K %.0f Ye %.0f F %.4f NTU %.2f | fit C x%.2f Y x%.2f | blind C x%.2f Y x%.2f caught %.2f%% real %.2f%%" % (o["kM"], o["K"], o["Ye"], o["F"], o["NTU"], o["foldC"], o["foldY"], o["blind"]["foldC"], o["blind"]["foldY"], 100 * o["blind"]["caught"], 100 * o["blind"]["real"]), [round(x, 3) for x in o["C"]])
