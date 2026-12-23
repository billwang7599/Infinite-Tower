"""The quarry's models: its cut terraces (built for an arena of radius 16; the client scales them), stacks of cut
blocks, the treadwheel crane (the landmark), a cart, a track, barrels and lanterns.
"""
import math
import random

from mathutils import Vector

from arena_kit import block, join, lathe, limb, moss_on_top, paint, set_material

R = 16.0
TERRACE = {"from": 4.0, "step": 2.6, "rise": 1.9, "steps": 6}
SEGMENT_RAD = math.pi / 6


def cut_stone(obj, rand, t=0.9, ramp="quarryStone", dust=0.0):
    over = ("quarryStone", 0.4, lambda co, n: dust * max(0.0, n.z)) if dust else None
    return paint(obj, ramp, t, rand, jitter=0.13, up=0.4, foot=0.3, foot_h=0.35, over=over)


def terrace(seed):
    """A twelfth of the quarry's stepped wall: each step two courses of big cut blocks, its ledge dusted pale.

    Centred on +y (outward), spanning SEGMENT_RAD; the arena's middle is the origin.
    """
    rand = random.Random(seed)
    parts = []
    for i in range(TERRACE["steps"]):
        r = R + TERRACE["from"] + i * TERRACE["step"]
        for course in range(2):
            z = i * TERRACE["rise"] + course * TERRACE["rise"] / 2
            h = TERRACE["rise"] / 2
            arc = r * SEGMENT_RAD
            a = -SEGMENT_RAD / 2 - rand.uniform(0, 0.6) / r
            while a < SEGMENT_RAD / 2:
                w = rand.uniform(1.8, 3.0)
                da = min(w / r, SEGMENT_RAD / 2 + 0.01 - a)
                if da * r < 0.5:
                    break
                mid = a + da / 2
                depth = TERRACE["step"] + 0.4 if course == 1 else 1.2
                # A block's front face sits on the step's radius; it runs back into the rock.
                c = Vector((math.sin(mid), math.cos(mid), 0)) * (r + depth / 2)
                b = block("cut", (da * r * 1.0 - 0.04, depth, h - 0.03), at=(c.x, c.y, z + rand.uniform(-0.02, 0.02)),
                          rot=(0, 0, -mid), bev=0.07, segments=2, sag=0.012, rand=rand)
                parts.append(cut_stone(b, rand, 0.95 + 0.1 * (i % 2), dust=0.7 if course == 1 else 0))
                a += da
            _ = arc
    return join("terrace", parts, smooth_angle=45)


def stack(seed):
    """Cut blocks stacked to be carted off, a chock of wood under one."""
    rand = random.Random(seed)
    parts, z = [], -0.04
    for k in range(2 + seed % 2):
        for j in range(2 if k == 0 else 1):
            s = (rand.uniform(1.2, 1.6), rand.uniform(0.8, 1.0), rand.uniform(0.6, 0.75))
            x = (j - 0.5) * 1.5 if k == 0 else rand.uniform(-0.3, 0.3)
            parts.append(cut_stone(block("stack", s, at=(x, rand.uniform(-0.1, 0.1), z), rot=(0, 0, rand.uniform(-0.1, 0.1)),
                                         bev=0.06, sag=0.01, rand=rand), rand, 0.85, dust=0.6))
        z += 0.68
    parts.append(paint(block("chock", (0.18, 0.9, 0.12), at=(0.9, 0, -0.02), bev=0.03), "wood", 1.2, rand))
    return join("stack", parts, smooth_angle=45)


