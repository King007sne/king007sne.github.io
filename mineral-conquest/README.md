# Mineral Conquest

## [Open the website](https://king007sne.github.io/mineral-conquest/)

[![The Mineral Conquest simulator, showing a full copper plant](shot-board.webp)](https://king007sne.github.io/mineral-conquest/)

A free website for learning mineral processing. Draw a plant, change the feed, and learn the engineering behind the numbers with Python.

This is a project by Sinethemba Nxumalo, BEng Chemical Engineering graduate. It is here to help upcoming chemical engineering students, and I am still improving it.

## What is in it

- **Simulator** (`sim.html`): draw a circuit from crushing to tailings for eight minerals, then turn it into a flow diagram and a P&ID and save them as a PDF. Computers only.
- **Python lessons** (`learn.html`): ten short programs on grinding, cyclones, flotation, recycles and settling.
- **Machines in 3D** (`machines.html`): 44 machines to explode, section and run, with part-by-part mechanics and fault finding. `cad.js` is the 3D engine and `machines-*.js` hold the models.
- **Mechanics** (`elements.html`): 14 lessons on bearings, gears, seals, shafts, couplings, belts, oil systems and hydraulics, each with a 3D model, calculators and links to the machines that use the part. The models are in `elements-*.js`.
- **Optimiser, problem lab and daily problem**: smaller tools for practice.
- **Case study** (`case.html`): how the simulator was made and tested, where it is wrong, and what AI did.

## Run it on your computer

Python must be installed. In this folder, run:

    python -m http.server 8000

Then open http://localhost:8000.

## The Python files

- `python/flotation.py`, `balance.py`, `sensitivity.py` and `lab_fit.py` also run inside the web page.
- `python/fit_minerals.py` fits seven minerals to published plant results. It needs NumPy, SciPy and Node.js.
- `python/check_simulator.py` compares Python with the simulator on hundreds of plants.
- `python/test_lessons.py` and `python/test_tools.py` are the tests.

## Limits

This is a teaching and early screening model. Do not use it for plant design. The case study lists how far it misses.

## Credits

The code was written with Claude, an AI model by Anthropic. Python in the browser is [Pyodide](https://pyodide.org) 0.27.7, under the Mozilla Public License 2.0. The photos come from Wikimedia Commons under Creative Commons licences, and each one is credited on the home page.

## Copyright

© 2026 Sinethemba Nxumalo. All rights reserved. You are welcome to use the website and read the code to learn from it. Please ask before you reuse any of it. The full notice, and what it does not cover, is in [LICENSE](LICENSE).
