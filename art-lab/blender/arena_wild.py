"""The arenas' wild things: shrubs, rocks, ferns and reeds (the trees: trees/trees.py)."""
import math
import random

from arena_kit import blob, curve_points, join, lathe, limb, moss_on_top, paint


def crown(obj, rand, ramp="leaves", t=1.0, low=0.0, high=1.0):
    """Leaves: lighter as they face up, shade underneath and toward the crown's foot."""
    span = max(0.01, high - low)
    return paint(obj, ramp, t, rand, jitter=0.12, up=0.55, foot=0.0,
                 grade=lambda co: 0.45 * (1 - min(1.0, max(0.0, (co.z - low) / span))) - 0.1)


def shrub(seed, size=0.9, ramp="leaves", t=1.1):
    rand = random.Random(seed)
    parts = []
    for i in range(4):
        a = 2 * math.pi * i / 4 + rand.uniform(-0.4, 0.4)
        d = 0 if i == 0 else size * 0.55
        at = (math.cos(a) * d, math.sin(a) * d, size * (0.55 if i == 0 else 0.35))
        parts.append(crown(blob("clump", size * rand.uniform(0.6, 0.85), at, rand, squash=(1, 1, 0.8), sink=0.3,
                                subdiv=2), rand, ramp, t, low=0, high=size * 1.3))
    return join("shrub", parts, smooth_angle=80)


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


def fern(seed, size=0.8):
    rand = random.Random(seed)
    parts = []
    for k in range(7):
        a = 2 * math.pi * k / 7 + rand.uniform(-0.2, 0.2)
        fp = curve_points((0, 0, 0.02), (math.cos(a) * 0.6, math.sin(a) * 0.6, 1), size, 4, 0.0, rand)
        for i, p in enumerate(fp):
            p.z = 0.02 + size * 0.55 * math.sin(math.pi * 0.85 * i / 4)
            p.x, p.y = math.cos(a) * size * i / 4, math.sin(a) * size * i / 4
        leaf = limb("frond", fp, [0.03, 0.1, 0.11, 0.07, 0.01], 4)
        leaf.scale = (1, 1, 0.35)
        parts.append(crown(leaf, rand, "leaves", 1.2, low=0, high=size * 0.6))
    return join("fern", parts, smooth_angle=80)


def mushrooms(seed):
    rand = random.Random(seed)
    parts = []
    for i in range(5):
        x, y, s = rand.uniform(-0.35, 0.35), rand.uniform(-0.35, 0.35), rand.uniform(0.6, 1.2)
        st = lathe("stem", [(0.035 * s, -0.02), (0.03 * s, 0.12 * s), (0.0, 0.13 * s)], 8, at=(x, y, 0))
        parts.append(paint(st, "paleStone", 0.4, rand, up=0, foot=0.4, foot_h=0.08))
        cap = lathe("cap", [(0.0, 0.1 * s), (0.11 * s, 0.1 * s), (0.1 * s, 0.14 * s), (0.06 * s, 0.18 * s),
                            (0.0, 0.19 * s)], 12, at=(x, y, 0))
        parts.append(paint(cap, "autumn", 1.0, rand, up=0.6, foot=0))
    return join("mushrooms", parts, smooth_angle=70)


def reeds(seed, count=14, height=1.5):
    rand = random.Random(seed)
    parts = []
    for i in range(count):
        a, d = rand.uniform(0, 2 * math.pi), rand.uniform(0, 0.4)
        h = height * rand.uniform(0.6, 1.1)
        base = (math.cos(a) * d, math.sin(a) * d, -0.05)
        tip = (base[0] + math.cos(a) * h * 0.18, base[1] + math.sin(a) * h * 0.18, h)
        mid = ((base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2, h * 0.5)
        blade = limb("reed", [base, mid, tip], [0.035, 0.025, 0.004], 4)
        parts.append(paint(blade, "moss", 0.9, rand, jitter=0.2, up=0.2, foot=0.6, foot_h=0.5,
                           grade=lambda co: -0.35 * co.z / height))
        if i % 4 == 0:
            head = limb("head", [tip, (tip[0], tip[1], tip[2] + 0.22)], [0.05, 0.045], 6)
            parts.append(paint(head, "wood", 1.6, rand, up=0, foot=0))
    return join("reeds", parts, smooth_angle=80)


MODELS = {
    "arena-shrub-a": lambda: shrub(17, 0.9),
    "arena-shrub-b": lambda: shrub(18, 0.65, "grass", 1.2),
    "arena-rock-a": lambda: rock(19, 0.8, 0.0),
    "arena-rock-b": lambda: rock(20, 1.0, 0.5),
    "arena-rock-c": lambda: rock(21, 0.6, 0.3),
    "arena-menhir": lambda: menhir(22, 2.8),
    "arena-menhir-b": lambda: menhir(33, 2.1),
    "arena-fern": lambda: fern(25),
    "arena-mushrooms": lambda: mushrooms(26),
    "arena-reeds": lambda: reeds(27),
}
