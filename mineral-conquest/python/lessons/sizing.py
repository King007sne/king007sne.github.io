from math import exp, log

# A sieve test: size in micrometres, % passing
size = [600, 425, 300, 212, 150, 106, 75, 53, 38]
passing = [97.5, 91.0, 80.5, 67.0, 53.5, 41.0, 30.5, 22.5, 16.5]

# Rosin-Rammler: ln(-ln(1 - P)) is a straight line against ln(size)
X = [log(s) for s in size]
Y = [log(-log(1 - p / 100)) for p in passing]
n = len(X)
mx, my = sum(X) / n, sum(Y) / n
slope = sum((x - mx) * (y - my) for x, y in zip(X, Y)) / sum((x - mx) ** 2 for x in X)
d63 = exp(mx - my / slope)      # 63.2% is finer than this size


def percent_passing(d):
    return 100 * (1 - exp(-(d / d63) ** slope))


def size_at(p):
    """The size that p % is finer than."""
    return d63 * (-log(1 - p / 100)) ** (1 / slope)


print(f"Slope m  {slope:.2f}")
print(f"P80      {size_at(80):.0f} micrometres")
print(f"P50      {size_at(50):.0f} micrometres")

from show import plot

d = list(range(20, 621, 10))
plot(d, [percent_passing(v) for v in d], "Rosin-Rammler line",
     x_title="Size, micrometres", y_title="Passing, %")
plot(size, passing, "Sieve test", dots=True)
