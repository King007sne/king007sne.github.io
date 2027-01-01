"""Collects every source that the site links to into sources.json, so one page can list them all.
Run from the project folder: python python/gather_sources.py"""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
GROUPS = [
    ("Plants and mineral data", ["mineraldata.js", "study.js", "surveypage.js", "circuit.html"]),
    ("Grinding, simulator methods and P&IDs", ["pages.js", "sim.html", "pidview.js"]),
    ("Tailings and reuse", ["tails.js"]),
    ("Machines", ["machines-crush.js", "machines-grind.js", "machines-class.js", "machines-float.js", "machines-water.js", "machines-coal.js", "machines.html"]),
    ("Bearings, gears, seals and other parts", ["elements-1.js", "elements-2.js", "elements-3.js"])]
STR = r"""(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")"""
PAIR = re.compile(r"\[\s*" + STR + r"\s*,\s*(?:" + STR + r"\s*,\s*)?'(https?://[^']+)'")
LINK = re.compile(r'<a href="(https?://[^"$]+)"[^>]*>(.*?)</a>')
SKIP = re.compile(r"commons\.wikimedia|king007sne|sknxumalo|linkedin|creativecommons|github\.com")
seen, out = set(), []
for name, files in GROUPS:
    rows = []
    for f in files:
        t = (ROOT / f).read_text(encoding="utf-8")
        got = [((a or b), (c or d), u) for a, b, c, d, u in PAIR.findall(t)] + [(re.sub(r"<[^>]+>", "", n), "", u) for u, n in LINK.findall(t)]
        for title, by, url in got:
            url = url.replace("&amp;", "&"); title = title.replace("\\'", "'").strip()
            if SKIP.search(url) or url in seen or "${" in title: continue
            seen.add(url); rows.append([title[:1].upper() + title[1:], by.replace("\\'", "'"), url])
    out.append([name, sorted(rows, key=lambda r: r[0].lower())])
    print(name, len(rows))
(ROOT / "python" / "results" / "sources.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
