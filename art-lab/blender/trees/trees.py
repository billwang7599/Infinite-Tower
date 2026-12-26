"""Models every tree the game draws, each in two finenesses, and paints how it looks from afar.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/trees/trees.py -- \
        <pictures_dir> <out_dir> [<far_dir>]

`<pictures_dir>` holds pictures.py's PNGs. Writes `<out_dir>/<name>.glb`, parts `bark-full`, `leaves-full`, `bark-mid`,
`leaves-mid`, and with a `<far_dir>` each tree's far picture there (far_atlas.py joins them). ONLY=name,name makes just
those. Names here match TREES in client/src/visuals/trees/treeCatalog.ts.
"""
import json
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import far  # noqa: E402
import glb  # noqa: E402
from broadleaf import bare, broadleaf  # noqa: E402
from cells import ATLAS, CELL_PX, ROWS  # noqa: E402
from conifer import pine  # noqa: E402
from fallen import log, stump  # noqa: E402
from mesh import hull_of  # noqa: E402

BIRCH = dict(cells=("birch",), bark="birch", hanging=True, size=1.25, squash=1.15, flare=0.16)
GREY = (0.86, 0.9, 0.92)
FIR = dict(tint=(0.8, 0.92, 0.9), bark_tint=(0.72, 0.76, 0.74), moss=0.6, lichen=0.34, sag=0.62)

TREES = {
    "tree-oak-a": lambda h: broadleaf(1, h),
    "tree-oak-b": lambda h: broadleaf(2, h, height=7.6, spread=5.0, base=2.2, lobes=5, trunk=0.23, squash=0.86, cells=("oak-b", "oak-b", "oak-a"),
                                      tint=(1.0, 1.02, 0.94)),
    "tree-oak-c": lambda h: broadleaf(3, h, height=5.6, spread=6.4, base=1.55, lobes=7, trunk=0.29, squash=0.62, lean=(0.07, 0.03), count=280,
                                      tint=(1.05, 1.0, 0.92)),
    "tree-birch-a": lambda h: broadleaf(4, h, height=7.6, spread=3.6, base=2.3, lobes=4, trunk=0.125, count=170, **BIRCH),
    "tree-birch-b": lambda h: broadleaf(5, h, height=6.4, spread=3.3, base=1.7, lobes=4, trunk=0.105, count=150, lean=(0.09, -0.04), **BIRCH),
    "tree-autumn-a": lambda h: broadleaf(6, h, height=6.2, spread=4.9, base=1.6, lobes=5, trunk=0.2, squash=0.82, cells=("autumn",), count=230),
    "tree-pine-a": lambda h: pine(21, h),
    "tree-pine-b": lambda h: pine(22, h, height=6.0, spread=3.7, base=0.07, whorls=13, trunk=0.15, tint=(1.06, 1.05, 0.92), taper=0.95),
    "tree-pine-c": lambda h: pine(23, h, height=9.6, spread=3.6, base=0.3, whorls=14, per=5, trunk=0.21, gaps=0.2, taper=0.6, sag=0.3,
                                  tint=(1.02, 1.0, 0.95)),
    "tree-fir-a": lambda h: pine(24, h, height=9.4, spread=4.1, base=0.16, whorls=17, **FIR),
    "tree-fir-b": lambda h: pine(25, h, height=7.2, spread=3.8, base=0.1, whorls=14, gaps=0.14, trunk=0.17, **FIR),
    "tree-dead-a": lambda h: bare(31, h),
    "tree-dead-b": lambda h: bare(32, h, height=4.8, spread=4.4, base=1.5, lobes=3, trunk=0.21, lean=(0.16, 0.05), points=110, twigs=50),
    "tree-dead-moss": lambda h: bare(33, h, height=6.8, spread=4.6, base=2.6, trunk=0.23, tint=GREY, moss=0.65, lichen=0.3),
    "tree-oak-great": lambda h: broadleaf(7, h, height=10.5, spread=12.5, base=3.6, lobes=9, trunk=0.72, squash=0.6, count=560, size=1.7, step=0.45,
                                          flare=1.1, moss=0.5, twig=0.075, trunk_top=2.4, least=(0.07, 0.15)),
    "tree-cypress-a": lambda h: pine(26, h, height=8.0, spread=2.0, base=0.05, whorls=20, per=6, cells=("cypress",), trunk=0.13, taper=0.55,
                                     gaps=0.02, sag=-1.4),
    "tree-drowned-giant": lambda h: bare(34, h, height=13, spread=12, base=4.4, lobes=6, trunk=1.0, points=200, lean=(-0.26, 0), tint=GREY,
                                         moss=0.75, lichen=0.34, twigs=80, flare=1.5, step=0.6, tip=0.05, twig_size=1.5, lichen_size=(1.1, 2.6), least=(0.03, 0.1)),
    "tree-stump": lambda h: stump(41),
    "tree-log": lambda h: log(42),
    "tree-bog-stump": lambda h: stump(43, 0.42, 0.95, 0.8, GREY, "dead"),
    "tree-bog-log": lambda h: log(44, 3.0, 0.32, 0.9, GREY, "dead"),
}


# These stand only by a fight's ring.
NEVER_FAR = {"tree-stump", "tree-log", "tree-bog-stump", "tree-bog-log", "tree-drowned-giant"}


def alphas(path):
    px = np.empty(ATLAS_PX, dtype=np.float32)
    far.picture(path).pixels.foreach_get(px)
    a = px.reshape(ROWS * CELL_PX, -1, 4)[..., 3]
    return {n: a[(ROWS - 1 - r) * CELL_PX:(ROWS - r) * CELL_PX, c * CELL_PX:(c + 1) * CELL_PX].copy() for n, (c, r) in ATLAS.items()}


ATLAS_PX = 4 * CELL_PX * CELL_PX * len(ATLAS)


def main():
    pictures, out, *more = sys.argv[sys.argv.index("--") + 1:]
    os.makedirs(out, exist_ok=True)
    cells = alphas(os.path.join(pictures, "tree-leaves.png"))
    cells["lichen"][:, CELL_PX // 2:] = 0
    hulls = {n: hull_of(a, 6, 0.52) for n, a in cells.items()}
    only = os.environ.get("ONLY")
    for name, make in TREES.items():
        if only and name not in only.split(","):
            continue
        parts = make(hulls)
        path = os.path.join(out, f"{name}.glb")
        glb.write(path, [(k, "tree-bark" if k.startswith("bark") else "tree-leaves", p.data()) for k, p in parts.items() if len(p)])
        print(f"{name}: " + ", ".join(f"{k} {len(p)}" for k, p in parts.items()) + f"; {os.path.getsize(path) // 1024} KB")
        if more and name not in NEVER_FAR:
            os.makedirs(more[0], exist_ok=True)
            span = far.paint(name, parts, pictures, os.path.join(more[0], f"{name}.png"))
            with open(os.path.join(more[0], f"{name}.json"), "w") as f:
                json.dump({"spanM": round(span, 2)}, f)


main()
