from math import exp

k = 0.25          # rate constant, 1/min
r_max = 92        # the most that can ever float, %
volume = 100      # one cell, m3
air = 0.15        # share of the cell filled with air
flow = 1500       # pulp, m3/h


def batch(t):
    """Laboratory cell: every grain has the same time."""
    return r_max * (1 - exp(-k * t))


def bank(n):
    """n mixed cells in a row: some pulp leaves early."""
    tau = volume * (1 - air) / (flow / 60)      # minutes in one cell
    return tau * n, r_max * (1 - (1 + k * tau) ** -n)


print("Cells  Minutes  Bank, %  Laboratory, %")
cells = range(1, 11)
for n in cells:
    t, r = bank(n)
    print(f"{n:5d}  {t:7.1f}  {r:7.1f}  {batch(t):13.1f}")

from show import plot

plot([bank(n)[0] for n in cells], [batch(bank(n)[0]) for n in cells], "Laboratory",
     x_title="Flotation time, min", y_title="Recovery, %")
plot([bank(n)[0] for n in cells], [bank(n)[1] for n in cells], "Bank of cells")
