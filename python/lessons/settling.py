g = 9.81
water_density, viscosity = 1000, 0.001      # kg/m3 and Pa s at 20 C
mineral_density = 2700                       # quartz-like tailings, kg/m3


def velocity(d_um):
    """Settling speed of one grain in m/s, solved by repeating until it stops changing."""
    d = d_um / 1e6
    v = g * d ** 2 * (mineral_density - water_density) / (18 * viscosity)      # Stokes' law as a first guess
    for _ in range(200):
        re = water_density * v * d / viscosity
        drag = 24 / re * (1 + 0.15 * re ** 0.687)                              # Schiller and Naumann
        new = (4 * g * d * (mineral_density - water_density) / (3 * drag * water_density)) ** 0.5
        if abs(new - v) < 1e-12:
            break
        v = (v + new) / 2
    return v, re


print("Size, um   Speed, mm/s   Reynolds   Metres in an hour")
for d in (5, 10, 20, 45, 100, 200):
    v, re = velocity(d)
    print(f"{d:8d}   {v * 1000:11.3f}   {re:8.3f}   {v * 3600:17.2f}")

from show import plot

sizes = list(range(5, 201, 5))
stokes = [1000 * g * (d / 1e6) ** 2 * (mineral_density - water_density) / (18 * viscosity) for d in sizes]
plot(sizes, stokes, "Stokes' law", x_title="Grain size, micrometres", y_title="Settling speed, mm/s")
plot(sizes, [velocity(d)[0] * 1000 for d in sizes], "With drag correction")