def beam(name, a, b, w, rand, t=1.1):
    """A squared timber from a to b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    obj = block(name, (w, w, d.length), bev=w * 0.18, segments=2)
    obj.location = a
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return paint(obj, "wood", t, rand, jitter=0.12, up=0.3, foot=0.3)


def crane(seed):
    """The quarry's landmark: a timber crane with a great treadwheel, its jib out over the arena, a block hanging."""
    rand = random.Random(seed)
    parts = []
    mast = 8.5
    for side in (-0.55, 0.55):
        parts.append(beam("leg", (side * 2.2, 0.8, 0), (side * 0.25, 0, mast), 0.32, rand))
        parts.append(beam("back", (side * 1.6, 2.1, 0), (side * 0.25, 0, mast * 0.92), 0.26, rand))
    parts.append(beam("tie", (-1.6, 0.6, 2.4), (1.6, 0.6, 2.4), 0.24, rand))
    parts.append(beam("sill", (-2.4, 0.9, 0.05), (2.4, 0.9, 0.05), 0.34, rand, 1.3))
    # The jib reaches along the arena's edge (+x), tilted up, never over the fight.
    tip = (5.8, 0.2, mast + 1.2)
    parts.append(beam("jib", (-1.2, 0.2, mast - 0.9), tip, 0.34, rand))
    parts.append(beam("stay", (-1.2, 0.2, mast + 0.4), (2.6, 0.2, mast + 0.6), 0.18, rand))
    rope = limb("rope", [(5.6, 0.2, mast + 1.0), (5.6, 0.2, 4.6)], [0.045, 0.045], 6)
    parts.append(paint(rope, "earth", 1.3, rand, up=0, foot=0))
    load = block("load", (1.3, 1.0, 0.85), at=(5.6, 0.2, 3.75), rot=(0, 0, 0.3), bev=0.07, sag=0.01, rand=rand)
    parts.append(cut_stone(load, rand, 0.75))
    for side in (-1, 1):
        parts.append(beam("sling", (5.6 + side * 0.5, 0.2, 4.62), (5.6, 0.2, 4.95), 0.05, rand, 1.5))
    # The treadwheel behind the mast, its axle across the frame.
    wheel_r, wheel_w = 2.0, 1.3
    rim = []
    for k in range(16):
        a0, a1 = 2 * math.pi * k / 16, 2 * math.pi * (k + 1) / 16
        p0 = (wheel_w / 2, 0.9 + math.cos(a0) * wheel_r, wheel_r + 0.1 + math.sin(a0) * wheel_r)
        p1 = (wheel_w / 2, 0.9 + math.cos(a1) * wheel_r, wheel_r + 0.1 + math.sin(a1) * wheel_r)
        for x in (-wheel_w / 2, wheel_w / 2):
            rim.append(beam("rim", (x, p0[1], p0[2]), (x, p1[1], p1[2]), 0.16, rand, 1.0))
        if k % 2 == 0:
            rim.append(beam("tread", (-wheel_w / 2, p0[1], p0[2]), (wheel_w / 2, p0[1], p0[2]), 0.1, rand, 0.9))
    for k in range(4):
        a = math.pi * k / 4
        for x in (-wheel_w / 2, wheel_w / 2):
            rim.append(beam("spoke", (x, 0.9 - math.cos(a) * wheel_r, wheel_r + 0.1 - math.sin(a) * wheel_r),
                            (x, 0.9 + math.cos(a) * wheel_r, wheel_r + 0.1 + math.sin(a) * wheel_r), 0.12, rand))
    parts += rim
    parts.append(beam("axle", (-wheel_w / 2 - 0.4, 0.9, wheel_r + 0.1), (wheel_w / 2 + 0.4, 0.9, wheel_r + 0.1), 0.2,
                      rand, 1.4))
    return join("crane", parts, smooth_angle=45)


def cart(seed):
    rand = random.Random(seed)
    parts = [paint(block("bed", (1.3, 1.9, 0.12), at=(0, 0, 0.55), bev=0.04), "wood", 1.1, rand)]
    for sx in (-0.62, 0.62):
        parts.append(paint(block("side", (0.08, 1.9, 0.45), at=(sx, 0, 0.66), bev=0.03), "wood", 0.9, rand))
    for sy in (-0.92, 0.92):
        parts.append(paint(block("end", (1.3, 0.08, 0.45), at=(0, sy, 0.66), bev=0.03), "wood", 1.0, rand))
    for sx in (-0.72, 0.72):
        for sy in (-0.55, 0.55):
            w = lathe("wheel", [(0.0, -0.06), (0.32, -0.06), (0.34, 0.0), (0.32, 0.06), (0.0, 0.06)], 18)
            w.rotation_euler = (0, math.pi / 2, 0)
            w.location = (sx, sy, 0.34)
            parts.append(paint(w, "timber", 1.0, rand, up=0.2, foot=0))
    for k in range(3):
        parts.append(cut_stone(block("rubble", (0.45, 0.4, 0.3), at=(rand.uniform(-0.3, 0.3), rand.uniform(-0.6, 0.6),
                                                                     0.62), rot=(0, 0, rand.uniform(0, 3)), bev=0.06,
                                     sag=0.03, rand=rand), rand, 0.8))
    return join("cart", parts, smooth_angle=45)


