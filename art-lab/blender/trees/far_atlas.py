"""Joins the trees' far pictures (trees.py) into one, and tells the game where each is.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/trees/far_atlas.py -- \
        <far_dir> <out_dir> client/src/visuals/trees/farCells.ts
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from far import FAR_COLUMNS, FAR_PX  # noqa: E402

sys.argv.append("--import")
from pictures import bled, load, save  # noqa: E402


def main():
    far_dir, out, ts = sys.argv[sys.argv.index("--") + 1:][:3]
    names = sorted(f[:-4] for f in os.listdir(far_dir) if f.endswith(".png"))
    rows = 2 ** int(np.ceil(np.log2(np.ceil(len(names) / FAR_COLUMNS))))
    rgb, alpha = np.zeros((rows * FAR_PX, FAR_COLUMNS * FAR_PX, 3)), np.zeros((rows * FAR_PX, FAR_COLUMNS * FAR_PX))
    lines = []
    for k, name in enumerate(names):
        c, r = k % FAR_COLUMNS, k // FAR_COLUMNS
        px = load(os.path.abspath(os.path.join(far_dir, f"{name}.png")))
        y, x = (rows - 1 - r) * FAR_PX, c * FAR_PX
        rgb[y:y + FAR_PX, x:x + FAR_PX], alpha[y:y + FAR_PX, x:x + FAR_PX] = bled(px[..., :3], px[..., 3]), px[..., 3]
        span = json.load(open(os.path.join(far_dir, f"{name}.json")))["spanM"]
        lines.append(f'  "{name}": {{ column: {c}, row: {r}, spanM: {span} }},')
    save(os.path.abspath(os.path.join(out, "tree-far.png")), rgb, alpha)
    with open(ts, "w") as f:
        f.write("/** Written by art-lab/blender/trees/far_atlas.py: each tree's square in tree-far.webp, and how many metres it spans. */\n"
                f"export const FAR_GRID = {{ columns: {FAR_COLUMNS}, rows: {rows} }} as const;\n\n"
                "export const FAR_CELLS = {\n" + "\n".join(lines) + "\n} as const;\n")


main()
