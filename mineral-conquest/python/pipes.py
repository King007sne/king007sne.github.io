"""Checks the slurry pipes of a P&ID: is each one fast enough to keep the solids moving?

check(pipes) takes a list of {tag, dn (mm), flow (m³/h), d50 (m), cv (share of solids by volume), s (density of solids over water), speed, limit}.
The limit is Wasp's form of the Durand equation. A pumped pipe must run 0.3 m/s above it, at 1.2 m/s or more and at 6 m/s or less.
"""
from math import pi, sqrt


def settling_speed(D, d50, cv, s):
    if s <= 1 or cv <= 0: return 0.0
    return 4 * cv ** 0.2 * sqrt(2 * 9.81 * D * (s - 1)) * (d50 / D) ** (1 / 6)


def check(pipes):
    rows = []
    for p in pipes:
        D = p["dn"] / 1000
        v, low = p["flow"] / 3600 / (pi * D * D / 4), settling_speed(D, p["d50"], p["cv"], p["s"])
        gap = max(abs(v - p["speed"]) / v, abs(low - p["limit"]) / max(low, 1e-9))
        rows.append(dict(tag=p["tag"], dn=p["dn"], speed=v, limit=low, gap=gap, moving=v >= max(1.2, low + 0.3) - 1e-9, wearing=v > 6, same=gap < 1e-6))
    return rows
