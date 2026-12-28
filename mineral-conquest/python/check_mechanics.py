"""Compares every calculator of the mechanics page with mechanics.py on random inputs. Run: python check_mechanics.py [cases for each, 300 if left out]"""
import json, os, random, subprocess, sys
import mechanics

HERE = os.path.dirname(os.path.abspath(__file__))


def main(n):
    p = subprocess.Popen(["node", os.path.join(HERE, "bridge_mechanics.js")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
    def ask(q):
        p.stdin.write(json.dumps(q) + "\n"); p.stdin.flush(); a = json.loads(p.stdout.readline())
        if isinstance(a, dict) and "error" in a: raise RuntimeError(a["error"])
        return a
    page, rnd, worst, cases, names = ask(dict(list=1)), random.Random(5), 0.0, 0, 0
    assert set(page) == set(mechanics.PAGE), "a lesson has no Python copy"
    for lesson, calcs in page.items():
        assert len(calcs) == len(mechanics.PAGE[lesson]), lesson
        for i, c in enumerate(calcs):
            names += 1
            for k in range(n):
                x = [v if not k else v * rnd.uniform(.9, 1.1) for v in c["d"]]
                js, py = ask(dict(id=lesson, i=i, x=x)), mechanics.PAGE[lesson][i](*x)
                assert len(js) == len(py), (lesson, c["n"], js, py)
                gap = max(abs(a - b) / max(abs(a), 1e-6) for a, b in zip(js, py)); worst = max(worst, gap); cases += 1
                assert gap < 1e-9, (lesson, c["n"], x, js, py)
    p.stdin.close()
    print(f"{names} calculators in {len(page)} lessons, {cases} cases, largest gap {worst:.1e}")
    json.dump(dict(lessons=len(page), calculators=names, cases=cases, gap=worst), open(os.path.join(HERE, "results", "mechanics.json"), "w"))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 300)
