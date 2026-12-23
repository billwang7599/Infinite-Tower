"""The stone ruins' models: broken walls of dressed blocks, columns, a great arch (the landmark), a far tower.

Blender axes: x along a wall, -y toward the arena's middle (the client turns +y outward), z up, the ground at z = 0.
"""
import math
import random

import bmesh
from mathutils import Vector

from arena_kit import block, join, lathe, moss_on_top, new_object, paint

COURSE_M = 0.6
STONE = "wildStone"


def dirt_foot(co, n):
    return max(0.0, 1 - co.z / 0.25) * 0.55


def stone_part(obj, rand, t=1.0, moss=0.0, up=0.35):
    over = ("moss", 1.1, moss_on_top(moss, rand)) if moss else ("earth", 1.6, dirt_foot)
    return paint(obj, STONE, t, rand, jitter=0.14, up=up, foot=0.25, foot_h=0.3, over=over)


def course_row(parts, rand, length, z, h, depth, top_at, name, t=1.0):
    """One course of blocks along x, each block only as tall as the broken top `top_at(x)` allows."""
    x = -length / 2 + rand.uniform(-0.3, 0)
    while x < length / 2:
        w = rand.uniform(1.05, 1.7)
        cx = min(x + w, length / 2) - (min(x + w, length / 2) - x) / 2
        span = min(x + w, length / 2) - x
        top = top_at(cx)
        if span > 0.25 and top > z + 0.12:
            hh = min(h, top - z)
            b = block(name, (span - 0.03, depth + rand.uniform(-0.04, 0.04), hh - 0.02),
                      at=(cx, rand.uniform(-0.025, 0.025), z), rot=(0, 0, rand.uniform(-0.015, 0.015)),
                      bev=0.07, segments=2, sag=0.015, rand=rand)
            parts.append(stone_part(b, rand, t, moss=0.6 if hh < h else 0.25))
        x += w


def wall(seed, length, high, low, capped):
    """A broken wall: a base course, dressed courses, its top stepping down from `high` to `low`, a cap where whole."""
    rand = random.Random(seed)
    parts = []
    base = block("base", (length + 0.3, 1.15, 0.34), at=(0, 0, -0.08), bev=0.08, sag=0.02, rand=rand)
    parts.append(stone_part(base, rand, 1.25))

    cap_len = length * 0.35

    def top_at(x):
        if capped and x < -length / 2 + cap_len + 0.05:
            return high
        f = (x + length / 2) / length
        return min(high, low + (high - low) * (1 - f) ** 1.3 + 0.18 * math.sin(x * 2.7 + seed))
    z = 0.26
    while z < high:
        course_row(parts, rand, length, z, COURSE_M, 0.86, top_at, "course")
        z += COURSE_M
    if capped:
        # The cap: where the wall stands whole, a wider slab with a drip edge.
        whole = high
        cap = block("cap", (cap_len, 1.04, 0.2), at=(-length / 2 + cap_len / 2 + 0.05, 0, whole), bev=0.06, segments=3)
        parts.append(stone_part(cap, rand, 0.8, moss=0.5))
    for k in range(rand.randint(1, 2)):
        side = rand.choice((-1, 1))
        b = block("fallen", (rand.uniform(0.6, 0.9), 0.5, 0.4), at=(rand.uniform(-1, 1) * length * 0.35,
                  side * rand.uniform(0.75, 1.0), -0.06), rot=(rand.uniform(-0.2, 0.2), rand.uniform(-0.15, 0.15),
                  rand.uniform(0, 3)), bev=0.08, sag=0.03, rand=rand)
        parts.append(stone_part(b, rand, 1.1, moss=0.4))
    return join("wall", parts)


