"""Models every tree the game draws, each in two finenesses, and paints how it looks from afar.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/trees/trees.py -- \
        <pictures_dir> <out_dir>

`<pictures_dir>` holds tree-leaves.png (pictures.py). Writes `<out_dir>/<name>.glb`, parts `bark-full`, `leaves-full`,
`bark-mid`, `leaves-mid`. ONLY=name,name makes just those.
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glb  # noqa: E402
from broadleaf import broadleaf  # noqa: E402
from cells import ATLAS, CELL_PX, ROWS  # noqa: E402
from conifer import pine  # noqa: E402
from mesh import hull_of  # noqa: E402

TREES = {
    "tree-oak-a": lambda h: broadleaf(1, h),
    "tree-pine-a": lambda h: pine(21, h),
}


def alphas(path):
    img = bpy.data.images.load(path)
    px = np.empty(len(img.pixels), dtype=np.float32)
    img.pixels.foreach_get(px)
    a = px.reshape(img.size[1], img.size[0], 4)[..., 3]
    return {n: a[(ROWS - 1 - r) * CELL_PX:(ROWS - r) * CELL_PX, c * CELL_PX:(c + 1) * CELL_PX] for n, (c, r) in ATLAS.items()}


def main():
    pictures, out = sys.argv[sys.argv.index("--") + 1:][:2]
    os.makedirs(out, exist_ok=True)
    cells = alphas(os.path.join(os.path.abspath(pictures), "tree-leaves.png"))
    cells["lichen"] = np.hstack((cells["lichen"][:, :CELL_PX // 2], np.zeros((CELL_PX, CELL_PX // 2))))
    hulls = {n: hull_of(a, 6, 0.52) for n, a in cells.items()}
    only = os.environ.get("ONLY")
    for name, make in TREES.items():
        if only and name not in only.split(","):
            continue
        parts = make(hulls)
        path = os.path.join(out, f"{name}.glb")
        glb.write(path, [(k, "tree-bark" if k.startswith("bark") else "tree-leaves", p.data()) for k, p in parts.items() if len(p)])
        print(f"{name}: " + ", ".join(f"{k} {len(p)}" for k, p in parts.items()) + f"; {os.path.getsize(path) // 1024} KB")


main()
