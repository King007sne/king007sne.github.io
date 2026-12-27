"""plot() for the lessons. In the web page the chart is drawn beside the code.
On your own computer it opens a window if matplotlib is installed."""
import atexit
import sys

CHART = {"x": "", "y": "", "lines": []}


def plot(x, y, name="", x_title="", y_title="", dots=False):
    """Add one line, or one set of dots, to the chart."""
    CHART["x"], CHART["y"] = x_title or CHART["x"], y_title or CHART["y"]
    CHART["lines"].append({"name": name, "x": [float(v) for v in x], "y": [float(v) for v in y], "dots": bool(dots)})


def _window():
    if not CHART["lines"] or "matplotlib" not in sys.modules:
        return
    import matplotlib.pyplot as plt
    for s in CHART["lines"]:
        plt.plot(s["x"], s["y"], "o" if s["dots"] else "-", label=s["name"])
    plt.xlabel(CHART["x"]); plt.ylabel(CHART["y"])
    if any(s["name"] for s in CHART["lines"]):
        plt.legend()
    plt.show()


if sys.platform != "emscripten":
    try:
        import matplotlib.pyplot  # noqa: F401
        atexit.register(_window)
    except ImportError:
        pass
