"""Builds the website. Run from the project folder: python python/build_site.py

1. Runs every lesson and saves its real output, chart and the answer to its question.
2. Puts the same menu and footer on every page.
3. Makes smaller photos (needs Pillow, skipped if they exist).
4. Copies the finished site into "site/mineral-conquest", its place in the portfolio website.
"""
import contextlib, io, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / "python" / "lessons"
sys.path.insert(0, str(LESSONS))
NUMBER = re.compile(r"(?<![\w.])-?\d[\d,]*\.?\d*")


def run(code):
    """Runs one program and returns what it printed and its chart."""
    sys.modules.pop("show", None)
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(code, "lesson", "exec"), {"__name__": "__main__"})
    chart = sys.modules["show"].CHART if "show" in sys.modules else None
    for line in chart["lines"]:
        line["x"], line["y"] = [float(f"{v:.5g}") for v in line["x"]], [float(f"{v:.5g}") for v in line["y"]]
    return out.getvalue().rstrip(), chart


def answer(text, lesson):
    row = next(r for r in text.splitlines() if r.startswith(lesson["line"]))
    return NUMBER.findall(row[len(lesson["line"]):] if not lesson["line"].strip().isdigit() else row)[lesson["pick"]]


def lessons():
    from lessons import LESSONS as all_lessons
    out = []
    for lesson in all_lessons:
        code = (LESSONS / f"{lesson['id']}.py").read_text(encoding="utf-8").rstrip()
        old, new = lesson["change"]
        assert code.count(old) == 1, (lesson["id"], "the change must match one place")
        text, chart = run(code)
        before, after = answer(text, lesson), answer(run(code.replace(old, new))[0], lesson)
        assert before != after, (lesson["id"], "the change must change the answer")
        out.append({k: lesson[k] for k in ("id", "title", "text", "tex", "why", "ask", "unit")} | dict(code=code, out=text, chart=chart, was=before, answer=after, change=[old, new]))
        print(f"{lesson['id']:12s} {before:>8s} -> {after:>8s} {lesson['unit']}")
    (ROOT / "lessons.js").write_text("// Made by python/build_site.py. Edit the files in python/lessons instead\nconst LESSONS = " + json.dumps(out, ensure_ascii=False, indent=0) + ";\n", encoding="utf-8")


MENU = [("index.html", "Home"), ("sim.html", "Simulator"), ("circuit.html", "Optimiser"), ("learn.html", "Python"),
        ("machines.html", "Machines"), ("elements.html", "Mechanics"), ("lab.html", "Problem lab"), ("daily.html", "Daily problem"), ("case.html", "Case study")]


def menu(page):
    links = "".join(f'<a href="{f}"{" aria-current=page" if f == page else ""}>{n}</a>' for f, n in MENU) + '<a href="https://king007sne.github.io/">Portfolio</a>'
    return f'<!--menu--><a class="skip" href="#content">Skip to the content</a><div class="mc" role="banner"><a class="mc-home" href="index.html"><img src="badge.webp" width="44" height="50" alt=""><b>Mineral Conquest</b></a><nav aria-label="Main">{links}</nav></div><span id="content" tabindex="-1"></span><!--/menu-->'


FOOT = '<!--foot--><div class="mcf" role="contentinfo"><p><b>Mineral Conquest</b> is a project by <a href="https://king007sne.github.io/">Sinethemba Nxumalo</a>, BEng Chemical Engineering graduate. <a href="index.html#about">About and contact</a>. <a href="index.html#credits">Photo credits</a></p><p>For study and early screening. Use site data and site procedures for decisions on a real plant.</p><p>© 2026 Sinethemba Nxumalo. All rights reserved. Pyodide and the photos belong to their owners and keep their own licences.</p></div><!--/foot-->'


def pages():
    for page, _ in MENU:
        if page == "sim.html":
            continue
        f = ROOT / page
        t = f.read_text(encoding="utf-8")
        t = re.sub(r"<!--menu-->.*?<!--/menu-->|<!--foot-->.*?<!--/foot-->", "", t, flags=re.S)
        t = re.sub(r"(<body[^>]*>)", lambda m: m[1] + menu(page), t, count=1)
        t = t.replace("</body>", FOOT + "</body>")
        if "site.css" not in t:
            t = t.replace("</head>", '<link rel="stylesheet" href="site.css"><script src="site.js" defer></script></head>', 1)
        f.write_text(t, encoding="utf-8")


def photos():
    pairs = [(p, 74, 1600) for p in (ROOT / "img").glob("*.jpg")] + [(p, 86, 1280) for p in ROOT.glob("shot-*.png")] + [(ROOT / "badge.png", 90, 234), (ROOT / "logo.png", 90, 440)]
    for src, quality, width in pairs:
        dst = src.with_suffix(".webp")
        if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            continue
        from PIL import Image
        im = Image.open(src)
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(dst, quality=quality, method=6)
        print(f"{src.name}: {src.stat().st_size // 1024} kB to {dst.stat().st_size // 1024} kB")


def folder():
    site = ROOT / "site" / "mineral-conquest"   # the portfolio around it is left alone
    if site.exists():
        for p in site.iterdir():          # keep the Git history
            if p.name != ".git":
                shutil.rmtree(p) if p.is_dir() else p.unlink()
    keep = [p for e in ("*.html", "*.js", "*.css", "*.webp") for p in ROOT.glob(e)] + list((ROOT / "img").glob("*.webp")) + list((ROOT / "pyodide").iterdir())
    keep += [p for p in (ROOT / "python").rglob("*") if p.suffix in (".py", ".js", ".txt", ".json") and "__pycache__" not in p.parts] + [ROOT / "README.md", ROOT / "LICENSE"]
    for p in keep:
        to = site / p.relative_to(ROOT)
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, to)
    # Every file that a page names must be in the folder
    for p in site.glob("*.html"):
        for link in re.findall(r'(?:href|src)="([^"#:]+)(?:#[^"]*)?"|url\(([^):]+)\)', p.read_text(encoding="utf-8")):
            name = link[0] or link[1]
            assert "{" in name or "$" in name or (site / name).exists(), (p.name, name, "is missing")
    print(f"{len(keep)} files, {sum(p.stat().st_size for p in keep) / 1e6:.1f} MB in site/{site.name}/")


if __name__ == "__main__":
    lessons(); photos(); pages(); folder()
