"""The person's body and starter clothes after the player's portrait: a slate coat with a standing collar piped in
crimson, a strap across the chest with a brass buckle, a belt, trousers and turned-down boots. One smooth skin over
the game's own joints (person/skeleton.ts), its weights by rule; the bones between joints are person/skin.ts's."""
import math

import numpy as np
from fields import capsule, column, ellipsoid, grid, merge, mesh, onto, outward, prof, slope, smin, ss, tube, unit

M = 1.8 / 64
# The arms are modelled swung out this far, so sleeves and coat don't fuse (BIND_RAD in person/skin.ts).
BIND = math.radians(42)
UPPER, FORE = 9.3, 9.3
SHOULDER, HIP, KNEE, ANKLE = (7.0, 36.5), (3.3, 24.0), 13.0, 2.5
SIDES = ((1, "R"), (-1, "L"))


def along_arm(s, v):
    return (s * (SHOULDER[0] + math.sin(BIND) * v), SHOULDER[1] - math.cos(BIND) * v, 0.0)


BONES = {"hips": (0, 24, 0), "spine": (0, 29.05, 0), "chest": (0, 34.1, 0), "neck": (0, 39.7, 0)}
for _s, _n in SIDES:
    BONES |= {f"shoulder.{_n}": along_arm(_s, 0), f"upper.{_n}": along_arm(_s, 0), f"elbow.{_n}": along_arm(_s, UPPER),
              f"fore.{_n}": along_arm(_s, UPPER), f"hand.{_n}": along_arm(_s, UPPER + FORE)}
    BONES |= {f"{b}.{_n}": (_s * HIP[0], y, 0) for b, y in (("hip", 24), ("thigh", 24), ("skirtF", 24), ("skirtB", 24),
              ("knee", KNEE), ("shin", KNEE), ("foot", ANKLE))}


def in_arm(x, y, z):
    """Each side's arm frame, mirrored: across, down the arm, ahead."""
    ax, ay = np.abs(x) - SHOULDER[0], SHOULDER[1] - y
    c, s = math.cos(BIND), math.sin(BIND)
    return ax * c - ay * s, ax * s + ay * c, z


def from_arm(side, u, v, w):
    c, s = math.cos(BIND), math.sin(BIND)
    return np.stack([side * (SHOULDER[0] + u * c + v * s), SHOULDER[1] + u * s - v * c, np.broadcast_to(w, np.shape(u))], -1)


# --- the coat, the trousers, the boots, the hands ---
TALL = [23, 25, 28.3, 31.5, 34.5, 36.6, 37.7, 38.6, 39.5, 40.4]
WIDE = [5.2, 4.8, 4.15, 4.7, 5.6, 6.2, 5.8, 4.7, 3.5, 2.9]
DEEP = [3.6, 3.3, 2.95, 3.4, 3.7, 3.25, 3.0, 2.8, 2.6, 2.5]


def torso(x, y, z, g=0.0):
    d = column(x, z, prof(y, TALL, WIDE) + g, prof(y, TALL, DEEP) + g, prof(y, [23, 28, 34, 38], [0, 0.15, 0.25, -0.25]))
    return np.maximum(np.maximum(d, y - 39.9 + 1.0 * ss(0.3, 1.6, z)), 26.4 - y)


CUFF_FROM = 13.9


def sleeve(x, y, z):
    u, v, w = in_arm(x, y, z)
    r = prof(v, [-1.5, 1.5, 5, 9.3, 12, 16, 18.3], [1.8, 1.95, 1.72, 1.45, 1.55, 1.42, 1.45])
    d = np.where(v < 0, np.sqrt(u**2 + v**2 + w**2) - 1.9, np.sqrt(u**2 + w**2) - r)
    return np.maximum(d, v - 16.2)


def coat(x, y, z):
    return smin(torso(x, y, z), sleeve(x, y, z), 2.4)


