"""The bare dead tree (the quarry's edge, Mistwood's grey trees) in the smooth painted look: scenery.py's dead-a shape
(the same height, lean, trunk and foot widths and limbs, so it stands on the same footprint), drawn as one rounded,
smooth-shaded body painted in a weathered bark ramp, with no outline.

Run from the repo root (Blender isn't on PATH on macOS):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/scenery_soft_dead.py -- \
        [out_dir] [preview_dir]
"""
import os
import random
import sys

from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# scenery_soft.py builds its own models when imported; asking it for none borrows its helpers only.
_asked = os.environ.get("ONLY")
os.environ["ONLY"] = "-none-"
import scenery_soft as soft  # noqa: E402

if _asked is None:
    del os.environ["ONLY"]
else:
    os.environ["ONLY"] = _asked

# Weathered grey-brown bark (light / mid / shade), around scenery.py's dead-bark #6e6256.
soft.RAMPS["dead"] = ("#a39484", "#7c6f62", "#54493f")


def dead_bark(p, n):
    """Dark at the foot, paler up the trunk and on the limbs' tops, with slow streaks of grain, never speckle."""
    grain = noise.noise(p * Vector((2.2, 2.2, 0.5)) + Vector((5, 0, 0)))
    return soft.tone("dead", -0.9 + 1.5 * min(p.z / 5.5, 1) + 0.35 * max(n.z, 0) + 0.3 * grain)


def soft_dead_tree(seed, height):
    """dead-a's limbs, drawn from the same seed: a leaning trunk, a flared foot and five broken limbs, smooth shaded
    (no remesh, like the round trees, so it stays light), the limbs a little chunkier than dead-a's."""
    rand = random.Random(seed)
    trunk = soft.rooted_cone("trunk", 0.24, 0.08, height, 12)
    trunk.rotation_euler = (0.06, -0.04, 0)
    foot = soft.cone("foot", 0.38, 0.2, 0.3, 12)
    for p in foot.data.polygons:
        p.use_smooth = True
    parts = [trunk, foot]
    lean = Matrix.Rotation(0.06, 4, "X") @ Matrix.Rotation(-0.04, 4, "Y")
    for i in range(5):
        up = height * (0.38 + 0.12 * i) * rand.uniform(0.95, 1.05)
        length = height * rand.uniform(0.22, 0.34) * (1 - 0.12 * i)
        limb = soft.rooted_cone(f"limb{i}", 0.12 * (1 - 0.1 * i), 0.04, length, 8)
        limb.location = lean @ Vector((0, 0, up))
        limb.rotation_euler = (0, rand.uniform(0.7, 1.1), i * 2.4 + rand.uniform(-0.3, 0.3))
        parts.append(limb)
    tree = soft.merge("soft_dead_tree", parts)
    return soft.paint(tree, "softdead-bark", dead_bark)


MODELS = {
    "dead-soft-a": lambda: soft_dead_tree(24, 5.5),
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
