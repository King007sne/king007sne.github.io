"""Fit the flotation numbers of each mineral to published plant results.

The simulator itself is JavaScript. This script runs it through bridge.js (needs Node.js)
and lets SciPy's least-squares solver choose the numbers.

    python fit_minerals.py lead zinc        fits those minerals
    python fit_minerals.py                  fits all of them

Three misses are reported, in points of recovery:
  matched      the plant's own numbers, all its results used
  period out   the plant's own numbers, tested on results that were left out
  plant out    numbers from the other plants only
"""
import json, os, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.optimize import least_squares

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("FIT_OUT", os.path.join(HERE, "results"))
PRECIOUS = ("gold", "silver", "platinum")
H0 = dict(zinc=5.5, lead=2, nickel=1.8, gold=4, silver=225, platinum=3.6)
START = dict(zinc=(3.4e-4, 1e-5), lead=(4.2e-4, 5.3e-6), nickel=(4.2e-4, 2.5e-5), gold=(3e-4, 1.2e-5), silver=(3.8e-4, 1e-5), platinum=(3.3e-4, 6e-6))
# Plants kept out of the shared numbers. They are only matched one by one, and the shared numbers are tested on them.
# Lead: with these nine in the fit, the miss on plants left out rose from 6.1 to 6.8 points.
# Coal: with these two in the fit it fell by only half a point, and one washery needed a share of middlings above 1.
HOLD = dict(lead=("Rampura Agucha", "Kayad", "Rajpura Dariba", "Sindesar Khurd", "Zawar", "Black Mountain", "Red Dog", "Polaris", "Sasa"), coal=("Kanawha Eagle, West Virginia", "Rydultowy, Poland"))
ZR = 1.75  # usual zinc for each unit of lead