def legs(x, y, z):
    ax = np.abs(x)
    r = prof(y, [9, 13, 15, 19, 22, 24.5], [1.65, 1.75, 1.9, 2.15, 2.1, 1.8])
    d = np.sqrt((ax - HIP[0]) ** 2 + (z - prof(y, [9, 13, 18, 24], [-0.1, 0.1, 0.15, 0])) ** 2) - r
    d = np.maximum(np.maximum(d, 9 - y), y - 25.4)
    return smin(d, np.maximum(column(x, z, 3.9, 2.5), np.abs(y - 24.6) - 1.6), 0.9)


def boots(x, y, z):
    ax = np.abs(x) - HIP[0]
    shaft = np.sqrt(ax**2 + (z - prof(y, [2, 5, 9, 12], [-0.15, -0.15, -0.25, 0])) ** 2) - prof(y, [2, 3.6, 7, 10, 12.6], [1.35, 1.3, 1.6, 1.82, 1.95])
    shaft = np.maximum(np.maximum(shaft, y - 12.3), 1.5 - y)
    w = prof(z, [-2.1, -1, 1, 3, 4.6, 5.7], [1.25, 1.6, 1.5, 1.85, 1.6, 0.9])
    top = prof(z, [-2.1, 0, 1.5, 3, 5, 5.8], [3.0, 3.4, 3.1, 2.4, 1.8, 1.1])
    foot = (np.sqrt((ax / w) ** 2 + (np.clip(y - 0.6, 0, 9) / (top - 0.6)) ** 2) - 1) * 1.1
    foot = np.maximum(np.maximum(foot, -y), np.maximum(-2.1 - z, z - 5.75))
    cuff = np.maximum(np.sqrt(ax**2 + z**2) - prof(y, [10.2, 10.8, 12.8], [2.0, 2.2, 2.45]), np.abs(y - 11.6) - 1.1)
    return smin(smin(shaft, foot, 0.8), cuff, 0.12)


