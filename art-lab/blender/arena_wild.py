"""The arenas' wild stones (the trees: trees/trees.py; the plants grow in the client's code: visuals/overworld/plants/)."""
import math
import random

from arena_kit import blob, join, moss_on_top, paint


def rock(seed, size=0.8, moss=0.0, ramp="wildStone"):
    rand = random.Random(seed)
    parts = []
    for i in range(1 + seed % 3):
        s = size * (1 if i == 0 else rand.uniform(0.35, 0.55))
        at = (0, 0, s * 0.3) if i == 0 else (rand.uniform(-1, 1) * size, rand.uniform(-1, 1) * size, s * 0.2)
        b = blob("rock", s, at, rand, lumps=0.3, squash=(1.2, 1, 0.7), subdiv=2, sink=0.45)
        over = ("moss", 1.1, moss_on_top(moss, rand, 0.3)) if moss else None
        parts.append(paint(b, ramp, 1.0, rand, jitter=0.15, up=0.5, foot=0.35, foot_h=0.25, over=over))
    return join("rock", parts, smooth_angle=60)


def menhir(seed, height=2.2):
    """A standing stone, softened by age, moss at its foot."""
    rand = random.Random(seed)
    b = blob("slab", 1.0, (0, 0, height * 0.48), rand, lumps=0.12, squash=(0.62, 0.34, height * 0.52), subdiv=3)
    for v in b.data.vertices:
        f = max(0.0, v.co.z) / height
        v.co.x *= 1 - 0.25 * f
        v.co.z = max(v.co.z, -0.12)
    paint(b, "wildStone", 0.95, rand, up=0.5, foot=0.3, over=("moss", 1.0, lambda co, n: max(0.0, 1 - co.z / 0.6)))
    return join("menhir", [b], smooth_angle=80)


MODELS = {
    "arena-rock-a": lambda: rock(19, 0.8, 0.0),
    "arena-rock-b": lambda: rock(20, 1.0, 0.5),
    "arena-rock-c": lambda: rock(21, 0.6, 0.3),
    "arena-menhir": lambda: menhir(22, 2.8),
    "arena-menhir-b": lambda: menhir(33, 2.1),
}
