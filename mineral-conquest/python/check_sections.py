"""Compares the leaching, magnet and control pages with sections.py on random inputs, then with results that other authors printed.
Run: python check_sections.py [cases for each, 400 if left out]"""
import json, os, random, subprocess, sys
import sections as S
H = os.path.dirname(os.path.abspath(__file__))


def main(n):
    p = subprocess.Popen(["node", os.path.join(H, "bridge_sections.js")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
    def ask(f, q=None):
        p.stdin.write(json.dumps([f, q]) + "\n"); p.stdin.flush(); a = json.loads(p.stdout.readline())
        if isinstance(a, dict) and "error" in a: raise RuntimeError(a["error"])
        return a
    R = random.Random(11); U = R.uniform; out = {}
    def same(name, a, b, tol, q):
        gap = max(abs(x - y) / max(abs(x), 1e-6) for x, y in zip(a, b)); assert len(a) == len(b) and gap < tol, (name, gap, q, a, b); g = out.setdefault(name, dict(cases=0, gap=0.0)); g["cases"] += 1; g["gap"] = max(g["gap"], gap)
    lb, mb = ask("base"); fit, ores = ask("fit"), ask("ores")
    for _ in range(n):
        q = dict(lb, t=U(50, 900), solids=U(35, 55), sg=U(2.6, 3.2), head=U(.8, 9), dead=U(.05, .5), cn=U(100, 500), o2=U(3, 20), kp=U(.1, 1.5), eat=U(0, 1.5), nL=R.randint(0, 8), vL=U(200, 3000), nA=R.randint(3, 9), vA=U(100, 2500), cil=R.randint(0, 1), conc=U(3, 30), ct=U(1, 40), Ye=U(0, 200), k=U(.004, .04), K=U(2000, 25000))
        same("Gold leaching", ask("leach", q), S.leach(q), 1e-7, q)
        q = dict(mb, t=U(50, 3000), mag=U(12, 60), P5=U(25, 90), wi=U(8, 20), F=U(1000, 9000), P1=U(40, 150), regrind=R.randint(0, 1), P2=U(18, 90), clean=R.randint(0, 3), r=U(94, 99.5)); same("Magnetite drums", ask("lims", q), S.lims(q, fit), 1e-9, q)
        i = R.choice(list(ores)); o = ores[i]; q = dict(id=i, B=U(*o["lim"]), scav=R.randint(0, 1), clean=R.randint(0, 1)); same("High intensity", ask("high", q), S.high(o["feed"], o["pure"], o["k"], q["B"], q["scav"], q["clean"]), 1e-9, q)
        q = dict(m=R.choice(["mag", "hem", "chr", "ilm", "qtz"]), f=R.choice(["drum", "rare", "slon"]), d=U(2, 300), B=U(.05, 1.5)); a = ask("pull", q); m = a[2]; same("Pull on a grain", a[:2], S.pull(m[1], m[2], m[3], a[3], a[4], q["d"]), 1e-9, q)
    for _ in range(max(20, n // 10)):
        h, tc = U(.5, 20), U(.6, 4); q = dict(ks=U(.001, 1), h=h); q.update(K=1 / (q["ks"] * h * (1 + tc)), Ti=4 * h * (1 + tc)); same("Control margins", ask("margins", q), S.margins(q, q), 2e-3, q)
        T = h * U(1, 8); q = dict(k=U(.2, 5), T=T, h=h); q.update(K=T / (q["k"] * h * (1 + tc)), Ti=min(T, 4 * h * (1 + tc)), Td=0); same("Control margins", ask("margins", q), S.margins(q, q), 2e-3, q)
        x = [4.85 * U(.8, 1.2), 4.9 * U(.8, 1.2), 1.09 * U(.8, 1.2), 1.82 * U(.5, 1.5), 8.5 * U(.8, 1.2), 4.1 * U(.8, 1.2), 1.88 * U(.8, 1.2), .4 * U(.8, 1.2)]; q = dict(x=x, u=[4.6, U(40, 80), 5.7, U(70, 170), U(230, 400)], hard=U(.8, 1.3)); d, r = S.mill(q["x"], q["u"], q["hard"]); same("Mill model", ask("mill", q), d + r, 1e-9, q)
    x0 = [4.85, 4.90, 1.09, 1.82, 8.51, 4.11, 1.88, .42]
    for _ in range(4):
        q = dict(gains=[[U(200, 700), U(.6, 1.5)], [U(120, 260), U(.05, .2)], [U(100, 350), U(.04, .15)]], sp=[U(.29, .35), 1.7, U(.63, .72)], hours=3, hard=U(.9, 1.2)); same("Mill with three loops", ask("loops", q), S.loops(x0, [4.64, 65.2, 5.69, 140.5, 374], q["sp"], q["gains"], 3, q["hard"]), 1e-7, q)
    # Results that others printed for their own programs and rules. Nothing here is fitted.
    pub = []
    def said(what, src, mine, theirs, unit): pub.append(dict(what=what, src=src, mine=mine, theirs=theirs, unit=unit))
    st = dict(lb, t=700, solids=50, head=1, dead=.13, kp=.9, cn=130, eat=0, nL=4, vL=960, nA=6, vA=960, conc=15, ct=14.4, Ye=50, k=.005, K=.017 * 11650 / .005); y = ask("leach", st)
    said("Mintek CIP simulator, gold left in solution", "swk", y[19], .005, "mg/L"); said("Mintek CIP simulator, gold held on carbon", "swk", y[-1], 24.9, "kg")
    sg = dict(lb, t=100, solids=50, head=.82, dead=.12, kp=10, cn=130, eat=0, nL=3, vL=1080, nA=8, vA=120, conc=30, ct=1.5, Ye=50, k=.0095, K=52 / .0095); y = ask("leach", sg)
    said("SGS simulator, loaded carbon", "sgs", y[22], 1142, "g/t"); said("SGS simulator, gold held on carbon", "sgs", y[-1], 10, "kg"); said("SGS simulator, total recovery", "sgs", 100 * y[-2], 83.3, "%"); said("SGS simulator, gold left in solution", "sgs", y[21], .01, "mg/L")
    for nm, i, F, m, C in (("test 1", "wa1", 1 / 3097, .0066, [.52, .13, .034, .009, .002]), ("test 2", "wa2", 1 / 6512, .0064, [1, .44, .19, .08, .03])):
        w, c0 = (.4, 2.02) if i == "wa1" else (.8, 2.26); y = ask("profile", dict(id=i, F=w * (c0 - C[-1]) * F, kM=.027 * m, K=10850, Ye=0)); said(f"Nicol and others, {nm}, tank 1 solution", "nfc", y[0], C[0], "mg/L"); said(f"Nicol and others, {nm}, tank 3 solution", "nfc", y[2], C[2], "mg/L")
    a = ask("margins", dict(ks=.1, h=3, K=1 / .6, Ti=24)); b = ask("margins", dict(k=1, T=5, h=1, K=2.5, Ti=5))
    for v, t, u in zip(a, (2.96, 46.9, 1.70), ("gain margin, slow plant", "phase margin, slow plant", "sensitivity peak, slow plant")): said("SIMC rule, " + u, "simc", v, t, "")
    for v, t, u in zip(b, (3.14, 61.4, 1.59), ("gain margin, fast plant", "phase margin, fast plant", "sensitivity peak, fast plant")): said("SIMC rule, " + u, "simc", v, t, "")
    ff, dc = ask("cells", dict(o=dict(ff=1, K=1, Ti=30), feed=.8)), ask("cells", dict(o=dict(dec=1, K=1, Ti=30), feed=.8))
    out_ = dict(models=out, published=pub, survey=ask("survey"), cells=dict(ff=ff, dec=dc)); json.dump(out_, open(os.path.join(H, "results", "sections.json"), "w"), indent=1); p.stdin.close()
    for k, v in out.items(): print(f"{k}: {v['cases']} cases, largest gap {v['gap']:.1e}")
    for q in pub: print(f"  {q['what']}: {q['mine']:.4g} against {q['theirs']:g} {q['unit']}")
    print("mill surveys", [[round(z, 3) for z in s] for s in out_["survey"]]); print("cells", ff, dc)


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 400)
