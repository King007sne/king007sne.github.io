# Mineral Conquest

## [Open the website](https://sknxumalo.github.io/mineral-conquest/)

[![The Mineral Conquest simulator, showing a full copper plant](shot-board.webp)](https://sknxumalo.github.io/mineral-conquest/)

A free website for learning mineral processing. Draw a plant, change the feed, see the engineering behind the numbers, and turn your circuit into a P&ID.

This is a project by Sinethemba Nxumalo, BEng Chemical Engineering graduate. It is here to help upcoming chemical engineering students, and I am still improving it.

## What is in it

- **Simulator** (`sim.html`): draw a circuit from crushing to tailings for eleven ores, then turn it into a drawing set and save it as a PDF. The set has a flow diagram, P&IDs, equipment, line, instrument and interlock lists, typical details and symbols. The Costs page gives building cost, running cost, payback and net present value (`cost.js`). The Over time page runs the plant hour by hour with breakdowns, liner changes and changing ore (`time.js`). Computers only.
- **Machines in 3D** (`machines.html`): 44 machines to explode, section and run, with part-by-part mechanics and fault finding. `cad.js` is the 3D engine and `machines-*.js` hold the models.
- **Mechanics** (`elements.html`): 14 lessons on bearings, gears, seals, shafts, couplings, belts, oil systems and hydraulics, each with a 3D model, calculators and links to the machines that use the part. The models are in `elements-*.js`.
- **Gold leaching** (`leach.html`): cyanide leaching and carbon adsorption, CIP or CIL, compared with six measured plants.
- **Magnetic separation** (`magnet.html`): magnetite on drums, and hematite and chromite in strong fields.
- **Free and locked grains** (`liberation.html`), **Sampling and metal accounting** (`sampling.html`), **Conveyors, bins and stockpiles** (`handling.html`), **Water, dust and safety** (`water.html`): models in `support.js`, repeated in `python/support.py`.
- **Process control** (`control.html`): level loops in a row of flotation cells, and three loops on a grinding mill.
- **Sources and accuracy** (`sources.html`): every source on the site, and how close each model came.
- **Optimiser, problem lab and daily problem**: smaller tools for practice.

## Run it on your computer

Python must be installed. In this folder, run:

    python -m http.server 8000

Then open http://localhost:8000.

## The Python files

Python checks the simulator. It runs in the background of the web page, a few seconds after a circuit stops changing, and the Checks page shows the details.

- `python/flotation.py`, `balance.py`, `machines.py` and `pipes.py` work out the circuit again. `sensitivity.py` and `lab_fit.py` serve the tools on the Checks page.
- `python/fit_minerals.py` fits seven minerals to published plant results. It needs NumPy, SciPy and Node.js.
- `python/check_simulator.py` compares Python with the simulator on hundreds of plants. The last run: 720 plants, 6,167 machines of 43 types, 2,077 flotation banks and 774 pipes, with no failure.
- `python/mechanics.py` repeats the 20 calculators of the mechanics lessons, and `check_mechanics.py` compares them on 6,000 cases.
- `python/sections.py` repeats the leaching, magnet and control models, `support.py` repeats the sampling, handling, liberation and water models, and `check_sections.py` compares them. `fit_leach.py`, `fit_magnet.py` and `fit_liberation.py` match them to published data. `gather_sources.py` builds the list of sources.
- `python/cost.py` and `over_time.py` repeat the cost model and the hourly model, and `check_plant.py` compares them with the page. `fit_cost.py` fits the cost factors to published plants and tests them.
- `python/test_tools.py` tests the curve fitter.

## P&ID sources

The drawings follow the ideas of these standards and guides. The paid standards were not read in full, so this is not a claim of compliance.

- ISA-5.1 for tags, bubbles and loops: [overview](https://blog.ansi.org/ansi-isa-5-1-2024-instrumentation-symbols/)
- [ISO 10628-2](https://www.iso.org/standard/51841.html) for equipment symbols, and [PIP PIC001](https://standards.globalspec.com/std/14616018/pic001) for the layout of a sheet
- [Slurry piping practice](https://whatispiping.com/slurry-piping/) and the [settling speed equations of Wasp and Durand](https://eng.libretexts.org/Bookshelves/Civil_Engineering/Slurry_Transport_%28Miedema%29/06%3A_Slurry_Transport_a_Historical_Overview/6.27%3A_The_Limit_Deposit_Velocity_%28LDV%29) for pipe sizes
- [911 Metallurgist](https://www.911metallurgist.com/blog/ball-mill-trunnion-bearing-lube-system/) and [Metso](https://www.metso.com/insights/blog/aggregates/five-steps-to-optimum-performance-of-your-crushers-lubrication-system/) for lubrication trips
- [Cooks](https://papers.acg.uwa.edu.au/d/1263_13_Cooks/13_Cooks.pdf) for thickener control, [Emerson](https://www.emerson.com/en/measurement-instrumentation/industries/mining-and-metals/hydrocyclone) for cyclone instruments, and [AS/NZS 4024.3610](https://store.standards.org.au/product/as-nzs-4024-3610-2015) for conveyor safety

## Limits

This is a teaching and early screening model. Do not use it for plant design. The home page lists how far it misses.

## Credits

The code was written with Claude, an AI model by Anthropic. Python in the browser is [Pyodide](https://pyodide.org) 0.27.7, under the Mozilla Public License 2.0. The photos come from Wikimedia Commons under Creative Commons licences, and each one is credited on the home page.

## Copyright

© 2026 Sinethemba Nxumalo. All rights reserved. You are welcome to use the website and read the code to learn from it. Please ask before you reuse any of it. The full notice, and what it does not cover, is in [LICENSE](LICENSE).

## The Blender pictures

The machine pictures in `r3d/` and `img/plant.webp` were rendered in Blender from the same 3D models as the Machines page. `blender/studio.py` renders one machine, whole or cut open. `extras.py` builds the stockpiles, dams and tanks, `plant.py` builds the whole plant scene, `ores.py` builds the ore specimens of the start screen (`ores/`), and `pack.py` saves the pictures at web size. They show how the machines work and are not to scale with each other.
