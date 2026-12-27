"""Checks the lessons against answers worked out another way. Run: python test_lessons.py"""
import contextlib, io, math, os, random, runpy, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lessons"); sys.path.insert(0, HERE)


def run(name):
    with contextlib.redirect_stdout(io.StringIO()):
        return runpy.run_path(os.path.join(HERE, name + ".py"))


def near(a, b, tol=1e-6): assert abs(a - b) <= tol * max(1, abs(b)), (a, b)


def main():
    m = run("two_product")                         # recovery again from tonnes instead of grades
    c = m["mass_pull"](0.8, 25, 0.07) / 100; near(m["recovery"](0.8, 25, 0.07), 100 * c * 25 / 0.8)
    m = run("kinetics")                            # step the bank through cell by cell
    left = 1.0
    for _ in range(6): left /= 1 + 0.25 * 3.4
    near(m["bank"](6)[1], 92 * (1 - left)); near(m["batch"](4), 92 * (1 - math.exp(-1)))
    m = run("fit_test")                            # SciPy must find the same pair
    try:
        from scipy.optimize import curve_fit
        p, _ = curve_fit(lambda t, k, r: r * (1 - __import__("numpy").exp(-k * t)), m["time"], m["measured"], [0.5, 90]); near(m["k"], p[0], 1e-4); near(m["r"], p[1], 1e-4)
    except ImportError: print("SciPy is not installed, so one check was skipped")
    m = run("bond"); near(m["bond"](100, 10000, 15), 10 * 15 * (0.1 - 0.01))
    m = run("sizing"); near(m["percent_passing"](m["size_at"](80)), 80)
    m = run("cyclone"); near(m["to_coarse"](90), 65)
    m = run("recycle")                             # the closed answer for a rougher and cleaner
    for k, f in (("copper", 8.0), ("rock", 992.0)):
        r, c = m["rougher"][k], m["cleaner"][k]; near(m["final"][k], f * r * c / (1 - r * (1 - c)))
    m = run("trade_off"); b = m["best"]; assert m["result"](b)[2] >= max(m["result"](b - .25)[2], m["result"](b + .25)[2])
    m = run("uncertainty")                         # spread from the slopes of the formula
    R, s = m["recovery"], 0
    for i, e in enumerate((3, 1, 8)):
        v = [0.8, 25, 0.07]; h = v[i] * 1e-5; u = v[:]; u[i] += h; s += ((R(*u) - R(*v)) / h * v[i] * e / 100) ** 2
    q = m["runs"]; a = sum(q) / len(q); near((sum((x - a) ** 2 for x in q) / len(q)) ** .5, s ** .5, .03)
    m = run("settling"); near(m["velocity"](1)[0], 9.81 * 1e-12 * 1700 / 0.018, 1e-3)
    print("All lesson checks passed")


if __name__ == "__main__":
    main()
