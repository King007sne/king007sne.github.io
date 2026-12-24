from math import exp

# Two species float at different speeds: (share of the feed, rate per minute, final recovery)
mineral = (0.023, 0.55, 0.94)       # chalcopyrite, 34.6% copper
rock = (0.977, 0.020, 0.60)

copper_price = 9000                 # dollars a tonne of metal
concentrate_cost = 180              # smelting and freight, dollars a tonne of concentrate


def floated(species, t):
    share, k, r_max = species
    return share * r_max * (1 - exp(-k * t))


def result(t):
    m, g = floated(mineral, t), floated(rock, t)
    copper = 0.346 * m
    recovery = 100 * m / mineral[0]
    grade = 100 * copper / (m + g)
    value = copper * copper_price * 0.96 - (m + g) * concentrate_cost      # dollars a tonne of ore
    return recovery, grade, value


times = [i / 4 for i in range(1, 121)]
best = max(times, key=lambda t: result(t)[2])
print("Minutes  Recovery, %  Grade, % Cu  Value, $/t")
for t in (1, 2, 4, 8, 16, 30):
    r, g, v = result(t)
    print(f"{t:7}  {r:11.1f}  {g:11.1f}  {v:10.2f}")
print(f"\nBest time to stop: {best} minutes")

from show import plot

plot([result(t)[0] for t in times], [result(t)[1] for t in times],
     x_title="Recovery, %", y_title="Concentrate grade, % Cu")
