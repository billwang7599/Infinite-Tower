"""The head and the four hair styles, rigid on the head joint (a `sway` part on the hair joint), in the head joint's own
pixels (the game draws the head at 0.56). Laid out on the unit head of person/head.ts: +z the face, +y the crown."""
import numpy as np
from fields import ellipsoid, grid, merge, mesh, outward, prof, slope, smin, unit

R, MID = np.array([9.7, 9.5, 9.4]), np.array([0, 8.5, 0])
place = lambda u: np.asarray(u, float) * R + MID
YS = [-1.0, -.95, -.86, -.72, -.55, -.35, -.1, .15, .4, .65, .85, .97, 1.0]
SKULL_X = [.12, .24, .41, .60, .76, .86, .91, .93, .91, .79, .56, .27, .05]
SKULL_AHEAD = [.70, .77, .82, .85, .86, .87, .885, .90, .87, .74, .50, .20, .0]
SKULL_BACK = [-.55, -.42, -.22, .02, .30, .55, .78, .92, .95, .86, .62, .28, .05]
# Hair keeps close to the skull, rounds the crown off and draws in to the nape.
HAIR_YS = [-1.0, -.86, -.72, -.55, -.35, -.1, .15, .4, .62, .82, .98, 1.07, 1.10]
HAIR_X = [.50, .57, .66, .77, .87, .935, .955, .925, .82, .63, .38, .17, .05]
HAIR_AHEAD = [.70, .82, .85, .86, .87, .89, .91, .89, .80, .61, .37, .17, .05]
HAIR_BACK = [.40, .48, .58, .70, .81, .91, .96, .95, .86, .67, .40, .18, .05]
SKULL, HAIR = (YS, SKULL_X, SKULL_AHEAD, SKULL_BACK), (HAIR_YS, HAIR_X, HAIR_AHEAD, HAIR_BACK)


def egg(x, y, z, shape=SKULL, g=0.0):
    ys, wide, ahead, back = shape
    x, y, z = x / R[0], (y - MID[1]) / R[1], z / R[2]
    w, f, b = prof(y, ys, wide) + g, prof(y, ys, ahead) + g, prof(y, ys, back) + g
    # The widest place slides ahead down the jaw, so its underside rises from the chin to the ear.
    c = np.clip((f - b) / 2, 0, 9)
    f, b, w, z = np.maximum(f - c, .06), np.maximum(b + c, .06), np.maximum(w, .06), z - c
    deep = np.where(z > 0, f, b)
    k = (np.abs(x / w) ** 2.15 + np.abs(z / deep) ** 2.15) ** (1 / 2.15)
    return np.maximum((k - 1) * np.minimum(w, deep), np.maximum(y - ys[-1] * .995, ys[0] * .995 - y) - g) * R[0]


def face(x, y, z):
    return smin(egg(x, y, z), ellipsoid(x, y, z, place((0, -.36, .87)), (0.7, 1.0, 0.95)), 0.9)


def ears(x, y, z):
    ax = np.abs(x)
    d = ellipsoid(ax, y, z, place((.93, -.16, -.06)), (1.0, 2.1, 1.4))
    return np.maximum(d, -ellipsoid(ax, y, z, place((1.03, -.14, .0)), (.55, 1.3, .8)))


# --- hair ---
WHORL = np.array([.04, 1.09, -.16])
PIVOT = np.array([0, 11.3, -8.6])
JITTER = np.random.default_rng(5)


def lock(points, width, thick=.13, tip=.6, out=None, steps=9, sides=6):
    """A leaf swept down a curve on the unit head, broad side out, closing to a point past `tip` of its length."""
    pts = np.asarray(points, float)
    k = np.linspace(0, len(pts) - 1, steps)
    q = np.stack([prof(k, range(len(pts)), pts[:, a]) if len(pts) > 2 else np.interp(k, range(len(pts)), pts[:, a]) for a in range(3)], 1)
    t = unit(np.gradient(q, axis=0))
    n = q * [1, .55, 1] if out is None else np.tile(np.asarray(out, float), (steps, 1))
    n = unit(n - (n * t).sum(1, keepdims=True) * t)
    s, along = np.cross(t, n), np.linspace(0, 1, steps)
    w = width * np.interp(along, [0, .3, tip, 1], [.5, 1, .9, 0])
    w[-1] = .004
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    sx, sz = np.cos(a), np.sin(a)
    deep = np.where(sz > 0, sz, sz * .3) * np.interp(along, [0, .25, 1], [.35, 1, .5])[:, None]
    p = q[:, None] + s[:, None] * (w[:, None, None] / 2 * sx[None, :, None]) + n[:, None] * (np.minimum(thick, w)[:, None] * deep)[..., None]
    _, f, _ = grid(p, close_u=True)
    m = unit(s[:, None] * sx[None, :, None] * .8 + n[:, None] * sz[None, :, None])
    return outward((p.reshape(-1, 3), f, m.reshape(-1, 3)))