def track(seed, length=9.0):
    rand = random.Random(seed)
    parts = []
    for side in (-0.45, 0.45):
        parts.append(paint(block("rail", (0.09, length, 0.09), at=(side, 0, 0.05), bev=0.02), "timber", 0.6, rand,
                           up=0.5, foot=0))
    for k in range(int(length)):
        y = -length / 2 + 0.5 + k
        parts.append(paint(block("sleeper", (1.3, 0.24, 0.1), at=(0, y, -0.02), rot=(0, 0, rand.uniform(-0.05, 0.05)),
                                 bev=0.03), "wood", 1.3, rand, up=0.2, foot=0))
    return join("track", parts, smooth_angle=45)


def barrels(seed):
    rand = random.Random(seed)
    parts = []
    for k, (x, y) in enumerate([(0, 0), (0.62, 0.15), (0.25, 0.6)][: 2 + seed % 2]):
        prof = [(0.26, 0.0), (0.31, 0.2), (0.33, 0.4), (0.31, 0.6), (0.26, 0.8), (0.0, 0.8)]
        b = lathe("barrel", prof, 16, at=(x, y, 0), wobble=lambda a, z: 0.012 * (math.cos(a * 16) > 0.6))
        parts.append(paint(b, "wood", 1.0, rand, up=0.4, foot=0.2,
                           over=("timber", 1.2, lambda co, n: 1.0 if abs(co.z - 0.15) < 0.04 or abs(co.z - 0.65) < 0.04 else 0)))
    return join("barrels", parts, smooth_angle=50)


def lantern(seed):
    """A post with a hook and a lantern; its flame is the one glowing part."""
    rand = random.Random(seed)
    parts = [beam("post", (0, 0, -0.1), (0, 0, 2.3), 0.16, rand), beam("arm", (0, 0, 2.2), (0, -0.55, 2.2), 0.09, rand)]
    cage = lathe("cage", [(0.0, 1.78), (0.13, 1.8), (0.13, 2.0), (0.06, 2.08), (0.0, 2.1)], 8, at=(0, -0.5, 0))
    parts.append(paint(cage, "timber", 1.0, rand, up=0.3, foot=0))
    flame = lathe("flame", [(0.0, 1.82), (0.09, 1.86), (0.09, 1.96), (0.0, 1.99)], 8, at=(0, -0.5, 0))
    paint(flame, "gold", 0.0, rand, up=0, foot=0)
    obj = join("lantern", parts + [flame], smooth_angle=50)
    set_material(obj, "arena-paint")
    glow = set_material(obj, "lantern-glow", glow=(1.0, 0.78, 0.45))
    for p in obj.data.polygons:
        c = p.center
        if math.hypot(c.x, c.y + 0.5) < 0.1 and 1.83 < c.z < 1.98:
            p.material_index = glow
    return obj


MODELS = {
    "arena-quarry-terrace": lambda: terrace(41),
    "arena-quarry-stack-a": lambda: stack(42),
    "arena-quarry-stack-b": lambda: stack(43),
    "arena-quarry-crane": lambda: crane(44),
    "arena-quarry-cart": lambda: cart(45),
    "arena-quarry-track": lambda: track(46),
    "arena-quarry-barrels": lambda: barrels(47),
    "arena-quarry-lantern": lambda: lantern(48),
}

_ = moss_on_top
