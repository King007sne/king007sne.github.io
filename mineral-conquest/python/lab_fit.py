"""Fits four rate models to a laboratory flotation test and compares them.

time in minutes, recovery so far in %. Only the standard library is used.
In the first three models the final recovery R comes straight from least squares,
so only the rate k has to be searched for.
"""
from math import exp, log, sqrt


def share(kind, k, t):
    """Share of the final recovery reached after t minutes."""
    x = k * t
    if x <= 0:
        return 0.0
    if kind == "first":                                # one rate for every grain
        return 1 - exp(-x)
    if kind == "klimpel":                              # rates spread evenly from 0 to k
        return 1 - (1 - exp(-x)) / x
    return x / (1 + x)                                 # second order


def search(f, low, high, rounds=60):
    """Smallest f on a log scale: a coarse scan, then a narrowing range."""
    a, b = log(low), log(high)
    grid = [a + (b - a) * i / 60 for i in range(61)]
    i = min(range(61), key=lambda i: f(exp(grid[i])))
    a, b = grid[max(0, i - 1)], grid[min(60, i + 1)]
    for _ in range(rounds):
        p, q = a + (b - a) / 3, b - (b - a) / 3
        a, b = (a, q) if f(exp(p)) < f(exp(q)) else (p, b)
    return exp((a + b) / 2)


def line(a, y):
    return sum(p * q for p, q in zip(a, y)) / max(sum(p * p for p in a), 1e-12)


def fit_one(kind, time, recovery):
    def final(k):
        return min(100.0, max(0.0, line([share(kind, k, t) for t in time], recovery)))

    def error(k):
        r = final(k)
        return sum((r * share(kind, k, t) - y) ** 2 for t, y in zip(time, recovery))
    k = search(error, 0.005, 60)
    r = final(k)
    return {"k": k, "R": r}, (lambda t: r * share(kind, k, t)), 2


def fit_kelsall(time, recovery):
    """Everything floats in the end: a fast part and a slow part."""
    def slow_share(fast, slow):
        a = [share("first", slow, t) - share("first", fast, t) for t in time]
        y = [v / 100 - share("first", fast, t) for t, v in zip(time, recovery)]
        return min(1.0, max(0.0, line(a, y)))

    def curve(fast, slow):
        s = slow_share(fast, slow)
        return lambda t: 100 * ((1 - s) * share("first", fast, t) + s * share("first", slow, t))

    def error(fast, slow):
        f = curve(fast, slow)
        return sum((f(t) - y) ** 2 for t, y in zip(time, recovery))

    def best_fast(slow):
        return search(lambda fast: error(fast, slow), max(slow, 0.05), 60, 30)
    slow = search(lambda s: error(best_fast(s), s), 1e-5, 0.5, 30)
    fast = best_fast(slow)
    return {"k": fast, "slow": slow, "share": 100 * slow_share(fast, slow)}, curve(fast, slow), 3


NAMES = {"first": "First order", "klimpel": "Klimpel", "second": "Second order", "kelsall": "Kelsall, fast and slow"}


def compare(time, recovery):
    pairs = sorted((float(t), float(r)) for t, r in zip(time, recovery))
    if len(pairs) < 4 or pairs[0][0] <= 0 or len({t for t, _ in pairs}) < 4 or any(not 0 <= r <= 100 for _, r in pairs):
        raise ValueError("The test needs at least four different times above zero, and recoveries from 0 to 100%.")
    time, recovery = [p[0] for p in pairs], [p[1] for p in pairs]
    top = time[-1] * 1.25
    out = []
    for kind, name in NAMES.items():
        p, f, n = fit_kelsall(time, recovery) if kind == "kelsall" else fit_one(kind, time, recovery)
        s = sum((f(t) - y) ** 2 for t, y in zip(time, recovery))
        out.append({"kind": kind, "name": name, **p, "miss": sqrt(s / max(1, len(time) - n)),   # fair to models with fewer numbers
                    "curve": [[top * i / 80, f(top * i / 80)] for i in range(81)]})
    out.sort(key=lambda m: m["miss"])
    return {"points": pairs, "models": out}