def column(seed, height, broken):
    rand = random.Random(seed)
    parts = [stone_part(block("plinth", (1.12, 1.12, 0.32), at=(0, 0, -0.06), bev=0.07, segments=2), rand, 1.15)]
    shaft_top = height - 0.42 if not broken else height
    prof = [(0.52, 0.24), (0.55, 0.3), (0.55, 0.36), (0.46, 0.44), (0.42, 0.5)]
    steps = 8
    for i in range(1, steps + 1):
        f = i / steps
        prof.append((0.42 - 0.06 * f, 0.5 + (shaft_top - 0.5) * f))
    flutes = lambda a, z: 0.035 * max(0.0, math.cos(a * 12)) ** 0.5 - 0.02 if z > 0.48 else 0
    shaft = lathe("shaft", prof, sides=48, wobble=flutes)
    if broken:
        for v in shaft.data.vertices:
            if v.co.z > shaft_top - 0.01:
                v.co.z -= rand.uniform(0, 0.35) + 0.25 * (0.5 + 0.5 * math.sin(math.atan2(v.co.y, v.co.x) * 2 + seed))
    parts.append(stone_part(shaft, rand, 0.95, moss=0.5 if broken else 0.15))
    if not broken:
        cap = lathe("echinus", [(0.37, shaft_top - 0.01), (0.46, shaft_top + 0.1), (0.56, shaft_top + 0.2)], sides=32)
        parts.append(stone_part(cap, rand, 0.9))
        parts.append(stone_part(block("abacus", (1.16, 1.16, 0.22), at=(0, 0, shaft_top + 0.2), bev=0.05), rand, 0.85,
                                moss=0.5))
    return join("column", parts, smooth_angle=55)


def drums(seed):
    """Fallen column drums, lying where they rolled."""
    rand = random.Random(seed)
    parts = []
    for i, (x, y, yaw) in enumerate([(0, 0, 0.2), (1.25, 0.35, -0.4)][: 1 + (seed % 2)]):
        flutes = lambda a, z: 0.035 * max(0.0, math.cos(a * 12)) ** 0.5 - 0.02
        d = lathe("drum", [(0.4, -0.55), (0.42, -0.5), (0.42, 0.5), (0.4, 0.55)], sides=40, wobble=flutes)
        d.rotation_euler = (0, math.pi / 2, yaw)
        d.location = (x, y, 0.36)
        parts.append(stone_part(d, rand, 1.0, moss=0.55))
    return join("drums", parts, smooth_angle=55)


