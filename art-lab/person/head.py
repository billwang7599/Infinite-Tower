"""The head and the four hair styles, rigid on the head joint (a `sway` part on the hair joint), in the head joint's own
pixels (the game draws the head at 0.56). Laid out on the unit head of person/head.ts: +z the face, +y the crown."""
import numpy as np
from fields import ellipsoid, grid, merge, mesh, nets, onto, outward, prof, slope, smin, ss, unit

R, MID = np.array([9.7, 9.5, 9.4]), np.array([0, 8.5, 0])
place = lambda u: np.asarray(u, float) * R + MID
YS = [-1.0, -.95, -.86, -.72, -.55, -.35, -.1, .15, .4, .65, .85, .97, 1.0]
# Widest at the temples, then a soft slant to a round chin; from the side the brow leads and the chin sits a little back.
SKULL_X = [.12, .23, .36, .495, .635, .76, .835, .87, .865, .77, .55, .27, .05]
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
    d = ellipsoid(ax, y, z, place((.86, -.16, -.06)), (1.0, 2.0, 1.4))
    return np.maximum(d, -ellipsoid(ax, y, z, place((.96, -.14, .0)), (.55, 1.3, .8)))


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


CROWN = [1.09, 1.075, 1.03, .955, .85, .70]


def shell(locks, start, lift=1.045, low=5, tuck=False):
    """The hair's mass, one unbroken surface from the crown down: locks laid over each other each took an outline, which came
    through its neighbours in dots. Each lock, going round to the right from `start` degrees: where it ends, the height of the
    slit there, its blunt hem's height at both corners, half the slit's width, its sway and how far it stands out at the hem.
    `tuck`: the shell stops there, its ends sunk under what's beside them."""
    th, hem, sway, out, bump, ends, was = [], [], [], [], [], [0], (start, *(locks[-1][i] for i in (1, 4)))
    for end, slit, left, right, half, turn, stand in locks:
        a, b = was[0] + was[2], end - half
        th += [was[0], a, (a + b) / 2, b]
        hem += [was[1], left, (left + right) / 2 - .03, right]
        sway += [np.nan, turn, turn, turn]
        out += [np.nan, stand, stand, stand]
        bump += [0, .75, 1, .75]
        ends.append(len(th))
        was = (end, slit, half)
    n = len(th)
    th, hem, bump = np.append(th, th[0] + 360 if not tuck else was[0]), np.append(hem, hem[0]), np.append(bump, 0)
    # At a slit, halfway between its two locks.
    sway, out = (np.array([np.nanmean([v[(i - 1) % n], v[(i + 1) % n]]) if np.isnan(v[i % n]) else v[i % n] for i in range(n + 1)]) for v in (sway, out))
    rows = len(CROWN) + low
    k = np.arange(rows)[:, None]
    y = np.where(k < len(CROWN), np.interp(k, range(len(CROWN)), CROWN), CROWN[-1] - (CROWN[-1] - hem) * (k - len(CROWN) + 1) / low)
    t = (CROWN[0] - y) / (CROWN[0] - hem)
    body = ss(.95, .6, y)
    far = 1 + (lift - 1) * (1 if tuck else body) + .03 * bump * ss(.75, .2, y) + out * ss(.25, -.75, y)
    if tuck:
        # Up on the head its whole last lock dives under, so no step's left there to draw a line.
        e = np.minimum(np.arange(n + 1), n - np.arange(n + 1))
        far = far - np.where(e == 0, .14, np.interp(e, [1, 2, 3, 4], [.075, .05, .02, 0]) * ss(.40, .62, y))
    outer = over(th + sway * t ** 1.5, y, np.where(k == 0, .1, far))
    y = np.stack([hem + .03, hem + .30])
    under = over(th + sway * np.array([[.98], [.6]]), y, np.stack([far[-1] - .05, far[-1] - .13]))
    p = np.concatenate([outer, under])
    p[..., 2] -= .10 * np.interp(p[..., 1], [.75, 1.08], [0, 1])
    if not tuck:
        p[:, -1] = p[:, 0]
    p, _, m = grid(p)
    p, m = p.reshape(-1, n + 1, 3), m.reshape(-1, n + 1, 3)
    if not tuck:
        m[:, 0] = m[:, -1] = unit(m[:, 0] + m[:, -1])
    m = m * np.sign((m[:rows] * (p[:rows] * [1, .5, 1])).sum())
    # The crown's point has no slope of its own.
    m[0] = unit(m[1].mean(0))
    for i, j in zip(ends, ends[1:]):
        a, own = th[i:j + 1], slice(i, j + 1)
        q = grid(p[:, own])[1]
        yield *outward((p[:, own].reshape(-1, 3), q, m[:, own].reshape(-1, 3))), np.tile((a - a[0]) / (a[-1] - a[0]), rows + 2)


