"""Adds up solids, metal and water around every machine and around the whole plant.

It only sees the streams, not how the simulator found them.
machines: a list of {name, in, out, added, returned}. A stream is {solids, metal, water} in t/h.
"""


def total(streams, what):
    return sum(s[what] for s in streams)


def gap(a, b, base):
    """Difference between in and out, as a share of the larger flow."""
    return abs(a - b) / max(base, 1e-12)


def check(machines, feed, products):
    rows = []
    for m in machines:
        ins = {k: total(m["in"], k) for k in ("solids", "metal", "water")}
        outs = {k: total(m["out"], k) for k in ins}
        ins["water"] += m["added"]
        outs["water"] += m["returned"]
        rows.append({"name": m["name"], "in": ins, "out": outs,
                     "gap": max(gap(ins[k], outs[k], max(ins[k], feed["solids" if k == "water" else k] * 0.01)) for k in ins)})
    added, returned = sum(m["added"] for m in machines), sum(m["returned"] for m in machines)
    plant = {k: gap(feed[k], total(products, k), feed[k]) for k in ("solids", "metal")}
    plant["water"] = gap(feed["water"] + added, total(products, "water") + returned, max(feed["water"] + added, 1))
    return {"machines": rows, "plant": plant, "worst": max([r["gap"] for r in rows] + list(plant.values()))}