def fists(x, y, z):
    """Closed round a hilt that runs along the hand's y: knuckles ahead, the thumb laid over them on the inner side."""
    u, v, w = in_arm(x, y, z)
    v = v - UPPER - FORE
    q = [np.abs(u) - 0.62, np.abs(v) - 0.75, np.abs(w) - 0.55]
    d = np.sqrt(sum(np.maximum(k, 0) ** 2 for k in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - 0.62
    for i in range(4):
        at = -1.02 + i * 0.68
        d = smin(d, capsule(u, v, w, (0.75, at, 0.62), (-0.72, at, 0.78), 0.46, 0.46), 0.14)
    d = smin(d, capsule(u, v, w, (0.2, -1.05, -0.65), (-1.2, -0.95, 0.35), 0.5, 0.42), 0.2)
    return smin(d, capsule(u, v, w, (-1.2, -0.95, 0.35), (-0.95, -0.75, 1.0), 0.42, 0.36), 0.12)


def wrists(x, y, z):
    u, v, w = in_arm(x, y, z)
    return capsule(u, v, w, (0, 15.5, 0), (0, 18.3, 0), 1.0, 0.98)


def neck(x, y, z):
    d = column(x, z, prof(y, [37, 39.5, 41, 43.5], [2.3, 2.0, 1.95, 2.1]), prof(y, [37, 39.5, 41, 43.5], [2.2, 1.95, 1.9, 2.2]), -0.3, 2.0)
    return np.maximum(np.maximum(d, 37.0 - y), y - 44.0)


# --- weights: each function gives a bone's share at every point ---
def arc(t, near, middle, far):
    """From one bone to the next by the one halfway between them."""
    return {near: (1 - t) ** 2, middle: 2 * t * (1 - t), far: t * t}


def trunk(p):
    y = p[:, 1]
    c, s = ss(31.2, 35.5, y), ss(26.2, 30.8, y)
    return {"hips": 1 - s, "spine": s * (1 - c), "chest": s * c}


def coat_on(p):
    u, v, _ = in_arm(*p.T)
    x = p[:, 0]
    t = ss(-2.6, 2.8, v + 0.3 * u) * ss(3.6, 6.6, np.abs(x)) * ss(-5.0, -2.4, u)
    f = ss(UPPER - 2.2, UPPER + 2.2, v)
    out = {k: w * (1 - t) ** 2 for k, w in trunk(p).items()}
    for s, n in SIDES:
        side = x * s > 0
        upper = t * t * side
        out[f"shoulder.{n}"] = 2 * t * (1 - t) * side
        for bone, w in arc(f, f"upper.{n}", f"elbow.{n}", f"fore.{n}").items():
            out[bone] = upper * w
    return out


def legs_on(p):
    x, y = p[:, 0], p[:, 1]
    r, t, k, f = ss(-0.9, 0.9, x), ss(26.2, 21.4, y), ss(15.4, 10.6, y), ss(3.6, 1.9, y)
    out = {"hips": (1 - t) ** 2}
    for (_, n), side in zip(SIDES, (r, 1 - r)):
        out[f"hip.{n}"] = 2 * t * (1 - t) * side
        for bone, w in arc(k, f"thigh.{n}", f"knee.{n}", f"shin.{n}").items():
            out[bone] = t * t * side * w * (1 - f if bone.startswith("shin") else 1)
        out[f"foot.{n}"] = t * t * side * k * k * f
    return out


def skirt_on(p):
    x, y, z = p.T
    t, ahead = ss(26.2, 19.5, y), ss(-2.4, 2.4, z)
    # Closed behind, so it takes a wide stance over the whole back, not in one strip down the middle; open in front.
    r = ss(-1, 1, x / (1.4 + 2.6 * (1 - ahead)))
    out = {"hips": 1 - t}
    for (_, n), side in zip(SIDES, (r, 1 - r)):
        out[f"skirtF.{n}"], out[f"skirtB.{n}"] = t * side * ahead, t * side * (1 - ahead)
    return out


def on(name):
    return lambda p: {f"{name}.{n}": (p[:, 0] * s > 0) * 1.0 for s, n in SIDES} if name in ("fore", "hand", "foot") else {name: np.ones(len(p))}


# --- laid out by hand: what has a clean edge ---
def skirt_at(a, y, g=0.0):
    """The coat's skirt round the hips: `a` from the front (0) by the right."""
    ys = [15, 18, 21, 25, 28]
    wx, wz, cz = prof(y, ys, [7.3, 6.75, 6.15, 5.3, 4.5]) + g, prof(y, ys, [5.5, 5.1, 4.55, 3.85, 3.15]) + g, prof(y, [15, 25], [-0.45, 0.05])
    s, c = np.sin(a), np.cos(a)
    e = 2 / 2.15
    return np.stack([wx * np.sign(s) * np.abs(s) ** e, y, cz + wz * np.sign(c) * np.abs(c) ** e], -1)


HEM, WAIST = 15.6, 27.0


def skirt():
    """Two panels, open down the front, one lapped over the other behind as a plain vent: outside, lining, a piped edge."""
    cloth, pipe = [], []
    rows, cols = np.linspace(0, 1, 8), np.linspace(0, 1, 19)
    for s, _ in SIDES:
        def at(k, t, g=0.0):
            open_front = 0.03 + 0.13 * ss(0.05, 1, t)
            # The front corners are rounded off, and the hem is a little lower behind.
            a = open_front + (math.pi + (0.10 if s > 0 else 0.02) - open_front) * k
            g = g + ((0.12 + 0.42 * ss(0.3, 0.42, t)) * ss(0.86, 0.95, k) if s > 0 else 0)
            corner = 1.3 * np.clip(1 - k / 0.13, 0, 1) ** 2
            y = WAIST + (HEM - 0.5 * ss(0.3, 1, k) + corner - WAIST) * t
            return skirt_at(s * a, y, g)
        k, t = np.meshgrid(cols, rows)
        for g, inward in ((0.0, False), (-0.32, True)):
            cloth.append(facing(*grid(at(k, t, g)), -1 if inward else 1))
        if s > 0:
            # Dark thread down the lap's free edge: a plain slit from the hips to the hem.
            slit = tube(at(np.ones(6), np.linspace(0.36, 0.985, 6), 0.02), 0.13, 4)
        edge = np.concatenate([at(np.zeros(7), np.linspace(0.1, 1, 7), -0.12)[:-1], at(np.linspace(0, 1, 26), np.ones(26), -0.12)])
        pipe.append(tube(edge, 0.33, 5))
    return merge(cloth), merge(pipe), slit


def facing(p, q, n, way=1, z=0.0):
    """Turned away from the body's middle line, or toward it (-1)."""
    return outward((p, q, n * way * np.sign((n * (p - [0, 0, z]) * [1, 0, 1]).sum(1, keepdims=True))))


COLLAR_AT = -0.3


def collar():
    """Stands round the neck, open and leaning out at the front, its lining and edge in the accent."""
    rows, cols = np.linspace(0, 1, 5), np.linspace(-1, 1, 27)

    def at(k, t, g=0.0):
        opened = 0.42 + 0.34 * t
        a = math.pi - k * (math.pi - opened)
        back = np.abs(k) ** 2.2
        y = 37.6 + (42.1 - 1.2 * back - 37.6) * t
        wx, wz = prof(t, [0, 0.4, 1], [3.7, 3.0, 3.35]) + g, prof(t, [0, 0.4, 1], [2.95, 2.5, 2.85]) + g
        return np.stack([wx * np.sin(a), y + g * 0, COLLAR_AT + wz * np.cos(a)], -1)
    k, t = np.meshgrid(cols, rows)
    out = grid(at(k, t))
    inner = grid(at(k, t, -0.3))
    edge = np.concatenate([at(np.full(5, -1.0), np.linspace(0, 1, 5), -0.15)[:-1], at(cols, np.ones(27), -0.15), at(np.full(5, 1.0), np.linspace(1, 0, 5), -0.15)[1:]])
    return facing(*out, 1, COLLAR_AT), merge([facing(*inner, -1, COLLAR_AT), tube(edge, 0.2, 5)])


def front():
    """The shirt in the coat's opening, and the piped edges that meet at its point."""
    ys = np.linspace(33.2, 39.3, 8)
    half = prof(ys, [33.2, 36, 39.3], [0.05, 0.9, 2.2])
    lie = lambda x, y, up: np.stack([x, y, surface(x, y) + up], -1)
    k, y = np.meshgrid(np.linspace(-1, 1, 5), ys)
    shirt = grid(lie(k * half[:, None], y, 0.1))
    edges = [tube(lie(s * half, ys, 0.12), 0.2, 5) for s in (1, -1)]
    down = np.linspace(33.3, 27.4, 6)
    return outward((shirt[0], shirt[1], shirt[2] * np.sign(shirt[2][:, 2:]))), merge([*edges, tube(lie(np.zeros(6), down, 0.02), 0.13, 5)])


def surface(x, y):
    """How far ahead the coat's front is there."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    lo, hi = np.zeros(x.shape), np.full(x.shape, 9.0)
    for _ in range(24):
        mid = (lo + hi) / 2
        inside = torso(x, np.minimum(y, 38.7), mid) < 0
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return lo


def strap():
    """Over the left shoulder, across the chest and back to the belt at the right hip."""
    a = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    down = unit(np.array([0.60, -0.80, 0.0]))
    way = down[None] * np.cos(a)[:, None] + np.array([0, 0, 1.0])[None] * np.sin(a)[:, None]
    at, reach = np.array([0.1, 32.4, 0.1]), np.zeros(len(a))
    for _ in range(60):
        p = at + way * reach[:, None]
        reach += np.clip(-coat(*p.T), -0.3, 0.3)
    p = at + way * reach[:, None]
    keep = p[:, 1] > 26.4
    first = int(np.argmin(keep))
    keep, p = np.roll(keep, -first), np.roll(p, -first, 0)
    p = p[keep]
    n = slope(coat, p, 0.4)
    across = np.cross(unit(np.gradient(p, axis=0)), n)
    rows = []
    # Laid on the coat edge to edge, so neither edge sinks in.
    for u, up in ((-0.8, -0.1), (-0.76, 0.34), (0, 0.36), (0.76, 0.34), (0.8, -0.1)):
        e = onto(coat, p + across * u, 6)
        rows.append(e + slope(coat, e, 0.4) * up)
    q, f, m = grid(np.array(rows))
    band = q, f, m * np.sign((m * np.tile(n, (5, 1))).sum(1, keepdims=True) + 1e-9)
    at = int(np.argmin(np.abs(p[:, 1] - 36.4) + (p[:, 2] < 0) * 50))
    return band, p[at] + n[at] * 0.3, n[at]


def belt():
    a = np.linspace(0, 2 * np.pi, 28, endpoint=False)
    ring = []
    for y, g in ((26.05, 0.12), (26.15, 0.42), (27.5, 0.36), (27.65, 0.05)):
        ring.append(skirt_at(a, np.full(28, y), g))
    p, q, n = grid(np.array(ring), close_u=True)
    return facing(p, q, n)


def buckle(x, y, z):
    square = np.maximum(np.abs(x), np.abs(y - 26.85))
    return np.maximum(np.abs(square - 0.85) - 0.24, np.abs(z - 4.05) - 0.35)


def cuffs():
    cloth, pipe = [], []
    a = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    for s, _ in SIDES:
        rings = [from_arm(s, r * np.cos(a), np.full(16, v), r * np.sin(a))
                 for v, r in ((CUFF_FROM, 1.5), (CUFF_FROM + 0.1, 1.72), (15.4, 1.78), (16.9, 1.95), (16.95, 1.7), (15.6, 1.35))]
        p, q, n = grid(np.array(rings), close_u=True)
        axis = from_arm(s, np.zeros(1), np.array([16.0]), 0.0)[0]
        along = unit(from_arm(s, np.zeros(1), np.array([17.0]), 0.0)[0] - axis)
        out = p - axis
        out -= (out @ along)[:, None] * along
        way = np.sign((n * out).sum(1, keepdims=True))
        way[4 * 16:] = -1 * way[4 * 16:]
        cloth.append(outward((p, q, n * way)))
        pipe.append(tube(from_arm(s, 1.72 * np.cos(a), np.full(16, CUFF_FROM + 0.15), 1.72 * np.sin(a)), 0.24, 5, close=True))
    return merge(cloth), merge(pipe)


# (material, region, field, voxel, weights): what's one smooth surface. A region of None goes by its bones.
FIELDS = [("cloth", None, coat, 0.82, coat_on), ("wool", None, legs, 0.9, legs_on), ("leather", None, boots, 0.76, legs_on),
          ("skin", None, fists, 0.4, on("hand")), ("skin", None, wrists, 0.8, on("fore")), ("skin", "neck", neck, 0.85, on("neck")),
          ("brass", "torso", buckle, 0.4, trunk)]


def parts():
    """(material, region, points, quads, normals, weights)."""
    for material, region, field, voxel, weights in FIELDS:
        p, q = mesh(field, voxel)
        yield material, region, p, q, slope(field, p), weights
    panels, hem, slit = skirt()
    stand, lining = collar()
    shirt, piping = front()
    cuff, cuff_pipe = cuffs()
    band, stud, _ = strap()
    stud_at = lambda x, y, z: ellipsoid(x, y, z, stud, (1.0, 1.0, 0.75))
    p, q = mesh(stud_at, 0.5)
    yield "cloth", "torso", *panels, skirt_on
    yield "accent", "torso", *outward(hem), skirt_on
    yield "wool", "torso", *outward(slit), skirt_on
    yield "cloth", "neck", *stand, on("chest")
    yield "accent", "neck", *outward(lining), on("chest")
    yield "linen", "torso", *shirt, trunk
    yield "accent", "torso", *outward(piping), trunk
    yield "cloth", None, *cuff, on("fore")
    yield "accent", None, *outward(cuff_pipe), on("fore")
    yield "leather", "torso", *belt(), trunk
    yield "leather", "torso", *outward(band), coat_on
    yield "brass", "torso", p, q, slope(stud_at, p), coat_on
