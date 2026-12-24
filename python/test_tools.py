"""Checks lab_fit.py against SciPy and against tests with a known answer. Run: python test_tools.py"""
import numpy as np
from scipy.optimize import least_squares
from lab_fit import compare

t = np.array([.5, 1, 2, 4, 8, 15])
F = dict(first=lambda p, t: p[1] * (1 - np.exp(-p[0] * t)), klimpel=lambda p, t: p[1] * (1 - (1 - np.exp(-p[0] * t)) / (p[0] * t)),
         second=lambda p, t: p[1] * p[0] * t / (1 + p[0] * t),
         kelsall=lambda p, t: 100 * ((1 - p[2]) * (1 - np.exp(-p[0] * t)) + p[2] * (1 - np.exp(-p[1] * t))))
rng = np.random.default_rng(3); worst = 0
for n in range(60):
    k, R = np.exp(rng.uniform(np.log(.2), np.log(2.5))), rng.uniform(60, 95)
    y = np.clip(F["first"]((k, R), t) + rng.normal(0, 1.2, t.size), 0, 100)
    for m in compare(t, y)["models"]:
        kind = m["kind"]; q = 3 if kind == "kelsall" else 2; mine = m["miss"] ** 2 * (t.size - q)
        starts = [(a, b, s) for a in (.3, 1, 3) for b in (.001, .03) for s in (.1, .4)] if q == 3 else [(a, 85) for a in (.2, 1, 4)]
        box = ([.01, 1e-5, 0], [60, .5, 1]) if q == 3 else ([.005, 0], [60, 100])
        best = min(2 * least_squares(lambda p: F[kind](p, t) - y, s, bounds=box).cost for s in starts)
        worst = max(worst, mine - best)
print(f"Sum of squares never more than {worst:.2e} above SciPy's best")
assert worst < .02
m = {q["kind"]: q for q in compare(t, F["klimpel"]((1.4, 92), t))["models"]}["klimpel"]
assert abs(m["k"] - 1.4) < 1e-3 and abs(m["R"] - 92) < 1e-2
print("All tool checks passed")