class Bridge:
    """One running copy of the simulator."""
    def __init__(self):
        self.p = subprocess.Popen(["node", os.path.join(HERE, "bridge.js")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)

    def run(self, ore, p, x):
        self.p.stdin.write(json.dumps(dict(ore=ore, p=p, x=x)) + "\n"); self.p.stdin.flush()
        a = json.loads(self.p.stdout.readline())
        if isinstance(a, dict): raise RuntimeError(a["error"])
        return np.array([[np.nan if v is None else v for v in r] for r in a], float)


local = threading.local()
def bridge():
    if not hasattr(local, "b"): local.b = Bridge()
    return local.b


def load(ore):
    js = "const D=require(process.argv[1]).D;console.log(JSON.stringify({rows:D[process.argv[2]],zn:D.leadZn}))"
    q = json.loads(subprocess.check_output(["node", "-e", js, os.path.join(HERE, "..", "mineraldata.js"), ore], text=True))
    rows = [dict(site=s[0] + (" (test)" if s[2] == "lab" else ""), period=r[0], head=r[1], grade=r[2], rec=r[3], zn=None) for s in q["rows"] for r in s[3]]
    if ore == "lead":
        assert len(rows) == len(q["zn"])
        for r, z in zip(rows, q["zn"]): r["zn"] = z
    return rows


class Fit:
    def __init__(self, ore):
        self.ore, self.coal, self.rows = ore, ore == "coal", load(ore)
        self.sites = list(dict.fromkeys(r["site"] for r in self.rows))
        pr = ore in PRECIOUS
        if self.coal:  # natural logs, with the typical value and how far it may move
            self.names = ["kc", "en", "lb", "mid"]; self.mean = np.log([2.104, 0.736, 0.138, 3.9e-5]); self.sd = np.array([1, .7, .5, .7]); self.site_sd = np.array([1, .7, .5, .7]); self.log = [1] * 4
        else:
            k, py = START[ore]
            self.names = ["k", "py", "lk", "s", "tl", "ga", "gt", "za"]; self.log = [1, 1, 1, 1, 0, 0, 1, 0]
            self.mean = np.array([np.log(k), np.log(py), 0, np.log(.06), .4, .7 if pr else 0, 0, .3 if ore == "lead" else 0])
            self.sd = np.array([.3, 1, .35, 1, .3, .4 if pr else 0, .5 if pr else 0, .5 if ore == "lead" and not os.environ.get("NO_ZN") else 0])
            if os.environ.get("NO_ZN"): self.mean[7] = 0
            self.site_sd = np.array([.25, .8, .3, .8, 0, 0, .5 if pr else 0, 0])

    def params(self, x):
        p = {n: float(np.exp(np.clip(v, -20, 6)) if l else max(0, v)) for n, l, v in zip(self.names, self.log, x)}
        if not self.coal: p.update(h0=H0[self.ore], zr=ZR)
        return p

    def model(self, x, rows):
        key = list(dict.fromkeys((float(f"{r['head']:.3g}"), r["zn"]) for r in rows))
        a = bridge().run(self.ore, self.params(x), key); at = {k: v for k, v in zip(key, a)}
        return np.array([at[(float(f"{r['head']:.3g}"), r["zn"])] for r in rows])

    def solve(self, rows, start, prior, sd, wide):
        """wide: many plants at once, each plant counts the same. Otherwise one plant."""
        free = np.flatnonzero(sd); n = {s: sum(r["site"] == s for r in rows) for s in self.sites}
        sr, sc = (3, .12) if wide else (1.5, .05)
        if self.coal: sr, sc = (6, 1.0) if wide else (4, .6)
        w = np.array([n[r["site"]] ** -.25 if wide else 1 for r in rows]); has = np.array([r["grade"] is not None for r in rows])
        R = np.array([r["rec"] for r in rows]); C = np.array([r["grade"] or 1 for r in rows], float)
        def full(y): x = start.copy(); x[free] = y; return x
        def res(y):
            x = full(y); q = self.model(x, rows); e = (q[:, 1] - C) / sc if self.coal else np.log(np.maximum(q[:, 1], 1e-9) / C) / sc
            z = np.concatenate([(q[:, 0] - R) / sr * w, (e * w)[has], (y - prior[free]) / sd[free]]); return np.nan_to_num(z, nan=50, posinf=50, neginf=-50)
        s = least_squares(res, start[free], loss="soft_l1", f_scale=2.0, diff_step=.02, x_scale=np.maximum(sd[free], .1), max_nfev=14 if wide else 10, xtol=1e-3, ftol=1e-3)
        return full(s.x)

    def everything(self, pool):
        rows = self.rows; every = lambda s: [r for r in rows if r["site"] == s]; held = HOLD.get(self.ore, ()); base = [r for r in rows if r["site"] not in held]
        x0 = self.solve(base, self.mean.copy(), self.mean, self.sd, True); jobs = {}
        for s in self.sites:
            rs = every(s); jobs["site", s] = pool.submit(self.solve, rs, x0, x0, self.site_sd, False)
            if s in held: jobs["out", s] = pool.submit(self.model, x0, rs)
            elif len(self.sites) > 1: jobs["out", s] = pool.submit(lambda s=s: self.model(self.solve([r for r in base if r["site"] != s], x0, self.mean, self.sd, True), every(s)))
            if len(rs) >= 4:
                for f in range(4):
                    a, b = [r for i, r in enumerate(rs) if i % 4 != f], [r for i, r in enumerate(rs) if i % 4 == f]
                    jobs["per", s, f] = pool.submit(lambda a=a, b=b: self.model(self.solve(a, x0, x0, self.site_sd, False), b))
        res = {id(r): [None] * 6 for r in rows}; sites = {}
        for s in self.sites:
            rs = every(s); x = jobs["site", s].result(); sites[s] = self.params(x)
            for r, q in zip(rs, self.model(x, rs)): res[id(r)][0:2] = q
            if ("out", s) in jobs:
                for r, q in zip(rs, jobs["out", s].result()): res[id(r)][4:6] = q
            for f in range(4):
                if ("per", s, f) in jobs:
                    for r, q in zip([r for i, r in enumerate(rs) if i % 4 == f], jobs["per", s, f].result()): res[id(r)][2:4] = q
        table = [[r["site"], r["period"], r["head"], r["grade"], r["rec"], *[None if v is None else float(f"{v:.4g}") for v in res[id(r)]]] for r in rows]
        return dict(ore=self.ore, x=self.params(x0), sites=sites, table=table)


def report(q):
    t, coal = q["table"], q["ore"] == "coal"
    def miss(i):
        a = np.array([abs(r[i] - r[4]) for r in t if r[i] is not None]); g = np.array([abs(r[i + 1] - r[3]) if coal else abs(r[i + 1] / r[3] - 1) * 100 for r in t if r[i] is not None and r[3]])
        return f"{a.mean():5.1f} (middle {np.median(a):.1f}, worst {a.max():.1f}) grade {g.mean() if len(g) else np.nan:.1f}" if len(a) else "-"
    print(f"{q['ore']}: {len(q['sites'])} plants, {len(t)} results\n  matched    {miss(5)}\n  period out {miss(7)}\n  plant out  {miss(9)}")
    for s in q["sites"]:
        a = [abs(r[9] - r[4]) for r in t if r[0] == s and r[9] is not None]; m = [abs(r[5] - r[4]) for r in t if r[0] == s]
        print(f"    {s:38s} matched {np.mean(m):5.1f}   plant out {np.mean(a) if a else np.nan:5.1f}")
    print("  ", {k: float(f"{v:.4g}") for k, v in q["x"].items()}, flush=True)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ThreadPoolExecutor(max(2, (os.cpu_count() or 4) - 2)) as pool:
        for ore in sys.argv[1:] or ["zinc", "lead", "nickel", "gold", "silver", "platinum", "coal"]:
            q = Fit(ore).everything(pool); json.dump(q, open(os.path.join(OUT, ore + ".json"), "w"), indent=1); report(q)
    os._exit(0)
