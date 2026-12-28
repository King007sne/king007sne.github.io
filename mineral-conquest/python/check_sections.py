"""Compares the leaching, magnet and control pages with sections.py on random inputs, then with results that other authors printed.
Run: python check_sections.py [cases for each, 400 if left out]"""
import json, os, random, subprocess, sys
import sections as S
import support as P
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
    for _ in range(max(30, n // 4)):
        for kind, w, tc, time in (("level", dict(Q=U(50, 5000)), U(.1, 2), 8), ("cn", dict(Q=U(60, 900), W=1, V=U(300, 4000), sp=U(80, 500)), U(5, 100), 600), ("moist", dict(t=U(5, 150), w=U(1, 1), eff=U(.7, .9), sp=U(1, 7)), U(1, 12), 60)):
            if kind == "moist": w["w"] = w["t"] * U(.09, .16)
            q = dict(kind=kind, w=w, tc=tc, d=U(.7, 1.3), time=time); same("Loops on the drawing board", ask("live", q), S.live(**q), 1e-6, q)
    for _ in range(max(30, n // 4)):
        V = U(20, 600); y = 6 * (min(300, V) / 300) ** .31; f = V / U(120, 600); ks = ask("slope", dict(V=V, y=y, q=f)); tc = U(12, 60)      # 2 to 10 minutes in each cell
        q = dict(n=R.randint(1, 8), V=V, y=y, q=f, K=1 / (ks * (tc + 3)), Ti=4 * (tc + 3), ff=R.randint(0, 1), dec=R.randint(0, 1), feed=U(.8, 1.2)); a = ask("row", q); same("Level in a row of cells", a, S.cells(**q), 1e-6, q)
        assert max(abs(v - y) for v in a[-q["n"] - 1:-1]) < .5, ("a level did not come back", q, a[-q["n"] - 1:])
    for i in range(n):
        N = "Sampling and metal accounting"; q = dict(K=U(10, 200), a=U(.9, 1.6), steps=[[U(.5, 3), U(5e3, 5e4)], [U(.05, .4), U(300, 4e3)], [.0075, U(20, 200)]]); same(N, ask("gy", q), P.protocol(**q), 1e-9, q)
        q = dict(t=U(20, 2000), gap=U(10, 300), v=U(.1, 1), need=U(5, 500)); same(N, ask("cutter", dict(q, d=10)), P.cutter(**q), 1e-9, q)
        f, c, r = U(.5, 5), U(20, 60), U(.7, .97); y = f * r / c; m = dict(F=[1e5, U(.3, 2)], C=[1e5 * y, U(.2, 1)], T=[1e5 * (1 - y), U(1, 5)], f=[f, U(1, 6)], c=[c, U(.3, 2)], t=[f * (1 - r) / (1 - y), U(1, 8)]); m = {k: [v[0] * R.gauss(1, v[1] / 100), v[1]] for k, v in m.items()}
        same(N, ask("recon", m), P.reconcile(m), 1e-5, m); same(N, [x + 1e3 for x in ask("metal", m)], [x + 1e3 for x in P.balance(m)], 1e-7, m)
        N = "Conveyors, bins and stockpiles"; q = dict(Q=U(50, 4000), v=U(1, 5), B=U(450, 1800), L=U(20, 2000), H=U(-5, 15), rho=U(.8, 2.6), sur=U(5, 25)); same(N, ask("belt", q), P.belt(**q), 1e-9, q)
        q = {"del": U(30, 60), "rho": U(800, 2800), "c0": U(.1, 4), "slope": U(0, .4), "ff": U(1.1, 1.9), "wall": U(8, 28), "half": U(8, 40), "mdot": U(10, 2000), "lump": U(1, 200), "slot": R.randint(0, 1)}; same(N, ask("bin", q), P.bin_(**q), 1e-7, q)
        if i < 60:
            q = dict(rho=U(500, 2500), D=U(2, 12), z=U(2, 30), wall=U(12, 30), K=U(.3, .6)); same(N, ask("janssen", q), P.janssen(**q), 1e-6, q); a = U(30, 42); same(N, ask("one", dict(rho=1600, H=20, angle=a)), P.live_one(a), 1e-6, a)
            q = dict(d=U(10, 200), g=U(60, 600), phi=U(.01, .4), N=60, seed=R.randint(1, 9999)); a, b = P.cut(q["d"], q["g"], q["phi"], N=60, seed=q["seed"]); same("Locked and free grains", [x + 1e-3 for x in ask("cut", q)], [float(x) + 1e-3 for x in a.flatten()] + [b + 1e-3], 1e-9, q)
        if i < 5: q = dict(P80=U(40, 250), g=U(80, 500), head=U(.4, 4), pure=34.6, rhoM=4.2, rhoG=2.7, Rf=U(80, 98), R0=U(1, 6), fine=U(0, 10), Wi=14, F80=2000, price=7000, power=.1); same("Locked and free grains", ask("float", q), P.float_(**q), 1e-9, q)
        N = "Water, dust, gas and noise"; ions = P.ION; q = dict(t=U(50, 2000), use=U(1, 4), lost=U(.2, .9), raw={k: U(0, 200) for k in ions}, ore={k: U(0, 900) for k in ions}, treat=R.choice([0, U(0, .3)])); same(N, [x + 1e-3 for x in ask("water", q)], [x + 1e-3 for x in P.circuit(**q)], 1e-6, q)
        q = dict(t=U(50, 3000), counts=dict(crush=R.randint(0, 3), screen=R.randint(0, 3), belt=R.randint(1, 9), fine=R.randint(0, 2), fscreen=R.randint(0, 2)), wet=R.randint(0, 1), cover=U(0, 99), U=U(1, 7), M=U(.3, 4), piles=R.randint(0, 3), sil=U(1, 60), resp=U(20, 80), air=U(1, 30), vol=U(1e3, 6e4), h=U(1, 12)); same(N, ask("dust", q), P.dust(**q), 1e-9, q)
        q = dict(cn=U(10, 900), pH=U(8, 12), T=U(5, 40)); same(N, ask("hcn", q), P.hcn(**q), 1e-9, q); q = [U(70, 110) for _ in range(R.randint(1, 5))]; same(N, ask("noise", q), P.noise(q), 1e-9, q)
    # The cube that holds no mineral, by geometry and by counting on a fine grid
    from math import sqrt
    lib = [[d, 100 * P.barren(d, 100, .1), 100 * P.cut(d, 100, .1, n=14, N=1500)[1]] for d in (20, 50, 100)]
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
    low, high = [94, 1.01], [15.7, 1.13]; gy = lambda k, *s: 100 * ask("gy", dict(K=k[0], a=k[1], steps=s))[0]; ce = ask("cema"); sh = ask("ship", dict(oz=620, value=550000, parts=[.5, 1, 5, 6.4])); jb = dict(Q=136.1, v=3.5, B=457, L=152.65, H=40.9, rho=1.2, qB=5.2, qR=8); bn = {"rho": 1300, "c0": .557, "slope": .173, "ff": 1.84, "del": 30, "wall": 19, "half": 28, "mdot": 1, "lump": 1}; pl = lambda o: 100 * ask("pile", dict(rho=1600, H=27.4, angle=38, outs=o))
    sup = [["Sampling error, low-grade gold, three steps", gy(low, [1.2, 12000], [.1, 1000], [.0075, 70]), 16.3, "%", "gyafl"], ["The same without fine grinding", gy(low, [1.2, 12000], [.1, 70]), 37.2, "%", "gyafl"], ["Sampling error, high-grade gold", gy(high, [1.2, 2000], [.1, 200], [.0075, 20]), 13.3, "%", "gyafl"], ["Error of a platinum shipment", sh["pct"], 8.2, "%", "lbma"],
           ["Belt pull, CEMA steps", ce["Te"], 1394.145, "lb", "jom"], ["Motor power, this page against CEMA", ask("belt", jb)[2] * .9, ce["kw"], "kW", "jom"], ["Motor power, this page against DIN", ask("belt", dict(jb, Q=150))[2] * .9, 22.36, "kW", "jom"], ["Belt capacity, 1 000 mm at 2 m/s", ask("belt", dict(Q=1000, v=2, B=1000, L=200, H=0, rho=1))[0], 795, "m³/h", "meka"],
           ["Mass flow limit of a cone", ask("bin", bn)[0], 28, "°", "chase"], ["Smallest opening that does not arch", ask("bin", bn)[1], .161, "m", "chase"], ["Pressure at the bottom of a silo", ask("janssen", dict(rho=560, D=4, z=20, wall=20, K=.4))[0] / 1000, 35.668, "kPa", "chase"], ["Mass of a conical pile", 1.6 * 3.14159265 * (27.4 / P.tan(38)) ** 2 * 27.4 / 3 / 1000, 56, "kt", "pile"], ["Live share, one outlet", pl([0]), 17, "%", "pile"], ["Live share, two outlets", pl([-.25, .25]), 24.9, "%", "pile"], ["Live share, three outlets", pl([-.4, 0, .4]), 26.5, "%", "pile"],
           ["Ionic strength of standard plant water", 1000 * ask("strength"), 21, "mmol/L", "spw"]]
    for w, a, b, u, _ in sup: print(f"  {w}: {a:.4g} against {b:g} {u}")
    print("empty cubes, geometry and counting", lib)
    out_ = dict(support=sup, empty=lib, models=out, published=pub, survey=ask("survey"), cells=dict(ff=ff, dec=dc)); json.dump(out_, open(os.path.join(H, "results", "sections.json"), "w"), indent=1); p.stdin.close()
    for k, v in out.items(): print(f"{k}: {v['cases']} cases, largest gap {v['gap']:.1e}")
    for q in pub: print(f"  {q['what']}: {q['mine']:.4g} against {q['theirs']:g} {q['unit']}")
    print("mill surveys", [[round(z, 3) for z in s] for s in out_["survey"]]); print("cells", ff, dc)


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 400)
