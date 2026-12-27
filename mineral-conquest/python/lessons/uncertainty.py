import random

random.seed(1)                      # the same random numbers every time
f, c, t = 0.80, 25.0, 0.07          # assays, % copper
error = {"feed": 3, "concentrate": 1, "tailings": 8}      # one standard deviation, % of the value


def recovery(f, c, t):
    return 100 * c * (f - t) / (f * (c - t))


def shake(value, percent):
    return random.gauss(value, value * percent / 100)


runs = sorted(recovery(shake(f, error["feed"]), shake(c, error["concentrate"]), shake(t, error["tailings"]))
              for _ in range(20000))
print(f"Calculated recovery   {recovery(f, c, t):.1f} %")
print(f"95 of 100 results lie between {runs[500]:.1f} and {runs[19500]:.1f} %\n")

# Which assay matters most? Shake one at a time
for name in error:
    e = {k: (error[k] if k == name else 0) for k in error}
    r = [recovery(shake(f, e["feed"]), shake(c, e["concentrate"]), shake(t, e["tailings"])) for _ in range(5000)]
    m = sum(r) / len(r)
    print(f"{name:12s} spread {(sum((x - m) ** 2 for x in r) / len(r)) ** 0.5:.2f} points")

from show import plot

low, width = runs[0], (runs[-1] - runs[0]) / 40
count = [0] * 40
for r in runs:
    count[min(39, int((r - low) / width))] += 1
plot([low + width * (i + 0.5) for i in range(40)], count, x_title="Recovery, %", y_title="Results out of 20,000")
