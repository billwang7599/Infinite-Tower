"""The head and the four hair styles, rigid on the head joint (a `sway` part on the hair joint), in the head joint's own
pixels (the game draws the head at 0.56). Laid out on the unit head of person/head.ts: +z the face, +y the crown."""
import numpy as np
from fields import ellipsoid, grid, merge, mesh, outward, prof, slope, smin, ss, unit

R, MID = np.array([9.7, 9.5, 9.4]), np.array([0, 8.5, 0])
place = lambda u: np.asarray(u, float) * R + MID
YS = [-1.0, -.95, -.86, -.72, -.55, -.35, -.1, .15, .4, .65, .85, .97, 1.0]
# Widest at the cheekbones, then a soft slant to a small round chin.
SKULL_X = [.07, .16, .285, .43, .605, .775, .885, .93, .91, .79, .56, .27, .05]
SKULL_AHEAD = [.70, .77, .82, .85, .86, .87, .885, .90, .87, .74, .50, .20, .0]
SKULL_BACK = [-.55, -.42, -.22, .02, .30, .55, .78, .92, .95, .86, .62, .28, .05]
# Hair keeps close to the skull, rounds the crown off and draws in to the nape.
HAIR_YS = [-1.0, -.86, -.72, -.55, -.35, -.1, .15, .4, .62, .82, .98, 1.07, 1.10]
HAIR_X = [.50, .57, .66, .77, .87, .935, .955, .925, .82, .63, .38, .17, .05]
HAIR_AHEAD = [.70, .82, .85, .86, .87, .89, .91, .89, .80, .61, .37, .17, .05]
HAIR_BACK = [.40, .48, .58, .70, .81, .91, .96, .95, .86, .67, .40, .18, .05]
SKULL, HAIR = (YS, SKULL_X, SKULL_AHEAD, SKULL_BACK), (HAIR_YS, HAIR_X, HAIR_AHEAD, HAIR_BACK)


def egg(x, y, z, shape=SKULL, g=0.0, square=2.15):
    ys, wide, ahead, back = shape
    x, y, z = x / R[0], (y - MID[1]) / R[1], z / R[2]
    w, f, b = prof(y, ys, wide) + g, prof(y, ys, ahead) + g, prof(y, ys, back) + g
    # The widest place slides ahead down the jaw, so its underside rises from the chin to the ear.
    c = np.clip((f - b) / 2, 0, 9)
    f, b, w, z = np.maximum(f - c, .06), np.maximum(b + c, .06), np.maximum(w, .06), z - c
    deep = np.where(z > 0, f, b)
    k = (np.abs(x / w) ** square + np.abs(z / deep) ** square) ** (1 / square)
    return np.maximum((k - 1) * np.minimum(w, deep), np.maximum(y - ys[-1] * .995, ys[0] * .995 - y) - g) * R[0]


def face(x, y, z):
    # Flatter ahead below the brow, so there's cheek beside the far eye when it's turned.
    up = (y - MID[1]) / R[1]
    square = 2.15 + .55 * ss(.3, -.05, up) * ss(-.85, -.45, up) * ss(0, .3, z / R[2])
    return smin(egg(x, y, z, square=square), ellipsoid(x, y, z, place((0, -.36, .87)), (0.7, 1.0, 0.95)), 0.9)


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
    return *outward((p.reshape(-1, 3), f, m.reshape(-1, 3))), np.tile(np.where(sz > -.1, (sx + 1) / 2, 0), steps)


def on(theta, y, lift=1.02):
    """On the hair at height y, theta round from the face (0) by the right (90) to the back (180)."""
    th, at = np.radians(theta), np.array([y])
    s, c = np.sin(th), np.cos(th)
    r = 1 / np.hypot(s / prof(at, HAIR_YS, HAIR_X)[0], c / prof(at, HAIR_YS, HAIR_AHEAD if c > 0 else HAIR_BACK)[0])
    return np.array([s * r * lift, y, c * r * lift])


