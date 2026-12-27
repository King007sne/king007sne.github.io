from math import exp

# A laboratory flotation test: time in minutes, recovery so far in %
time = [0.5, 1, 2, 4, 8, 15]
measured = [28.0, 46.5, 68.0, 82.5, 88.5, 90.0]


def best_r_max(k):
    """For a given k, the best final recovery comes straight from least squares."""
    a = [1 - exp(-k * t) for t in time]
    return sum(p * m for p, m in zip(a, measured)) / sum(p * p for p in a)


def error(k):
    """Sum of the squared misses."""
    r = best_r_max(k)
    return sum((r * (1 - exp(-k * t)) - m) ** 2 for t, m in zip(time, measured))


# Search for the k with the smallest error: keep the better part of the range each time
low, high = 0.01, 5
for _ in range(60):
    a, b = low + (high - low) / 3, high - (high - low) / 3
    if error(a) < error(b):
        high = b
    else:
        low = a
k = (low + high) / 2
r = best_r_max(k)

print(f"Rate constant   {k:.3f} per minute")
print(f"Final recovery  {r:.1f} %")
print(f"Typical miss    {(error(k) / len(time)) ** 0.5:.1f} points")

from show import plot

curve = [i / 5 for i in range(76)]
plot(curve, [r * (1 - exp(-k * t)) for t in curve], "Fitted curve",
     x_title="Time, min", y_title="Recovery, %")
plot(time, measured, "Measured", dots=True)