def wedge(name, a0, a1, r_in, r_out, depth, cx=0.0, cz=0.0):
    """A voussoir: the arch's ring between angles a0 and a1, `depth` thick along y."""
    bm = bmesh.new()
    pts = [(r_in, a0), (r_out, a0), (r_out, a1), (r_in, a1)]
    front = [bm.verts.new((cx + r * math.cos(a), -depth / 2, cz + r * math.sin(a))) for r, a in pts]
    back = [bm.verts.new((cx + r * math.cos(a), depth / 2, cz + r * math.sin(a))) for r, a in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_object(name, bm)


def great_arch(seed):
    """The ruins' landmark: a tall round arch of dressed voussoirs on two piers, a broken wall carrying on beside it."""
    from arena_kit import bevel
    rand = random.Random(seed)
    parts = []
    half, pier_w, pier_h, depth = 1.8, 1.25, 3.7, 1.25
    r_in, r_out = half, half + 0.95
    for side in (-1, 1):
        x = side * (half + pier_w / 2)
        parts.append(stone_part(block("pier-base", (pier_w + 0.3, depth + 0.3, 0.42), at=(x, 0, -0.06), bev=0.08),
                                rand, 1.2))
        z = 0.36
        while z < pier_h - 0.05:
            h = min(COURSE_M * 1.2, pier_h - z)
            parts.append(stone_part(block("pier", (pier_w - 0.02, depth, h - 0.02), at=(x, 0, z), bev=0.06,
                                          sag=0.01, rand=rand), rand, 1.0))
            z += h
        parts.append(stone_part(block("impost", (pier_w + 0.22, depth + 0.16, 0.26), at=(x, 0, pier_h), bev=0.06),
                                rand, 0.85))
    n = 11
    for i in range(n):
        a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
        grow = 0.18 if i == n // 2 else 0
        w = wedge("voussoir", a0 + 0.006, a1 - 0.006, r_in - grow * 0.3, r_out + grow, depth - 0.02,
                  cz=pier_h + 0.26)
        bevel(w, 0.05, 2)
        parts.append(stone_part(w, rand, 0.9 if i != n // 2 else 0.7, moss=0.35))
    # Spandrels: the wall over the arch's shoulders, its top broken lower on the right.
    for side in (-1, 1):
        for row in range(4):
            z = pier_h + 0.3 + row * COURSE_M
            top_x = half + pier_w - (0.35 if side < 0 else 0.9) * row
            inner = math.sqrt(max(0.0, r_out ** 2 - (z + COURSE_M / 2 - pier_h - 0.26) ** 2)) if z < pier_h + 0.26 + r_out else 0
            if top_x - inner < 0.3:
                continue
            cx = side * (inner + (top_x - inner) / 2)
            parts.append(stone_part(block("spandrel", (top_x - inner - 0.03, depth - 0.1, COURSE_M - 0.02),
                                          at=(cx, rand.uniform(-0.02, 0.02), z), bev=0.06, sag=0.01, rand=rand), rand,
                                    1.0, moss=0.3))
    parts.append(stone_part(block("fallen", (1.0, 0.7, 0.5), at=(2.6, -1.4, -0.08), rot=(0.1, 0.12, 0.5), bev=0.09,
                                  sag=0.04, rand=rand), rand, 1.1, moss=0.5))
    parts.append(stone_part(block("fallen", (0.7, 0.6, 0.45), at=(-3.1, 1.2, -0.08), rot=(-0.1, 0.2, 1.1), bev=0.09,
                                  sag=0.04, rand=rand), rand, 1.1, moss=0.5))
    return join("great_arch", parts)


def tower(seed):
    """A far round tower, half fallen: courses as gentle steps, its top torn, one buttress."""
    rand = random.Random(seed)
    prof = [(3.0, -0.2), (3.0, 0.8), (2.7, 1.0)]
    z = 1.0
    while z < 11:
        prof += [(2.7, z + 0.9), (2.62, z + 0.95), (2.7, z + 1.0)]
        z += 1.0
    # Hollow: up the outside, over the wall's top, down the inside to a floor.
    prof += [(2.0, z), (2.0, 0.3)]
    t = lathe("tower", prof, sides=28)
    # Broken course by course: each of 14 sectors keeps a whole number of its courses, high on one side, low opposite.
    sectors = 14
    keep = [round(5 + 6 * (0.5 + 0.5 * math.cos(2 * math.pi * k / sectors - 0.6)) ** 1.5 + rand.uniform(-1.2, 1.2))
            for k in range(sectors)]
    for v in t.data.vertices:
        a = (math.atan2(v.co.y, v.co.x) + 2 * math.pi) % (2 * math.pi)
        v.co.z = min(v.co.z, keep[int(a / (2 * math.pi) * sectors + 1e-6) % sectors])
    parts = [stone_part(t, rand, 1.05, up=0.5)]
    parts.append(stone_part(block("buttress", (1.2, 1.6, 4.5), at=(0, -2.9, -0.1), rot=(-0.12, 0, 0), bev=0.1), rand,
                            1.15))
    return join("tower", parts, smooth_angle=50)


def blocks(seed):
    """A tumble of fallen blocks."""
    rand = random.Random(seed)
    parts = []
    for i in range(3 + seed % 2):
        s = (rand.uniform(0.7, 1.2), rand.uniform(0.5, 0.7), rand.uniform(0.4, 0.55))
        at = (rand.uniform(-0.9, 0.9), rand.uniform(-0.6, 0.6), -0.05 + (0.4 if i == 3 else 0))
        parts.append(stone_part(block("block", s, at=at, rot=(rand.uniform(-0.15, 0.15), rand.uniform(-0.1, 0.1),
                                                                rand.uniform(0, 3)), bev=0.08, sag=0.04, rand=rand),
                                rand, 1.05, moss=0.5))
    return join("blocks", parts)


MODELS = {
    "arena-ruin-wall-a": lambda: wall(1, 3.4, 2.7, 1.0, True),
    "arena-ruin-wall-b": lambda: wall(2, 3.0, 1.5, 0.7, True),
    "arena-ruin-wall-c": lambda: wall(3, 3.6, 1.9, 0.45, False),
    "arena-ruin-column": lambda: column(4, 4.3, False),
    "arena-ruin-column-broken": lambda: column(5, 2.2, True),
    "arena-ruin-drums": lambda: drums(7),
    "arena-ruin-arch": lambda: great_arch(8),
    "arena-ruin-tower": lambda: tower(9),
    "arena-ruin-blocks": lambda: blocks(10),
}
