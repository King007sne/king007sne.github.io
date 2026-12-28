"""Finds the grain size of the chalcopyrite that explains Kelley's concentrate, with one constant. Run: python fit_liberation.py"""
import json, os
import support as S
H = os.path.dirname(os.path.abspath(__file__)); ROWS = [(150, 212, 54), (106, 150, 67), (75, 106, 76), (53, 75, 87), (38, 53, 90), (24, 38, 95), (17, 24, 96), (12, 17, 97)]
CU = [(2.126, 1), (.768, .43), (5.144, .45), (12.807, .9), (16.592, 1.2), (10.49, 1.67), (9.151, 2.03), (5.937, 8.46), (2.963, 3.3), (5.398, 2.13), (28.623, 2.06)]
head = sum(a * b for a, b in CU) / sum(a for a, _ in CU); x = head / 34.6; phi = x / 4.2 / (x / 4.2 + (1 - x) / 2.7)
free = lambda g, rows, N: [100 * (lambda q: q[3, 0] / q[:, 0].sum())(S.cut((a * b) ** .5, g, phi, N=N)[0]) for a, b, _ in rows]
def fit(rows, N=2500): return min((sum((m - r[2]) ** 2 for m, r in zip(free(g, rows, N), rows)), g) for g in [200 * 1.06 ** i for i in range(36)])[1]
g = fit(ROWS); mine = free(g, ROWS, 2500); one = [ROWS[0]]; g1 = fit(one); blind = free(g1, ROWS[1:], 2500)
out = dict(head=head, phi=phi, g=g, rows=[[*r, m] for r, m in zip(ROWS, mine)], g1=g1, blind=[[*r, m] for r, m in zip(ROWS[1:], blind)])
json.dump(out, open(os.path.join(H, "results", "liberation.json"), "w"), indent=1); print(out)