# Round from the left temple: (ends at, the slit's top, the hem's two corners, half the slit, sway, standing out). Blunt
# uneven locks swept off a parting, skin showing in three narrow slits.
FRINGE = [(-28, .19, -.16, -.06, 2.2, -4, 0), (-10, .06, -.02, -.13, 1.4, -5, .01), (8, .22, -.17, -.34, 2.1, -5, .025),
          (27, .17, -.02, -.13, 2.0, 3, .0), (44, .05, -.03, -.14, 1.5, 4, .01)]


def sides(left, right):
    """What hangs at the temples: a long lock and a shorter one that frame the cheek, then the hair lifts off the ear."""
    # (left: from the ear to the fringe; right: from the fringe to the ear)
    return ([(300, -.05, left + .36, left + .28, 1.6, 0, .03), (314, .0, left + .16, left, 1.8, 0, .05)],
            [(61, -.05, right, right + .15, 1.6, 0, .05), (75, .0, right + .18, right + .26, 2.2, 0, .03)])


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


# Behind, from the right ear round to the left one, the same way.
SHORT = [(103, -.10, -.08, -.14, 2, 0, 0), (121, -.46, -.50, -.72, 3, 5, .02), (142, -.58, -.92, -.76, 3, 5, .0), (166, -.70, -.88, -1.06, 3.5, 6, .03), (190, -.76, -1.12, -.94, 3, 3, .0),
         (213, -.70, -.90, -1.08, 3, -5, .03), (237, -.56, -.92, -.74, 3, -6, .0), (257, -.10, -.70, -.50, 3, -5, .02), (285, .0, -.14, -.08, 2, 0, 0)]
BOB = [(94, -.70, -.92, -1.00, 2, 2, .06), (117, -.80, -1.06, -.98, 2.5, 4, .10), (141, -.74, -.94, -1.08, 2.5, 4, .06), (168, -.84, -1.14, -1.04, 3, 4, .10), (194, -.80, -1.00, -1.10, 2.5, -2, .06),
       (219, -.76, -1.12, -.98, 2.5, -5, .10), (243, -.80, -.96, -1.06, 2.5, -5, .06), (266, -.70, -1.02, -.90, 2.5, -3, .10), (285, -.55, -.86, -.80, 2, 0, .06)]
LONG = [(100, -.40, -.66, -.74, 2, 4, .02), (125, -.50, -.82, -.90, 3, 6, .04), (152, -.52, -.74, -.66, 3, 5, .0), (180, -.60, -.90, -1.0, 3.5, 5, .04), (208, -.56, -.82, -.72, 3, -5, .0), (235, -.50, -.88, -.80, 3, -6, .04), (260, -.40, -.76, -.66, 2, -4, .02), (285, -.3, -.60, -.56, 2, 0, .0)]

