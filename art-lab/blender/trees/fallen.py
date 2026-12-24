"""What's left of trees: stumps and fallen logs."""
import math

import numpy as np

from mesh import Part, limb

UP = np.array([0, 0, 1.0])


def stump(seed, radius=0.36, height=0.7, moss=0.55, tint=(1, 1, 1), bark="oak"):
    """Cut or snapped off low, its roots gripping the ground, moss creeping up it."""
    full, mid = Part(), Part()
    path = [np.array([0.05 * z * math.sin(seed), 0.05 * z * math.cos(seed), z]) for z in np.array([-0.3, 0, 0.12, 0.3, 0.55, 0.85, 1.0]) * height]
    radii = np.array([1.1, 1.05, 1.0, 0.96, 0.93, 0.92, 0.86]) * radius
    limb(full, path, radii, bark, 16, tint=tint, flare=0.42, roots=6, seed=seed, cap=True, moss=moss)
    limb(mid, path[::2], radii[::2], bark, 8, tint=tint, flare=0.42, roots=6, seed=seed, cap=True, moss=moss)
    return {"bark-full": full, "bark-mid": mid}


def log(seed, length=3.2, radius=0.3, moss=0.75, tint=(1, 1, 1), bark="oak"):
    """A trunk long down, half sunk, its top gone to moss, the stubs of its limbs still on it."""
    rng = np.random.default_rng(seed)
    full, mid = Part(), Part()
    xs = np.linspace(-0.5, 0.5, 9)
    path = [np.array([x * length, 0.16 * math.sin(x * 4 + seed), radius * (0.72 + 0.08 * math.sin(x * 7))]) for x in xs]
    radii = radius * (1.08 - 0.3 * (xs + 0.5)) * (1 + 0.05 * np.sin(xs * 17))
    for part, every, sides in ((full, 1, 14), (mid, 2, 8)):
        limb(part, path[::every], radii[::every], bark, sides, tint=tint, seed=seed, cap=True, moss=moss)
        limb(part, path[::every][::-1][-2:], radii[::every][::-1][-2:], bark, sides, tint=tint, seed=seed, cap=True, moss=moss)
    for _ in range(3):
        k, a = int(rng.integers(1, 7)), rng.uniform(0.2, 2.6)
        way = np.array([rng.uniform(-0.3, 0.5), math.cos(a), math.sin(a)])
        stub = [path[k], path[k] + way * radius * 1.3, path[k] + way * radius * 1.3 + (way + [0.3, 0, 0.1]) * rng.uniform(0.15, 0.4)]
        limb(full, stub, [radius * 0.3, radius * 0.24, radius * 0.17], bark, 7, tint=tint, seed=seed, cap=True, moss=moss * 0.6)
    return {"bark-full": full, "bark-mid": mid}
