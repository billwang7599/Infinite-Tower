"""The arenas' living and wild things: trees, shrubs, rocks, ferns, reeds, stumps, and the landmark trees.

Every tree is a smooth trunk and limbs (tapering tubes) under a crown of soft clumps, lighter on top, shade beneath.
"""
import math
import random

from mathutils import Vector

from arena_kit import blob, curve_points, join, lathe, limb, moss_on_top, paint


def bark(obj, rand, ramp="wood", t=1.4, moss=0.0):
    over = ("moss", 1.2, moss_on_top(moss, rand)) if moss else None
    return paint(obj, ramp, t, rand, jitter=0.1, up=0.2, foot=0.3, over=over)


def crown(obj, rand, ramp="leaves", t=1.0, low=0.0, high=1.0):
    """Leaves: lighter as they face up, shade underneath and toward the crown's foot."""
    span = max(0.01, high - low)
    return paint(obj, ramp, t, rand, jitter=0.12, up=0.55, foot=0.0,
                 grade=lambda co: 0.45 * (1 - min(1.0, max(0.0, (co.z - low) / span))) - 0.1)


def trunk_with_limbs(rand, height, radius, limbs, spread, lean=0.0, ramp="wood", moss=0.0):
    pts = curve_points((0, 0, -0.2), (lean, 0, 1), height + 0.2, 6, 0.08, rand)
    rad = [radius * (1.25 - 0.55 * i / 6) for i in range(7)]
    rad[0] = radius * 1.6
    parts = [bark(limb("trunk", pts, rad, sides=10, rand=rand), rand, ramp, moss=moss)]
    ends = []
    for k in range(limbs):
        a = 2 * math.pi * (k + rand.uniform(-0.2, 0.2)) / limbs
        start = pts[rand.randint(3, 5)]
        d = (math.cos(a) * spread, math.sin(a) * spread, 1.0)
        bp = curve_points(start, d, height * rand.uniform(0.3, 0.45), 3, 0.15, rand)
        parts.append(bark(limb("limb", bp, [radius * 0.6, radius * 0.45, radius * 0.32, radius * 0.2], sides=7),
                          rand, ramp))
        ends.append(bp[-1])
    ends.append(pts[-1])
    return parts, ends


def broadleaf(seed, height=7.0, clump=1.6, ramp="leaves"):
    rand = random.Random(seed)
    parts, ends = trunk_with_limbs(rand, height * 0.62, 0.22, 4, 0.8)
    low, high = height * 0.45, height + clump
    for e in ends:
        for _ in range(2):
            at = e + Vector((rand.uniform(-0.6, 0.6), rand.uniform(-0.6, 0.6), rand.uniform(0.1, 0.7)))
            parts.append(crown(blob("clump", clump * rand.uniform(0.8, 1.1), at, rand, squash=(1, 1, 0.82), subdiv=2), rand,
                               ramp, low=low, high=high))
    return join("broadleaf", parts, smooth_angle=70)


def great_oak(seed):
    """The clearing's landmark: an old oak, its roots gripping the ground, a crown wider than it's tall."""
    rand = random.Random(seed)
    parts, ends = trunk_with_limbs(rand, 5.5, 0.75, 6, 1.4, moss=0.4)
    for k in range(7):
        a = 2 * math.pi * (k + rand.uniform(-0.3, 0.3)) / 7
        rp = curve_points((0, 0, 1.0), (math.cos(a), math.sin(a), -0.55), 2.6, 4, 0.1, rand)
        rp[-1].z = min(rp[-1].z, -0.15)
        parts.append(bark(limb("root", rp, [0.45, 0.36, 0.25, 0.15, 0.06], sides=8), rand, moss=0.5))
    for e in ends:
        for _ in range(3):
            at = e + Vector((rand.uniform(-1.2, 1.2), rand.uniform(-1.2, 1.2), rand.uniform(0.3, 1.6)))
            parts.append(crown(blob("clump", rand.uniform(2.0, 2.6), at, rand, squash=(1, 1, 0.75), subdiv=2), rand,
                               "leaves", 0.95, low=6, high=12))
    return join("great_oak", parts, smooth_angle=70)


