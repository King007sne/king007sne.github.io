"""Crops and shrinks the renders into r3d/. Run: python blender/pack.py <outside folder> <cut folder>"""
import sys
from pathlib import Path
from PIL import Image
out = Path(__file__).resolve().parent.parent / 'r3d'; out.mkdir(exist_ok=True)
for folder, tail, width in ((sys.argv[1], '', 720), (sys.argv[2], '-cut', 1120)):
    for f in sorted(Path(folder).glob('*.png')):
        im = Image.open(f).convert('RGBA'); im = im.resize((width, width * 3 // 4), Image.LANCZOS) if im.width != width else im; im.save(out / f'{f.stem}{tail}.webp', quality=82, method=6, alpha_quality=90)
n = list(out.glob('*.webp')); print(len(n), 'pictures,', round(sum(f.stat().st_size for f in n) / 1e6, 1), 'MB')
