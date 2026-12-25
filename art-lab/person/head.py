"""The head and the four hair styles, rigid on the head joint (a `sway` part on the hair joint), in the head joint's own
pixels (the game draws the head at 0.56). Laid out on the unit head of person/head.ts: +z the face, +y the crown."""
import numpy as np
from fields import ellipsoid, grid, merge, mesh, nets, onto, outward, prof, slope, smin, ss, unit

R, MID = np.array([9.7, 9.5, 9.4]), np.array([0, 8.5, 0])
place = lambda u: np.asarray(u, float) * R + MID
YS = [-1.0, -.95, -.86, -.72, -.55, -.35, -.1, .15, .4, .65, .85, .97, 1.0]
# Widest at the temples, then a soft slant to a round chin; from the side the brow leads and the chin sits a little back.
SKULL_X = [.10, .20, .325, .455, .60, .745, .85, .905, .90, .79, .56, .27, .05]
SKULL_AHEAD = [.60, .70, .765, .805, .825, .84, .86, .895, .87, .74, .50, .20, .0]
SKULL_BACK = [-.55, -.42, -.22, .02, .30, .55, .78, .92, .95, .86, .62, .28, .05]
# Hair keeps close to the skull, rounds the crown off and draws in to the nape.
HAIR_YS = [-1.0, -.86, -.72, -.55, -.35, -.1, .15, .4, .62, .82, .98, 1.07, 1.10]
HAIR_X = [.50, .57, .66, .77, .87, .935, .955, .935, .845, .67, .43, .20, .05]
HAIR_AHEAD = [.70, .82, .85, .86, .87, .89, .91, .895, .82, .65, .42, .20, .05]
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
    return smin(egg(x, y, z, square=square), ellipsoid(x, y, z, place((0, -.36, .845)), (1.0, 1.2, 1.0)), 1.4)


def ears(x, y, z):
    ax = np.abs(x)
    d = ellipsoid(ax, y, z, place((.885, -.16, -.06)), (1.0, 2.0, 1.4))
    return np.maximum(d, -ellipsoid(ax, y, z, place((.985, -.14, .0)), (.55, 1.3, .8)))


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


def over(theta, y, lift):
    """On the hair at heights y, theta round from the face (0) by the right (90) to the back (180)."""
    th, y = np.broadcast_arrays(np.radians(theta), y)
    s, c = np.sin(th), np.cos(th)
    r = lift / np.hypot(s / prof(y, HAIR_YS, HAIR_X), c / np.where(c > 0, prof(y, HAIR_YS, HAIR_AHEAD), prof(y, HAIR_YS, HAIR_BACK)))
    return np.stack([s * r, y, c * r], -1)


def on(theta, y, lift=1.02):
    return over(theta, np.array(float(y)), lift)


CROWN = [1.09, 1.07, .99, .86, .66]


def clump(at, half, tip, notch=.3, peak=0.0, sway=0.0, bulge=.09, lift=1.0, hem=1.0, gap=.12, thick=.10, top=1.09, rows=10):
    """A big lock from the crown down the head at `at` degrees round, `half` of them wide each way: rounded across, its
    edges tucked under its neighbours', `sway` degrees along. It ends blunt: the hem dips to `tip` at `peak` across
    (-1 to 1) and is `notch` higher at its edges, drawn in by `gap` of its width. `hem`: × out there."""
    a, t = np.linspace(-1, 1, 7), np.linspace(0, 1, rows)[:, None]
    low = tip + notch * np.where(a < peak, (peak - a) / (1 + peak), (a - peak) / (1 - peak)) ** 1.25
    # Closer rows over the crown, so its outline is round.
    y = top - (top - low) * t
    if top > 1:
        k = np.arange(rows)[:, None]
        y = np.where(k < len(CROWN), np.interp(k, range(len(CROWN)), CROWN), CROWN[-1] - (CROWN[-1] - low) * (k - len(CROWN) + 1) / (rows - len(CROWN)))
    round_ = np.interp(y, [.55, .95], [1, .15])
    far = 1 + (lift - 1) * round_ + (hem - 1) * ss(.35, 1, t)
    # The locks all meet in one point at the crown.
    far = far * np.where((t == 0) & (top > 1), .1, 1)
    th = at + sway * t ** 1.5 + a * half * (1 - gap * ss(.55, 1, t))
    # Near the crown the edges sink in, or their ink would speckle the smooth top.
    outer = over(th, y, far * (1 - .15 * (1 - round_) * np.abs(a) ** 4) + bulge * round_ * (1 - np.abs(a) ** 2.4))
    under = over(th, y, far - (thick * round_ + .15 * (1 - round_)) * (1 - .8 * t ** 6))[:, [5, 1]]
    out = np.concatenate([outer, under], 1)
    out[..., 2] -= .10 * np.interp(out[..., 1], [.75, 1.08], [0, 1])
    p, q, n = grid(out, close_u=True)
    n = n * np.sign((n * (p * [1, .5, 1])).reshape(rows, 9, 3)[:, 1:6].sum())
    return *outward((p, q, n)), np.tile(np.concatenate([(a + 1) / 2, [1, 0]]), rows)


