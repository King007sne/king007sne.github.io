"""Builds the website. Run from the project folder: python python/build_site.py

1. Puts the same menu and footer on every page.
2. Makes smaller photos (needs Pillow, skipped if they exist).
3. Copies the finished site into "site/mineral-conquest", its place in the portfolio website.
"""
import re, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MENU = [("index.html", "Home"), ("sim.html", "Simulator"), ("circuit.html", "Optimiser"), ("machines.html", "Machines"), ("elements.html", "Mechanics"), ("leach.html", "Gold leaching"), ("magnet.html", "Magnets"), ("control.html", "Control"), ("sampling.html", "Sampling"), ("handling.html", "Handling"), ("liberation.html", "Liberation"), ("water.html", "Water and safety"), ("lab.html", "Problem lab"), ("daily.html", "Daily problem"), ("sources.html", "Sources")]
TOPICS = [("Equipment", ["machines.html", "elements.html"]), ("Processes", ["leach.html", "magnet.html", "liberation.html", "control.html"]), ("Plant", ["sampling.html", "handling.html", "water.html"])]


def topics(page):
    name = dict(MENU); inside = any(page in p for _, p in TOPICS)
    lists = "".join(f'<div><b>{t}</b>' + "".join(f'<a href="{f}"{" aria-current=page" if f == page else ""}>{name[f]}</a>' for f in p) + "</div>" for t, p in TOPICS)
    return f'<button type="button" class="mct" popovertarget="mcp"{" aria-current=true" if inside else ""}>Topics</button>', f'<div id="mcp" popover>{lists}</div>'


def menu(page):
    button, box = topics(page); hidden = {f for _, p in TOPICS for f in p}; links = ""
    for f, n in MENU:
        if f in hidden:
            links, button = links + button, ""      # the button stands where the first topic was
        else:
            links += f'<a href="{f}"{" aria-current=page" if f == page else ""}>{n}</a>'
    links += '<a href="../">Portfolio</a>'
    return f'<!--menu--><a class="skip" href="#content">Skip to the content</a><div class="mc" role="banner"><a class="mc-home" href="index.html"><img src="badge.webp" width="44" height="50" alt=""><b>Mineral Conquest</b></a><nav aria-label="Main">{links}</nav><button type="button" class="thm" aria-label="Light or dark colours"></button></div>{box}<span id="content" tabindex="-1"></span><!--/menu-->'


FOOT = '<!--foot--><div class="mcf" role="contentinfo"><p><b>Mineral Conquest</b> is a project by <a href="../">Sinethemba Nxumalo</a>, BEng Chemical Engineering graduate. <a href="index.html#about">About and contact</a>. <a href="index.html#credits">Photo credits</a></p><p>For study and early screening. Use site data and site procedures for decisions on a real plant.</p><p>© 2026 Sinethemba Nxumalo. All rights reserved. Pyodide and the photos belong to their owners and keep their own licences.</p></div><!--/foot-->'


def pages():
    for page, _ in MENU:
        f = ROOT / page
        t = f.read_text(encoding="utf-8")
        if page == "sim.html":      # it has its own menu, and only the topics are shared
            t = re.sub(r"<!--topics-->.*?<!--/topics-->", lambda _: "<!--topics-->" + "".join(topics(page)) + "<!--/topics-->", t, flags=re.S)
            f.write_text(t, encoding="utf-8")
            continue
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
    keep = [p for e in ("*.html", "*.js", "*.css", "*.webp") for p in ROOT.glob(e) if p.name != "cv-public.html"] + list((ROOT / "img").glob("*.webp")) + list((ROOT / "r3d").glob("*.webp")) + list((ROOT / "ores").glob("*.webp")) + list((ROOT / "blender").glob("*.py")) + list((ROOT / "pyodide").iterdir())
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
    photos(); pages(); folder()
