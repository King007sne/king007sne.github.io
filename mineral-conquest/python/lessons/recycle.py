# A rougher and a cleaner. The cleaner tailings go back to the rougher.
feed_solids, feed_copper = 1000.0, 8.0      # t/h

rougher = {"copper": 0.88, "rock": 0.14}    # share of each that floats
cleaner = {"copper": 0.90, "rock": 0.15}

back = {"copper": 0.0, "rock": 0.0}         # first guess: nothing comes back
history = []
for step in range(1, 101):
    into = {"copper": feed_copper + back["copper"], "rock": feed_solids - feed_copper + back["rock"]}
    rough = {m: into[m] * rougher[m] for m in into}
    final = {m: rough[m] * cleaner[m] for m in into}
    new_back = {m: rough[m] - final[m] for m in into}
    change = max(abs(new_back[m] - back[m]) for m in back)
    back = new_back
    history.append(sum(back.values()))
    if change < 1e-9:
        break

tails = {m: into[m] - rough[m] for m in into}
solids = sum(final.values())
print(f"Settled after {step} rounds")
print(f"Concentrate   {solids:.1f} t/h at {100 * final['copper'] / solids:.1f} % Cu")
print(f"Recovery      {100 * final['copper'] / feed_copper:.1f} %")
print(f"Sent back     {history[-1]:.1f} t/h")
gap = feed_solids - solids - sum(tails.values())
print(f"Balance gap   {abs(gap):.6f} t/h")

from show import plot

plot(range(1, len(history) + 1), history, x_title="Round of the calculation", y_title="Sent back, t/h")