# Round from the face, half as wide, the tip's height, the notch, where the tip is across, its drift, over its neighbours,
# drawn in at the hem: one mass of broad blunt locks down to the lashes, open in two narrow gaps.
FRINGE = [(-62, 19, -.34, .24, .3, -4, .0, .10), (-36, 17, -.13, .17, .45, -4, .035, .12), (-16, 12, -.04, .13, -.3, -2, .01, .08),
          (2, 13, -.31, .33, .2, -2, .055, .26), (21, 12, -.07, .13, -.4, 2, .01, .06), (40, 16, -.17, .20, .2, 4, .045, .16), (64, 18, -.32, .24, -.3, 4, .015, .10)]


def fringe():
    for at, half, tip, notch, peak, sway, over_, gap in FRINGE:
        yield clump(at, half, tip, notch, peak, sway, .07, 1.0 + over_, 1.0, gap)


def temples(y):
    """The side locks: a long one that frames the cheek, longer on one side, and two shorter ones before the ear."""
    for s, drop in ((-1, 0), (1, .16)):
        yield lock([(s * .46, .78, .2), (s * .80, .52, .36), (s * .93, .15, .52), (s * .91, (y + drop) * .5, .56), (s * .80, y + drop, .60)], .42, .13, .78)
        yield lock([(s * .48, .78, .08), (s * .85, .52, .14), (s * .97, .15, .16), (s * .97, -.42 + drop, .16)], .38, .12, .78)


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


def back(tips, hem=1.0, bulge=.09, lift=1.0, notch=.24):
    """The locks round the back, no two alike: round from the face, half as wide, the tip's height, its drift sideways and
    how far it lies over the ones beside it."""
    for i, (at, half, tip, sway, over_) in enumerate(tips):
        yield clump(at, half, tip, notch, (-.45, .3, 0, .5)[i % 4], sway, bulge, lift + over_, hem)


def nape(tips, half=17):
    """The short under-layer that hugs the neck."""
    for at, tip in tips:
        yield clump(at, half, tip, .35, 0, 0, .05, .99, .97, .3, top=-.15, rows=5)


SHORT = [(82, 19, -.44, 6, 0), (113, 20, -.62, 9, .03), (143, 17, -.48, 5, 0), (176, 25, -.74, 12, .045), (214, 20, -.50, -6, .01), (246, 21, -.66, -9, .035), (278, 19, -.44, -5, 0)]
BOB = [(70, 14, -.84, 2, .0), (92, 17, -1.0, 3, .02), (116, 20, -1.10, 5, .05), (145, 19, -.94, 4, .01), (171, 20, -1.12, 5, .06), (201, 20, -.96, -4, .015), (227, 19, -1.10, -6, .055), (253, 19, -.92, -4, .01), (272, 15, -1.02, -3, .025), (290, 15, -.88, -2, .0)]
LONG = [(82, 19, -.60, 6, 0), (113, 21, -.82, 9, .03), (146, 18, -.58, 5, 0), (182, 27, -.88, -8, .045), (219, 18, -.60, -5, .01), (249, 21, -.80, -9, .035), (278, 19, -.60, -5, 0)]

SHORT_FLICKS = [(104, -.40, 1.13, .40), (252, -.56, 1.14, .42), (148, -.66, 1.16, .40)]
BOB_FLICKS = [(98, -.98, 1.16, .42), (258, -.84, 1.18, .44)]


def fall():
    """Long hair down the back from the hair joint, drawn in to hang between the shoulders."""
    for a, y, w, up in ((103, -1.72, .46, .0), (146, -2.06, .52, .04), (257, -1.78, .46, .0), (214, -1.98, .52, .04), (180, -2.22, .56, .08)):
        x = np.sin(np.radians(a)) * .74
        z = -.96 + .55 * abs(x) ** 2 - up
        # Out of the crown's own locks, closest at the sides, so the head keeps its width.
        yield lock([on(a, .80, .86), on(a, .30, .86 - .13 * np.cos(np.radians(a)) + up * .5), (x * 1.05, -.6, z), (x * .86, (y - .6) / 2 - .1, z - .02), (x * .62, y, z + .02)], w, .20, .8, steps=12, sides=7)


KNOT_AT = np.array([0, .56, -1.02])


