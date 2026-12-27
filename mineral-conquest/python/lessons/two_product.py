# Three assays from one shift, % copper
feed = 0.80
concentrate = 25.0
tailings = 0.07


def recovery(f, c, t):
    """Share of the metal that reaches the concentrate, %."""
    return 100 * c * (f - t) / (f * (c - t))


def mass_pull(f, c, t):
    """Share of the solids that reaches the concentrate, %."""
    return 100 * (f - t) / (c - t)


print(f"Recovery   {recovery(feed, concentrate, tailings):.1f} %")
print(f"Mass pull  {mass_pull(feed, concentrate, tailings):.2f} %")

# What a poorer or cleaner tailing does to recovery
from show import plot

tails = [i / 100 for i in range(2, 31)]
plot(tails, [recovery(feed, concentrate, t) for t in tails],
     x_title="Tailings grade, % Cu", y_title="Recovery, %")
