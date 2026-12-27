work_index = 14     # Bond work index, kWh/t
tonnes = 500        # t/h
feed_80 = 2000      # 80% of the feed is finer than this, micrometres
price = 0.10        # dollars for each kWh


def bond(p80, f80=feed_80, wi=work_index):
    """Energy to grind one tonne, kWh/t."""
    return 10 * wi * (1 / p80 ** 0.5 - 1 / f80 ** 0.5)


print("P80, um   kWh/t   Motor, kW   $ an hour")
for p in (212, 150, 106, 75, 53):
    w = bond(p)
    print(f"{p:7d}  {w:6.2f}  {w * tonnes:10,.0f}  {w * tonnes * price:10,.0f}")

from show import plot

sizes = list(range(40, 301, 5))
plot(sizes, [bond(p) for p in sizes], x_title="Product P80, micrometres", y_title="Energy, kWh/t")