def clump(at, half, tip, sway=0.0, bulge=.09, lift=1.0, hem=1.0, taper=.55, thick=.10, top=1.09, rows=11):
    """A big lock from the crown down the head at `at` degrees round, `half` of them wide each way: rounded across, its
    edges tucked under its neighbours', closing to a point at height `tip`, `sway` degrees along. `hem`: × out there."""
    u, t = np.linspace(-1, 1, 7), np.linspace(0, 1, rows)
    ys = 1.09 - (1.09 - tip) * np.interp(t, [0, .1, .3, 1], [0, .015, .16, 1]) if top > 1 else top - (top - tip) * t
    close = np.clip((t - taper) / (1 - taper), 0, 1)
    wide = half * (1 - close ** 1.7) + .15
    round_ = np.interp(ys, [.55, .95], [1, .15])
    out = np.zeros((rows, 12, 3))
    for k in range(rows):
        mid = at + sway * t[k] ** 1.5
        far = 1 + (lift - 1) * round_[k] + (hem - 1) * ss(.35, 1, t[k])
        # The locks all meet in one point at the crown.
        far *= .1 if k == 0 and top > 1 else 1
        for m, a in enumerate(u):
            # Near the crown the edges sink in, or their ink would speckle the smooth top.
            sunk = .08 * (1 - round_[k]) * abs(a) ** 4
            out[k, m] = on(mid + a * wide[k], ys[k], far * (1 - sunk) + bulge * round_[k] * (1 - abs(a) ** 2.4))
        for m, a in enumerate(np.linspace(.72, -.72, 5)):
            out[k, 7 + m] = on(mid + a * wide[k], ys[k], far - thick * round_[k] - .08 * (1 - round_[k]))
    out[..., 2] -= .10 * np.interp(out[..., 1], [.75, 1.08], [0, 1])
    p, q, n = grid(out, close_u=True)
    n = n * np.sign((n * (p * [1, .5, 1])).reshape(rows, 12, 3)[:, 1:6].sum())
    return *outward((p, q, n)), np.tile(np.concatenate([(u + 1) / 2, np.zeros(5)]), rows)


# Root x, tip x, tip y, width, where it starts to close: a few broad locks, no two alike, parted off the middle and swept
# from there; the longest falls between the eyes.
FRINGE = [(-.80, -.87, -.44, .54, .55), (-.50, -.62, -.15, .56, .76), (-.17, -.30, -.04, .42, .70), (.05, -.03, -.36, .44, .50),
          (.34, .40, -.12, .54, .78), (.60, .68, -.24, .42, .60), (.84, .91, -.44, .52, .55)]


def fringe():
    for i, (root, x, y, w, tip) in enumerate(FRINGE):
        up = .025 * (i % 2)
        yield lock([(root * .3 + .03, 1.07 + up, .0), (root * .74 + .02, .84 + up, .60 - .30 * root**2 + up), (root * 1.0, .42, .95 - .36 * root**2 + up),
                    (x, y, .97 - .34 * abs(x) ** 2.2 + up)], w, .11, tip)


def temples(y):
    """The side locks: a long one that frames the cheek, longer on one side, and two shorter ones before the ear."""
    for s, drop in ((-1, 0), (1, .16)):
        yield lock([(s * .2, 1.05, .0), (s * .76, .66, .36), (s * .93, .15, .52), (s * .91, (y + drop) * .5, .56), (s * .80, y + drop, .60)], .46, .13, .45)
        yield lock([(s * .2, 1.05, -.05), (s * .78, .66, .14), (s * 1.0, .15, .16), (s * 1.0, -.42 + drop, .16)], .38, .12, .5)


def flicks(tips):
    """Single tips that kick out from the hair's outline: round from the face, the tip's height, how far out, its width."""
    for at, y, out, w in tips:
        back = 8 if at < 180 else -8
        yield lock([on(at - back, .72, .93), on(at - back / 2, .2, .95), on(at, y + .26, 1.0), on(at + back, y, out)], w, .13, .55)


