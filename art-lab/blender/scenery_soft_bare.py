"""The Old Quarry's rubble in the smooth painted look: scenery_soft.py's rocks with no moss, painted in the quarry's
stone (the wild stone's ramp drawn toward the castle stone's cooler grey, as regions/quarry/smooth.ts paints its floor),
the same shapes and sizes as rock-soft-a and rock-soft-c so a rubble tile keeps its footprint.

Run from the repo root (Blender isn't on PATH on macOS):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/scenery_soft_bare.py -- \
        [out_dir] [preview_dir]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# scenery_soft.py builds its own models when imported; asking it for none borrows its helpers only.
_asked = os.environ.get("ONLY")
os.environ["ONLY"] = "-none-"
import scenery_soft as soft  # noqa: E402

if _asked is None:
    del os.environ["ONLY"]
else:
    os.environ["ONLY"] = _asked

# The quarry's stone: 58% wild stone, 42% castle stone, light / mid / shade.
soft.RAMPS["stone"] = ("#bdb7ac", "#9b958c", "#716e73")


def bare_cluster(seed):
    parts = []
    for i, (x, y, s) in enumerate([(0, 0, 0.55), (0.6, 0.28, 0.34), (-0.42, 0.45, 0.27)]):
        b = soft.boulder(seed + i, s, (1.15, 1, 0.75), moss=False)
        b.location = (x, y, 0)
        parts.append(b)
    return soft.merge("rock_cluster", parts)


MODELS = {
    "rock-soft-bare-a": lambda: soft.boulder(31, 0.9, (1.3, 1.0, 0.75), moss=False),
    "rock-soft-bare-c": lambda: bare_cluster(33),
}


def main():
    os.makedirs(soft.OUT_DIR, exist_ok=True)
    for name, make in MODELS.items():
        soft.reset()
        obj = make()
        path = os.path.join(soft.OUT_DIR, f"{name}.glb")
        soft.export(obj, path)
        print(f"{name}: {len(obj.data.polygons)} faces, {os.path.getsize(path)} bytes")
        if soft.PREVIEW_DIR:
            os.makedirs(soft.PREVIEW_DIR, exist_ok=True)
            soft.preview(obj, os.path.abspath(os.path.join(soft.PREVIEW_DIR, f"{name}.png")))


main()
