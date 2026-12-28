"""Check the simulator with separate Python code.

1. Banks: flotation.py works out every flotation bank again and compares each class and size.
2. Balance: solids, metal and water are added up around every machine and the whole plant.
3. Machines: machines.py works out crushers, screens, mills, cyclones, thickeners, filters and coal washers again.
4. Pipes: pipes.py checks the speed of every pumped slurry pipe of the P&ID (one plant in ten).

    python check_simulator.py [number of random plants, 200 if left out]
"""
import json, os, random, sys
import flotation, machines, pipes
from fit_minerals import HERE, Bridge

ORES = ["copper", "gold", "silver", "platinum", "nickel", "zinc", "lead", "coal"]
total = lambda L, k: sum(s[k] for s in L)


def ask(b, **q):
    b.p.stdin.write(json.dumps(q) + "\n"); b.p.stdin.flush(); a = json.loads(b.p.stdout.readline())
    if isinstance(a, dict) and "error" in a: raise RuntimeError(a["error"])
    return a


def main(n):
    b, rnd = Bridge(), random.Random(7); jobs = []
    for o in ORES: jobs += [dict(plant=o)] + [dict(plant=o, site=s) for s in ask(b, sites=o)]
    usual = dict(copper=.6, gold=4, silver=225, platinum=3.6, nickel=1.8, zinc=5.5, lead=2, coal=28)
    while len(jobs) < n:
        o = rnd.choice(ORES); job = dict(plant=o, head=usual[o] * rnd.uniform(.6, 1.5), t=rnd.uniform(.6, 1.05))
        if len(jobs) % 2: job["swap"] = rnd.randrange(1, 10 ** 6)      # other machines in the same places
        jobs.append(job)
    banks = worst_bank = checks = bad = 0; worst = 0.0; skipped = 0
    units = wrong = lines = slow = 0; kinds, worst_unit = set(), 0.0
    for i, q in enumerate(jobs):
        a = ask(b, **q, pipes=int(i % 10 == 0))
        if a["stopped"]: skipped += 1; continue
        for k in a["banks"]: banks += 1; worst_bank = max(worst_bank, flotation.compare(k)[1])
        U = a["units"]
        for m, r in zip(U["list"], machines.check(U["list"], U["X"], U["S"])):
            units += 1; wrong += not r["ok"]; kinds.add(m["e"]); worst_unit = max([worst_unit] + [v["gap"] for v in r["rows"]])
        for r in pipes.check(a["pipes"]): lines += 1; slow += not (r["moving"] and r["same"])
        F = a["feed"]
        def same(x, y, base):
            nonlocal checks, bad, worst
            d = abs(x - y) / base; checks += 1; worst = max(worst, d); bad += d > 1e-3
        for m in a["machines"]:
            for k in ("solids", "metal"): same(total(m["in"], k), total(m["out"], k), max(total(m["in"], k), F[k] * .01))
            same(total(m["in"], "water") + m["added"], total(m["out"], "water") + m["returned"], max(total(m["in"], "water") + m["added"], F["solids"] * .01))
        for k in ("solids", "metal"): same(F[k], total(a["end"], k), F[k])
        same(F["water"] + sum(m["added"] for m in a["machines"]), total(a["end"], "water") + sum(m["returned"] for m in a["machines"]), max(sum(m["added"] for m in a["machines"]), F["water"], 1))
    print(f"plants solved {len(jobs) - skipped}, stopped {skipped}\nflotation banks {banks}, largest gap {worst_bank:.1e}\nbalance checks {checks}, failed {bad}, largest gap {worst * 100:.3f}%\nmachines {units} of {len(kinds)} types, failed {wrong}, largest gap {worst_unit:.1e}\npumped pipes {lines}, failed {slow}")
    json.dump(dict(plants=len(jobs) - skipped, banks=banks, bankGap=worst_bank, checks=checks, bad=bad, gap=worst, units=units, kinds=len(kinds), wrong=wrong, unitGap=worst_unit, pipes=lines, slow=slow), open(os.path.join(HERE, "results", "check.json"), "w"))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 200)
    sys.stdout.flush()
    os._exit(0)