def cap(low):
    """The hair's own mass over the skull, down to `low` behind and to the fringe's roots ahead: the dark between the locks."""
    def f(x, y, z):
        h, a = (y - MID[1]) / R[1], z / R[2]
        line = np.interp(a, [-.42, -.26, .60, .72], [low, -.05, .1, .50])
        return np.maximum(egg(x, MID[1] + (y - MID[1]) * np.where(y > MID[1], 1.035, 1), z, HAIR, -.02), (line - h) * 6)
    p, q = mesh(f, 1.35, ((-13, 13), (-3, 22), (-13, 13)))
    hidden = egg(*p.T, g=-.05) < 0
    q = q[~hidden[q].all(1)]
    u = (p - MID) / R
    return u, q, slope(f, p), np.where(u[:, 1] > .8, .5, 0)


def back(tips, hem=1.0, bulge=.09, taper=.55, lift=1.0):
    """The locks round the back, no two alike: round from the face, half as wide, the tip's height, its drift sideways and
    how far it lies over the ones beside it."""
    for at, half, tip, sway, over in tips:
        yield clump(at, half, tip, sway, bulge, lift + over, hem, taper)


def nape(tips, half=17):
    """The short under-layer that hugs the neck."""
    for at, tip in tips:
        yield clump(at, half, tip, 0, .05, .99, .97, .3, top=-.15, rows=6)


SHORT = [(82, 19, -.44, 6, 0), (113, 20, -.62, 9, .03), (143, 17, -.48, 5, 0), (176, 25, -.74, 12, .045), (214, 20, -.50, -6, .01), (246, 21, -.66, -9, .035), (278, 19, -.44, -5, 0)]
BOB = [(70, 14, -.86, 2, .02), (92, 17, -1.0, 4, .055), (112, 27, -1.03, 8, .05), (150, 20, -.90, 4, .01), (190, 31, -1.06, -9, .06), (228, 19, -.92, -4, .015), (252, 20, -1.03, -8, .05), (271, 15, -.90, -4, .015), (290, 15, -.98, -2, .05)]
LONG = [(82, 19, -.60, 6, 0), (113, 21, -.82, 9, .03), (146, 18, -.58, 5, 0), (182, 27, -.88, -8, .045), (219, 18, -.60, -5, .01), (249, 21, -.80, -9, .035), (278, 19, -.60, -5, 0)]

SHORT_FLICKS = [(104, -.40, 1.13, .40), (252, -.56, 1.14, .42), (148, -.66, 1.16, .40)]
BOB_FLICKS = [(98, -.98, 1.16, .42), (258, -.84, 1.18, .44)]


def fall():
    """Long hair down the back from the hair joint, drawn in to hang between the shoulders."""
    for a, y, w, up in ((103, -1.72, .46, .0), (146, -2.06, .52, .04), (257, -1.78, .46, .0), (214, -1.98, .52, .04), (180, -2.22, .56, .08)):
        x = np.sin(np.radians(a)) * .74
        z = -.96 + .55 * abs(x) ** 2 - up
        yield lock([on(a, .15, .98), (x * 1.05, -.6, z), (x * .86, (y - .6) / 2 - .1, z - .02), (x * .62, y, z + .02)], w, .20, .62, steps=11, sides=8)


KNOT_AT = np.array([0, .56, -1.02])


def tied():
    """Drawn back from the brow, the temples and the nape to the band."""
    to = KNOT_AT + [0, 0, .06]
    for x, y, z in ((-.50, .84, .20), (.50, .84, .20), (-.20, 1.03, .16), (.20, 1.03, .16), (.0, 1.05, .10)):
        yield lock([(x, y, z), (x * .95, min(y + .02, 1.04), -.32), (x * .55, .86, -.76), to], .46, .10, .8, steps=8, sides=8)
    for a, y, w in ((66, .52, .46), (88, .16, .46), (113, -.16, .46), (142, -.46, .46), (180, -.56, .50), (218, -.46, .46), (247, -.16, .46), (272, .16, .46), (294, .52, .46)):
        half = on(a + (180 - a) * .55, y + (to[1] - y) * .5, 1.05)
        yield lock([on(a, y, .98), half, to], w, .13, .8, steps=8, sides=8)