SHORT_FLICKS = [(114, -.30, 1.21, .42), (248, -.46, 1.19, .42), (148, -.66, 1.16, .40)]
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
    """Drawn back to the band from the brow, the temples and the nape: one surface too, its strands running to the knot; with
    no shine, which would run along them in whiskers."""
    # The hairline, round from the brow by the right ear and the nape: on the hair at an angle and height, a slit's worth lower
    # between the locks.
    line = [(0, 1.02), (38, .84), (62, .50), (84, .06), (103, -.12), (124, -.36), (150, -.62), (180, -.70), (210, -.62), (236, -.36), (257, -.12), (276, .06), (298, .50), (322, .84), (360, 1.02)]
    n, step = 3 * (len(line) - 1), np.linspace(0, 1, 8)[:, None, None]
    a, y = (prof(np.arange(n + 1) / 3, range(len(line)), [l[i] for l in line]) for i in (0, 1))
    root = over(a, y, 1.0)
    root[..., 2] -= .10 * np.interp(y, [.75, 1.08], [0, 1])
    ray = root * (1 - step) + (KNOT_AT + [0, 0, .06]) * step
    # Laid back on the hair: straight lines to the knot would cut through the head.
    middle = np.array([0, .12, -.05])
    d = unit(ray - middle)
    far = np.full(d.shape[:2], .5)
    for _ in range(40):
        q = middle + d * far[..., None]
        far -= .5 * (egg(q[..., 0] * R[0], q[..., 1] * R[1] + MID[1], q[..., 2] * R[2], HAIR) / R[0])
    ridge = np.abs(np.sin(np.arange(n + 1) * np.pi / 3))[None] * np.sin(np.pi * step[..., 0]) ** 1.5
    p = middle + d * (far + .022 * ridge)[..., None]
    p = np.concatenate([(middle + (p[:1] - middle) * .88), p])
    p[:, -1] = p[:, 0]
    rows = len(p)
    p, _, m = grid(p)
    p, m = p.reshape(rows, n + 1, 3), m.reshape(rows, n + 1, 3)
    m[:, 0] = m[:, -1] = unit(m[:, 0] + m[:, -1])
    m = m * np.sign((m * (p - middle)).sum())
    for i in range(0, n, 3):
        own = slice(i, i + 4)
        yield *outward((p[:, own].reshape(-1, 3), grid(p[:, own])[1], m[:, own].reshape(-1, 3))), np.tile(np.linspace(0, 1, 4), rows), 0


def tail():
    """Out through the band, swelling as it falls, to a few big points."""
    root = KNOT_AT + [0, -.03, -.04]
    for x, y, z, w, up in ((-.30, -.74, -1.30, .44, 0), (.30, -.86, -1.30, .44, 0), (-.13, -1.12, -1.40, .50, .06), (.16, -1.30, -1.42, .50, .08), (.01, -.62, -1.52, .44, .17)):
        yield lock([root + [x * .22, 0, 0], (x * .5, .34, -1.24 - up), (x * 1.15, -.04, -1.42 - up), (x * 1.12, y * .55, -1.44 - up), (x * .62, y, z)],
                   w, .28, .55, (x * 1.6, .25, -1), 11, 7)


KNOT = place(KNOT_AT)
CUTS = {"short": (sides(-.62, -.50), SHORT, -.62), "bob": (sides(-1.02, -.90), BOB, -.88), "long": (sides(-1.30, -1.16), LONG, -.78)}


def cut(style):
    (left, right), behind, low = CUTS[style]
    return [cap(low), *shell([*FRINGE, *right, *behind, *left], -46)]


STYLES = {
    "short": (lambda: [*cut("short"), *flicks(SHORT_FLICKS)], None),
    "bob": (lambda: [*cut("bob"), *flicks(BOB_FLICKS)], None),
    "long": (lambda: cut("long"), fall),
    "ponytail": (lambda: [cap(-.58), *tied(), *shell([(-46, *sides(-.92, -.78)[0][1][1:]), *FRINGE, sides(-.92, -.78)[1][0]], -62, tuck=True)], tail),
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


def calm(p, n):
    """The face's normals: one way all over its front, so the light's edge never crosses the nose or mouth however the head
    tips; it turns with the cheek, and under the jaw."""
    x, y, z = ((p - MID) / R).T
    side = np.sign(x) * (.25 * np.abs(x) + 1.5 * ss(.34, .84, np.abs(x)))
    want = unit(np.stack([side, .42 - 1.7 * ss(-.80, -.99, y - .35 * x ** 2) + .3 * ss(.2, .8, y), np.ones(len(p))], 1))
    k = (ss(-.05, .30, z) * ss(0, .4, (want * n).sum(1)))[:, None] * .95
    return unit(eased(p, n, MID, .3) * (1 - k) + want * k)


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
    n = calm(p, slope(face, p))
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