def pine(seed, height=9.0, tiers=5):
    """A pine: tiers of soft drooping skirts, wide at the foot, on a straight trunk."""
    rand = random.Random(seed)
    parts = [bark(limb("trunk", [(0, 0, -0.2), (0, 0, height * 0.5), (0, 0, height * 0.9)], [0.26, 0.18, 0.06], 8),
                  rand)]
    for i in range(tiers):
        f = i / tiers
        z = height * (0.22 + 0.7 * f)
        r = (1 - f * 0.78) * height * 0.26
        h = height * 0.3
        prof = [(0.0, z - 0.05), (r * 0.85, z), (r, z + 0.18), (r * 0.82, z + 0.4), (r * 0.35, z + h * 0.7),
                (0.0, z + h)]
        wob = lambda a, zz, s=rand.uniform(0, 6): 0.08 * math.sin(a * 5 + s) + 0.05 * math.sin(a * 3 - s)
        parts.append(crown(lathe("tier", prof, sides=18, wobble=wob), rand, "pine", 1.0, low=0, high=height))
    return join("pine", parts, smooth_angle=60)


def cypress(seed, height=7.5):
    """A cypress: one tall soft flame of dark green."""
    rand = random.Random(seed)
    r = height * 0.13
    prof = [(0.0, 0.2), (r * 0.55, 0.3)]
    for i in range(1, 9):
        f = i / 9
        prof.append((r * (0.55 + 0.6 * math.sin(math.pi * min(1, f * 1.25)) ** 0.8) * (1 - f ** 3), 0.3 + f * height))
    prof.append((0.0, height + 0.4))
    s = rand.uniform(0, 6)
    wob = lambda a, z: 0.07 * math.sin(a * 4 + z * 1.7 + s) + 0.05 * math.sin(a * 7 - z * 2.3)
    body = crown(lathe("cypress", prof, sides=16, wobble=wob), rand, "pine", 1.15, low=0, high=height)
    stem = bark(limb("trunk", [(0, 0, -0.2), (0, 0, 0.6)], [0.16, 0.13], 7), rand)
    return join("cypress", [stem, body], smooth_angle=70)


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


def stump(seed, ramp="wood", moss=0.4):
    rand = random.Random(seed)
    body = lathe("stump", [(0.55, -0.15), (0.5, 0.1), (0.4, 0.3), (0.38, 0.6), (0.36, 0.75), (0.0, 0.78)], 14,
                 wobble=lambda a, z: 0.06 * math.sin(a * 5))
    parts = [bark(body, rand, ramp, moss=moss)]
    for k in range(4):
        a = 2 * math.pi * k / 4 + rand.uniform(-0.3, 0.3)
        rp = curve_points((0, 0, 0.25), (math.cos(a), math.sin(a), -0.5), 1.1, 3, 0.1, rand)
        parts.append(bark(limb("root", rp, [0.18, 0.13, 0.08, 0.03], 6), rand, ramp, moss=moss))
    return join("stump", parts, smooth_angle=60)


def log(seed, length=3.2, ramp="wood", moss=0.5):
    rand = random.Random(seed)
    pts = curve_points((-length / 2, 0, 0.26), (1, 0, 0), length, 4, 0.03, rand)
    for p in pts:
        p.z = 0.24
    return join("log", [bark(limb("log", pts, [0.3, 0.29, 0.28, 0.27, 0.25], 10, rand), rand, ramp, moss=moss)], 60)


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


