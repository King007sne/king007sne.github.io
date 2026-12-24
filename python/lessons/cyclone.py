from math import exp

d50 = 90          # corrected cut size, micrometres
alpha = 2.5       # sharpness
water = 0.30      # share of the feed water that leaves with the coarse stream


def to_coarse(d):
    """Share of the grains of size d that goes to the coarse stream, %."""
    x = d / d50
    corrected = (exp(alpha * x) - 1) / (exp(alpha * x) + exp(alpha) - 2)
    return 100 * (water + (1 - water) * corrected)      # fine grains follow the water


print("Size, um   To coarse, %")
for d in (10, 25, 50, 90, 150, 250):
    print(f"{d:8d}   {to_coarse(d):11.1f}")

from show import plot

sizes = list(range(2, 301, 4))
plot(sizes, [to_coarse(d) for d in sizes], "With the water effect",
     x_title="Size, micrometres", y_title="To the coarse stream, %")
plot(sizes, [(to_coarse(d) - 100 * water) / (1 - water) for d in sizes], "Without the water effect")
