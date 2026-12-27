"""Which setting matters most in a flotation bank?

Each setting is moved down and up by the same share, one at a time,
and the bank is worked out again with flotation.py.
"""
from flotation import bank

SETTINGS = {"jg": "Air rate", "froth": "Froth depth", "frother": "Frother", "collector": "Bubble loading, from collector",
            "volume": "Cell volume", "water": "Water with the feed", "fast": "Speed of the mineral"}


def moved(b, key, factor):
    if key == "fast":                                  # classes 0, 1 and 5 carry the free mineral and middlings
        return {**b, "P": [p * factor if j in (0, 1, 5) else p for j, p in enumerate(b["P"])]}
    return {**b, key: b[key] * factor}


def sensitivity(b, share=0.2):
    now = bank(b)
    rows = []
    for key, name in SETTINGS.items():
        if key != "fast" and not b.get(key):
            continue
        low, high = bank(moved(b, key, 1 - share)), bank(moved(b, key, 1 + share))
        rows.append({"name": name, "low": 100 * (low["recovery"] - now["recovery"]), "high": 100 * (high["recovery"] - now["recovery"]),
                     "grade": [100 * r["grade"] for r in (low, now, high)]})
    rows.sort(key=lambda r: -max(abs(r["low"]), abs(r["high"])))
    return {"recovery": 100 * now["recovery"], "rows": rows}