def tail():
    """Out through the band, swelling as it falls, to a few big points."""
    root = KNOT_AT + [0, -.03, -.04]
    for x, y, z, w, up in ((-.30, -.74, -1.30, .44, 0), (.30, -.86, -1.30, .44, 0), (-.13, -1.12, -1.40, .50, .06), (.16, -1.30, -1.42, .50, .08), (.01, -.62, -1.52, .44, .17)):
        yield lock([root + [x * .22, 0, 0], (x * .5, .34, -1.24 - up), (x * 1.15, -.04, -1.42 - up), (x * 1.12, y * .55, -1.44 - up), (x * .62, y, z)],
                   w, .28, .55, (x * 1.6, .25, -1), 12, 8)


KNOT = place(KNOT_AT)
STYLES = {
    "short": (lambda: [cap(-.62), *nape([(118, -.86), (149, -1.0), (180, -.90), (211, -1.0), (242, -.86)]), *back(SHORT, 1.03), *temples(-.92), *flicks(SHORT_FLICKS), *fringe()], None),
    "bob": (lambda: [cap(-.88), *back(BOB, 1.07, .07, .68, 1.03), *temples(-1.12), *flicks(BOB_FLICKS), *fringe()], None),
    "long": (lambda: [cap(-.78), *back(LONG, 1.04), *temples(-1.45), *fringe()], fall),
    "ponytail": (lambda: [cap(-.58), *tied(), *temples(-1.05), *fringe()], tail),
}


def eased(p, n, middle, k):
    """Normals leaned toward a ball's, so the cel light runs in one clean line."""
    return unit(n * (1 - k) + unit((p - middle) / R) * k)


def tresses(locks, length):
    """The hair picture's u is across a lock (its edges the dark seams, 0 the hair's dark inside), its v down from the
    crown; each lock's shine sits higher or lower, so it never makes one even row."""
    shift = np.concatenate([np.full(len(l[0]), JITTER.uniform(-.10, .07) if i else 0) for i, l in enumerate(locks)])
    u, q, n = merge([l[:3] for l in locks])
    p = place(u)
    uv = np.stack([np.concatenate([l[3] for l in locks]), np.clip((1.05 - u[:, 1]) / length + shift, 0.01, .99)], 1)
    return p, q, eased(p, unit(n / R), MID, .45), uv


def parts():
    """(material, region, name, points, quads, normals, uv)."""
    box = ((-12, 12), (-3, 20), (-12, 13))
    p, q = mesh(face, 1.1, box)
    n = eased(p, slope(face, p), MID + [0, .6, -1.5], np.where(p[:, 2] > 0, .85, .3)[:, None])
    # Every style covers the crown and the back.
    at = ((p - MID) / R)[q]
    q = q[~((at[..., 1] > .6) | (at[..., 1] > .05) & (at[..., 2] < .1)).all(1)]
    # The face's picture, straight on; behind the ears its plain skin below the chin, so no eye smears across the jaw.
    u = (p - MID) / R
    uv = np.stack([(1 - u[:, 0]) / 2, (1 - u[:, 1]) / 2], 1)
    uv[p[:, 2] < 0, 1] = .97
    yield "face", "head", "head", p, q, n, uv
    p, q = mesh(ears, .7, box)
    yield "skin", "head", "ears", p, q, slope(ears, p), None
    for style, (still, sway) in STYLES.items():
        yield "hair", "hair", f"{style}-still", *tresses(still(), 2.15)
        if sway:
            p, *rest, uv = tresses(list(sway()), 3.4 if style == "long" else 2.6)
            # Long hair's shine is on the crown alone.
            uv[:, 1] = np.maximum(uv[:, 1], .4) if style == "long" else uv[:, 1]
            yield "hair", "hair", f"{style}-sway", p - PIVOT, *rest, uv
    # The band: a ring round the tail's root.
    tie = lambda x, y, z: np.hypot(np.hypot(x - KNOT[0], y - KNOT[1]) - 1.75, (z - KNOT[2] + .5) * .8) - .85
    p, q = mesh(tie, .75, ((-6, 6), (6, 22), (-17, -5)))
    yield "accent", "hair", "ponytail-tie", p - PIVOT, q, slope(tie, p), None