def on(theta, y, lift=1.02):
    """On the hair at height y, theta round from the face (0) by the right (90) to the back (180)."""
    th, at = np.radians(theta), np.array([y])
    s, c = np.sin(th), np.cos(th)
    r = 1 / np.hypot(s / prof(at, HAIR_YS, HAIR_X)[0], c / prof(at, HAIR_YS, HAIR_AHEAD if c > 0 else HAIR_BACK)[0])
    return np.array([s * r * lift, y, c * r * lift])


def ring(angles, y, width, uneven=.12, thick=.13, lift=1.03, flick=0.0, start=WHORL, tip=.6):
    for i, a in enumerate(angles):
        end = y + (uneven if i % 2 else 0) + JITTER.uniform(-.04, .04)
        way = [start, on(a, .86, 1.03), on(a, .4, 1.03), on(a, (end + .3) / 2 - .05, lift), on(a + JITTER.uniform(-5, 5), end, lift + flick)]
        yield lock(way, width * JITTER.uniform(.9, 1.12), thick, tip)


# Root x, tip x, tip y, width: swept to one side, pointed, the brow showing between them.
FRINGE = [(-.80, -.92, -.20, .30), (-.62, -.74, -.02, .32), (-.44, -.54, -.12, .30), (-.26, -.36, .06, .30), (-.08, -.17, -.10, .30),
          (.10, .03, .07, .28), (.27, .22, -.08, .30), (.44, .44, .04, .30), (.62, .66, -.08, .30), (.80, .90, -.06, .30)]


def fringe():
    for root, x, y, w in FRINGE:
        yield lock([(root * .3 + .03, 1.07, .0), (root * .74, .84, .60 - .30 * root**2), (root * 1.0, .42, .94 - .36 * root**2),
                    (x, y, .97 - .34 * abs(x) ** 2.2)], w, .11, .5)


def temples(y):
    """The side locks before the ears."""
    for s, drop in ((-1, 0), (1, .07)):
        yield lock([(s * .2, 1.05, .0), (s * .76, .66, .36), (s * .97, .15, .40), (s * .94, y + .3 + drop, .42), (s * .84, y + drop, .48)], .40, .13, .55)
        yield lock([(s * .2, 1.05, .02), (s * .70, .66, .50), (s * .90, .2, .58), (s * .87, -.30 + drop, .60)], .34, .12, .5)
        yield lock([(s * .2, 1.05, -.05), (s * .78, .66, .14), (s * 1.0, .15, .12), (s * .98, -.32 + drop, .08)], .36, .12, .5)


def cap(low):
    """The hair's own mass over the skull, down to `low` behind and to the fringe's roots ahead."""
    def f(x, y, z):
        h, a = (y - MID[1]) / R[1], z / R[2]
        line = np.interp(a, [-.2, -.1, .42, .5], [low, .0, .2, .52])
        return np.maximum(egg(x, y, z, HAIR, .02), (line - h) * 6)
    p, q = mesh(f, 1.35, ((-13, 13), (-3, 22), (-13, 13)))
    hidden = egg(*p.T, g=-.05) < 0
    q = q[~hidden[q].all(1)]
    return (p - MID) / R, q, slope(f, p)


BACK = [84, 105, 126, 147, 168, 189, 210, 231, 252, 273]
BETWEEN = [96, 124, 152, 180, 208, 236, 264]


