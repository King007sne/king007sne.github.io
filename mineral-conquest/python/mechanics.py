"""The calculators of the mechanics lessons, written again in Python from the textbook formulas.

Each function takes the inputs in the order of the page and returns the results in the same order.
check_mechanics.py compares them with the page.
"""
from math import asin, atan, cos, exp, log, log10, pi, radians, sin, sqrt, tan, degrees


def hours(C, P, n, e): return (C / P) ** e * 1e6 / (60 * n)
def torque(P, n): return 9550 * P / n                              # N·m from kW and r/min
def rubbing(D, n): return pi * D / 1000 * n / 60                   # m/s from mm and r/min


def ball_life(C, P, n):
    h = hours(C, P, n, 3)
    return [(C / P) ** 3, h, h / 8760, hours(C, 2 * P, n, 3)]


def ball_faults(N, d, D, n):
    f = n / 60
    return [f, N * f / 2 * (1 - d / D), N * f / 2 * (1 + d / D), f * D / (2 * d) * (1 - (d / D) ** 2)]


def roller_life(C, R, A, Y, n):
    P = R + Y * A
    return [P] + [hours(C, q, n, 10 / 3) for q in (P, R, 2 * P)]


def grease(D, B, stroke): return [0.005 * D * B, 0.005 * D * B / stroke]


def end_play(L, shaft, house, cold):
    grow = 11.5e-6 * L * (shaft - house)
    return [grow, cold - grow]


def taper_push(R, Y): return [R / (2 * Y)]


def film(W, D, L, c, mu, n):
    p, eta, N, v = W * 1000 / (D * L), mu / 1000, n / 60, rubbing(D, n)          # p in MPa
    area = pi * D * L * 1e-6
    return [p, (D / 2 / c) ** 2 * eta * N / (p * 1e6), v, eta * v / (c / 1000) * area * v]


def helical(P, n, z1, z2, m, beta):
    T, b = torque(P, n), radians(beta)
    F = T / (m * z1 / cos(b) / 2)
    return [n * z1 / z2, T, T * z2 / z1 * 0.98, F, F * tan(b), z1 * n / 60]


def bevel(z1, z2, P, n, d):
    a, F = atan(z1 / z2), 2 * torque(P, n) / d
    return [degrees(a), 90 - degrees(a), n * z1 / z2, F, F * tan(radians(20)) * sin(a), F * tan(radians(20)) * cos(a)]


def planetary(sun, ring, N, T, d, n):
    i = (sun + ring) / sun
    F = T / (d / 2) / N
    return [i, n / i, T * i, (ring - sun) / 2, F, 2 * F, ring * n / i / 60]


def packing(D, L, n, q, mu, behind):
    v = rubbing(D, n)
    return [D / 25.4 * 10, D / 25.4 * 12, behind + 35, behind + 70, v, mu * q * 1000 * pi * D * L * 1e-6 * v]


def face_seal(do, di, db, p, spring, n, mu):
    A = pi * (do ** 2 - di ** 2) / 4
    B = (do ** 2 - db ** 2) / (do ** 2 - di ** 2)
    net, v = p * (B - 0.5) + spring, rubbing((do + di) / 2, n)
    return [A, B, net, v, mu * net * 1000 * A * 1e-6 * v]


def shaft(P, n, d, W, l, k):
    T, M, Z = torque(P, n), W * l, pi * d ** 3 / 32               # Z in mm³
    bend, twist = M * 1000 / Z, T * 1000 / (2 * Z)
    both = sqrt(bend ** 2 + 3 * twist ** 2)
    return [T, M, twist, bend, both, k * bend, both / 0.729]


def key(T, d, b, h, L):
    F = T * 1000 / (d / 2)
    return [F / (b * L), F / (h / 2 * L)]


def shims(tir, gap, D, front, back):
    slope = gap / D
    return [tir / 2, slope * 100, slope * front + tir / 2, slope * back + tir / 2]


def v_belt(d, D, C, n, P):
    v, span = rubbing(d, n), sqrt(C ** 2 - (D - d) ** 2 / 4)
    return [n * d / D, v, 2 * C + pi * (D + d) / 2 + (D - d) ** 2 / (4 * C), 180 - 2 * degrees(asin((D - d) / (2 * C))), span, span / 64, P / v]


def oil_flow(H, rise, rest):
    q = H / (870 * 2.0 * rise) * 1000 * 60
    return [q, q * rest, 2 * H]


def viscosity(vg, a, b):
    """Walther's equation through the grade at 40 °C and a usual viscosity at 100 °C."""
    W = lambda v: log10(log10(v + 0.7))
    x1, x2, y1, y2 = log10(313.15), log10(373.15), W(vg), W(exp(0.692 * log(vg) - 0.785))
    at = lambda T: 10 ** 10 ** (y1 + (y2 - y1) * (log10(T + 273.15) - x1) / (x2 - x1)) - 0.7
    return [vg, at(a), at(b), 100 * at(b) / at(a)]


def cylinder(D, d, p, Q):
    full, ring = pi * D ** 2 / 4, pi * (D ** 2 - d ** 2) / 4      # mm²
    return [p * full / 1e4, p * ring / 1e4, Q * 1e6 / 60 / full, Q * 1e6 / 60 / ring, p * full / (full - ring)]


def accumulator(V, p0, p1, p2, n):
    v1, v2 = (V * ((p0 + 1) / (p + 1)) ** (1 / n) for p in (p1, p2))
    return [v1 - v2, v1, v2]


# Lesson, then its calculators in the order of the page
PAGE = dict(ball=[ball_life, ball_faults], srb=[roller_life, grease], taper=[end_play, taper_push], plain=[film], helical=[helical], bevel=[bevel],
            planet=[planetary], packing=[packing], mechseal=[face_seal], shaft=[shaft, key], coupling=[shims], vbelt=[v_belt], lube=[oil_flow, viscosity],
            cylinder=[cylinder, accumulator])