def tied():
    """Drawn back from the brow, the temples and the nape to the band; with no shine, which would run along them in whiskers."""
    to = KNOT_AT + [0, 0, .06]
    for x, y, z in ((-.50, .84, .20), (.50, .84, .20), (-.20, 1.03, .16), (.20, 1.03, .16), (.0, 1.05, .10)):
        yield *lock([(x, y, z), (x * .95, min(y + .02, 1.04), -.32), (x * .55, .86, -.76), to], .46, .10, .8, steps=7, sides=5), 0
    for a, y, w in ((66, .52, .46), (88, .16, .46), (113, -.16, .46), (142, -.46, .46), (180, -.56, .50), (218, -.46, .46), (247, -.16, .46), (272, .16, .46), (294, .52, .46)):
        half = on(a + (180 - a) * .55, y + (to[1] - y) * .5, 1.05)
        yield *lock([on(a, y, .98), half, to], w, .13, .8, steps=7, sides=6), 0


def tail():
    """Out through the band, swelling as it falls, to a few big points."""
    root = KNOT_AT + [0, -.03, -.04]
    for x, y, z, w, up in ((-.30, -.74, -1.30, .44, 0), (.30, -.86, -1.30, .44, 0), (-.13, -1.12, -1.40, .50, .06), (.16, -1.30, -1.42, .50, .08), (.01, -.62, -1.52, .44, .17)):
        yield lock([root + [x * .22, 0, 0], (x * .5, .34, -1.24 - up), (x * 1.15, -.04, -1.42 - up), (x * 1.12, y * .55, -1.44 - up), (x * .62, y, z)],
                   w, .28, .55, (x * 1.6, .25, -1), 11, 7)


KNOT = place(KNOT_AT)
STYLES = {
    "short": (lambda: [cap(-.62), *nape([(118, -.86), (149, -1.0), (180, -.90), (211, -1.0), (242, -.86)]), *back(SHORT, 1.03), *temples(-.80), *flicks(SHORT_FLICKS), *fringe()], None),
    "bob": (lambda: [cap(-.88), *back(BOB, 1.03, .10, 1.0, .24), *temples(-1.12), *flicks(BOB_FLICKS), *fringe()], None),
    "long": (lambda: [cap(-.78), *back(LONG, 1.04), *temples(-1.45), *fringe()], fall),
    "ponytail": (lambda: [cap(-.58), *tied(), *temples(-1.05), *fringe()], tail),
}


def eased(p, n, middle, k):
    """Normals leaned toward a ball's, so the cel light runs in one clean line."""
    return unit(n * (1 - k) + unit((p - middle) / R) * k)


STRIPS = 4


def strip_of(u, i):
    """Which strip of the hair picture a lock wears: the shine is broken up, most of it ahead on the right."""
    x, y, z = u.mean(0)
    if z < 0:
        return (0, 2, 3)[i % 3]
    return (1, 3)[i % 2] if x > .05 else (2, 0)[i % 2]


def tresses(locks, length):
    """The hair picture's u is one of its strips, across a lock (a strip's far left: the hair's dark inside), its v down from
    the crown; each lock's shine sits higher or lower, so it never makes one even row."""
    across, shift = [], []
    for i, l in enumerate(locks):
        k = 0 if not i else l[4] if len(l) > 4 else strip_of(l[0], i)
        across.append((k + (np.clip(l[3], .04, .96) if i else l[3])) / STRIPS)
        shift.append(np.full(len(l[0]), JITTER.uniform(-.06, .05) if i else 0))
    u, q, n = merge([l[:3] for l in locks])
    p = place(u)
    uv = np.stack([np.concatenate(across), np.clip((1.05 - u[:, 1]) / length + np.concatenate(shift), 0.01, .99)], 1)
    return p, q, eased(p, unit(n / R), MID, .45), uv


def finer(f):
    """The face's surface, its cells closer round the nose, mouth and chin, so the profile runs smooth."""
    steps = lambda *runs: np.concatenate([np.arange(a, b - 1e-6, d) for a, b, d in runs])
    axes = steps((-11, -2.2, 1.1), (-2.2, 2.2, .63), (2.2, 12, 1.1)), steps((-2.6, 7.4, .72), (7.4, 21, 1.36)), steps((-11.2, 6.4, 1.6), (6.4, 11, .92))
    p, q = nets(f(*np.meshgrid(*axes, indexing="ij")))
    return onto(f, np.stack([np.interp(p[:, i], range(len(a)), a) for i, a in enumerate(axes)], 1), 5), q


def parts():
    """(material, region, name, points, quads, normals, uv)."""
    box = ((-12, 12), (-3, 20), (-12, 13))
    p, q = finer(face)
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
    # The band: a solid barrel the tail comes out of.
    tie = lambda x, y, z: smin(np.hypot(x - KNOT[0], y - KNOT[1]) - 1.9, np.abs(z - KNOT[2] + .2) - .95, -.5)
    p, q = mesh(tie, .75, ((-6, 6), (6, 22), (-17, -5)))
    yield "accent", "hair", "ponytail-tie", p - PIVOT, q, slope(tie, p), None