def fall():
    """Long hair down the back from the hair joint, drawn in to hang between the shoulders."""
    for i, a in enumerate([112, 135, 158, 180, 202, 225, 248]):
        root, nape = on(a, .1, 1.0), on(a, -.6, 1.09)
        end = np.array([nape[0] * .95, -2.05 - (.22 if i % 2 else 0) + .11 * abs(i - 3), -.98 + .06 * abs(i - 3)])
        yield lock([root, nape, (nape + end) / 2 + [0, 0, -.12], end], .46, .16, .7, steps=11)


def tied():
    for a, y in ((80, .2), (103, -.12), (126, -.38), (150, -.5), (180, -.54), (210, -.5), (234, -.38), (257, -.12), (280, .2)):
        yield lock([on(a, y, 1.0), on(a + (180 - a) * .5, (y + .45) / 2 + .1, 1.05), (0, .46, -1.0)], .42, .12, .75, steps=8)


def tail():
    for x, y, w in ((-.24, -.95, .46), (0, -1.4, .56), (.24, -1.1, .46), (.06, -.7, .5)):
        yield lock([(x * .1, .46, -.98), (x * .9, .64, -1.38), (x * 1.5, -.05, -1.58 + abs(x) * .3), (x * .8 + .04, y, -1.36)], w, .3, .6, (x * 1.5, .1, -1), 11)


KNOT = place((0, .47, -1.05))
STYLES = {
    "short": (lambda: [cap(-.55), *ring(BACK, -.88, .34, flick=.03), *ring(BETWEEN, -.42, .32, .1, lift=1.06, flick=.03), *temples(-.62), *fringe()], None),
    "bob": (lambda: [cap(-.75), *ring(BACK, -1.06, .42, .03, lift=1.09, tip=.85), *ring(BETWEEN, -.72, .34, .1, lift=1.1, tip=.75), *temples(-.98), *fringe()], None),
    "long": (lambda: [cap(-.75), *ring(BACK, -1.0, .40, .06, lift=1.05), *temples(-1.3), *fringe()], fall),
    "ponytail": (lambda: [cap(-.58), *tied(), *ring([60, 130, 180, 230, 300], .42, .36, .05, start=np.array([.05, 1.01, .08])), *temples(-.8), *fringe()], tail),
}


def eased(p, n, middle, k):
    """Normals leaned toward a ball's, so the cel light runs in one clean line."""
    return unit(n * (1 - k) + unit((p - middle) / R) * k)


def tresses(locks, length):
    """Down from the crown is the hair picture's v; each lock's shine sits a little higher or lower."""
    shift = np.concatenate([np.full(len(p), JITTER.uniform(-.04, .04) if i else 0) for i, (p, _, _) in enumerate(locks)])
    u, q, n = merge(locks)
    p = place(u)
    uv = np.stack([np.full(len(u), .5), np.clip((1.05 - u[:, 1]) / length + shift, 0.01, .99)], 1)
    return p, q, eased(p, unit(n / R), MID, .45), uv


def parts():
    """(material, region, name, points, quads, normals, uv)."""
    box = ((-12, 12), (-3, 20), (-12, 13))
    p, q = mesh(face, 1.1, box)
    n = eased(p, slope(face, p), MID + [0, .6, -1.5], np.where(p[:, 2] > 0, .85, .3)[:, None])
    # Every style covers the crown.
    q = q[~(p[q][:, :, 1] > place((0, .66, 0))[1]).all(1)]
    # The face's picture, straight on; behind the ears its plain skin edge.
    u = (p - MID) / R
    uv = np.stack([(1 - u[:, 0]) / 2, (1 - u[:, 1]) / 2], 1)
    uv[p[:, 2] < 0] = [.01, .5]
    yield "face", "head", "head", p, q, n, uv
    p, q = mesh(ears, .7, box)
    yield "skin", "head", "ears", p, q, slope(ears, p), None
    for style, (still, sway) in STYLES.items():
        yield "hair", "hair", f"{style}-still", *tresses(still(), 2.15)
        if sway:
            p, *rest = tresses(list(sway()), 3.4 if style == "long" else 2.6)
            yield "hair", "hair", f"{style}-sway", p - PIVOT, *rest
    tie = lambda x, y, z: ellipsoid(x, y, z, KNOT, (1.5, 1.5, 1.0))
    p, q = mesh(tie, .6, ((-4, 4), (6, 20), (-16, -5)))
    yield "accent", "hair", "ponytail-tie", p - PIVOT, q, slope(tie, p), None