def snag(seed, height=6.5, lean=0.15):
    """A dead tree: bare, twisting limbs of grey wood, broken short."""
    rand = random.Random(seed)
    parts, _ = trunk_with_limbs(rand, height, 0.42, 4, 1.1, lean=lean, ramp="deadwood", moss=0.5)
    for k in range(4):
        a = 2 * math.pi * k / 4 + rand.uniform(-0.4, 0.4)
        rp = curve_points((0, 0, 0.5), (math.cos(a), math.sin(a), -0.6), 1.4, 3, 0.1, rand)
        parts.append(bark(limb("root", rp, [0.2, 0.14, 0.08, 0.03], 6), rand, "deadwood", moss=0.6))
    return join("snag", parts, smooth_angle=70)


def drowned_giant(seed):
    """The mire's landmark: a huge dead tree leaning over the bog, hollow at its foot, moss hanging from its arms."""
    rand = random.Random(seed)
    trunk = curve_points((0, 0, -0.3), (-0.35, 0, 1), 9, 7, 0.06, rand)
    parts = [bark(limb("trunk", trunk, [1.5, 1.15, 0.95, 0.8, 0.66, 0.5, 0.38, 0.28], 14, rand), rand, "deadwood",
                  moss=0.7)]
    hang = []
    for k in range(5):
        a = 2 * math.pi * k / 5 + rand.uniform(-0.3, 0.3)
        start = trunk[rand.randint(3, 6)]
        bp = curve_points(start, (math.cos(a) * 1.3, math.sin(a) * 1.3, 0.5), rand.uniform(3, 4.5), 4, 0.18, rand,
                          droop=0.15)
        parts.append(bark(limb("limb", bp, [0.4, 0.3, 0.2, 0.12, 0.05], 8), rand, "deadwood", moss=0.5))
        hang += bp[1:4]
    for k in range(8):
        a = 2 * math.pi * k / 8 + rand.uniform(-0.2, 0.2)
        rp = curve_points((0, 0, 1.6), (math.cos(a), math.sin(a), -0.5), 3.4, 4, 0.12, rand)
        rp[-1].z = min(rp[-1].z, -0.2)
        parts.append(bark(limb("root", rp, [0.6, 0.45, 0.3, 0.18, 0.08], 8), rand, "deadwood", moss=0.6))
    for p in hang:
        length = rand.uniform(0.8, 1.8)
        strand = limb("moss", [p, p + Vector((0.05, 0.02, -length * 0.6)), p + Vector((0.08, 0, -length))],
                      [0.12, 0.07, 0.01], 5)
        parts.append(paint(strand, "moss", 1.0, rand, up=0, foot=0, grade=lambda co: 0.3))
    return join("drowned_giant", parts, smooth_angle=70)


MODELS = {
    "arena-tree-a": lambda: broadleaf(11, 7.5, 1.7),
    "arena-tree-b": lambda: broadleaf(12, 6.0, 1.5),
    "arena-oak-great": lambda: great_oak(13),
    "arena-pine-a": lambda: pine(14, 9.5, 5),
    "arena-pine-b": lambda: pine(15, 7.0, 4),
    "arena-cypress": lambda: cypress(16),
    "arena-shrub-a": lambda: shrub(17, 0.9),
    "arena-shrub-b": lambda: shrub(18, 0.65, "grass", 1.2),
    "arena-rock-a": lambda: rock(19, 0.8, 0.0),
    "arena-rock-b": lambda: rock(20, 1.0, 0.5),
    "arena-rock-c": lambda: rock(21, 0.6, 0.3),
    "arena-menhir": lambda: menhir(22, 2.8),
    "arena-menhir-b": lambda: menhir(33, 2.1),
    "arena-stump": lambda: stump(23),
    "arena-log": lambda: log(24),
    "arena-fern": lambda: fern(25),
    "arena-mushrooms": lambda: mushrooms(26),
    "arena-reeds": lambda: reeds(27),
    "arena-snag-a": lambda: snag(28, 6.5, 0.1),
    "arena-snag-b": lambda: snag(29, 5.0, 0.25),
    "arena-bog-stump": lambda: stump(30, "deadwood", 0.7),
    "arena-bog-log": lambda: log(31, 3.0, "deadwood", 0.8),
    "arena-drowned-giant": lambda: drowned_giant(32),
}
