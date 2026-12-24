"""The trees' two kinds of surface: tapering limbs in bark, and cards of leaves whose normals round the crown."""
import math

import numpy as np

from cells import bark_uv, leaf_uv
from skeleton import unit


class Part:
    def __init__(self):
        self.p, self.n, self.uv, self.c, self.i = [], [], [], [], []

    def vertex(self, p, n, uv, c):
        self.p.append(p)
        self.n.append(n)
        self.uv.append(uv)
        self.c.append(c)
        return len(self.p) - 1

    def data(self):
        return {"positions": np.array(self.p), "normals": np.array(self.n), "uvs": np.array(self.uv),
                "colors": np.array(self.c), "indices": np.array(self.i, dtype=np.int64)}

    def __len__(self):
        return len(self.i) // 3


def sides_for(radius, most):
    return int(max(3, min(most, round(3 + radius * 34))))


def limb(part, path, radii, bark, most_sides=14, tint=(1, 1, 1), flare=0.0, roots=5, seed=0, shade=None, sway=0.0, cap=False,
         moss=0.0):
    """A tube along `path`. `flare`: how far roots spread from its foot; `shade(point)`: 0 dark to 1; `moss`: how green
    its upper side is."""
    path, radii = np.asarray(path, dtype=float), np.asarray(radii, dtype=float)
    sides = sides_for(radii.max(), most_sides)
    rnd = np.random.default_rng(seed)
    phase, spin = rnd.uniform(0, 6.28), rnd.uniform(0, 1)
    way = unit(np.gradient(path, axis=0))
    ref = np.array([1.0, 0, 0]) if abs(way[0][0]) < 0.8 else np.array([0, 1.0, 0])
    u = unit(np.cross(way[0], ref))
    up = 0.0
    first = len(part.p)
    around = max(2 * math.pi * radii.max(), 0.5)
    for k, (p, r) in enumerate(zip(path, radii)):
        if k:
            up += np.linalg.norm(p - path[k - 1])
        u = unit(u - way[k] * np.dot(u, way[k]))
        v = np.cross(way[k], u)
        for s in range(sides + 1):
            a = 2 * math.pi * s / sides
            out = u * math.cos(a) + v * math.sin(a)
            rr = r * (1 + 0.05 * math.sin(3 * a + phase + up * 1.7))
            n = out
            if flare > 0:
                f = max(0.0, 1 - max(p[2], 0) / (flare * 1.5)) ** 2.4
                lobe = (0.5 + 0.5 * math.cos(roots * a + phase)) ** 1.8
                rr += flare * f * (0.22 + 0.95 * lobe)
                n = unit(out + np.array([0, 0, 0.9 * f]) - (u * -math.sin(a) + v * math.cos(a)) * (-0.5 * f * math.sin(roots * a + phase)))
            at = p + out * rr
            dark = 1.0 if shade is None else shade(at)
            # Dark where it meets the ground.
            dark *= 0.62 + 0.38 * min(1, max(0, at[2]) / 0.5)
            green = moss * max(0.0, 0.45 + 0.55 * n[2] + 0.35 * math.sin(3.1 * at[0] + phase) * math.sin(2.3 * at[2] + 2 * phase))
            c = [dark * (t * (1 - green) + g * green) for t, g in zip(tint, (0.62, 0.86, 0.42))]
            part.vertex(at, n, bark_uv(bark, s / sides, spin + up / (around * 2)), (*c, sway * min(1, k / max(1, len(path) - 1))))
    row = sides + 1
    for k in range(len(path) - 1):
        for s in range(sides):
            a, b = first + k * row + s, first + (k + 1) * row + s
            part.i += [a, a + 1, b + 1, a, b + 1, b]
    if cap:
        end = first + (len(path) - 1) * row
        mid = part.vertex(path[-1] - way[-1] * radii[-1] * 0.25, way[-1], bark_uv(bark, 0.5, 0.5), (*[0.85 * t for t in tint], 0))
        for s in range(sides):
            part.i += [end + s, end + s + 1, mid]


def card(part, foot, up, face, length, width, hull, cell, look, bulge=0.12, center=True):
    """One leaf cluster: `foot` where it joins its twig, grown `up`, turned to `face`, cut close round what's painted
    (`hull`, points in the cell). `look(point, face)`: its normal and colour there. `bulge`: its middle toward the eye."""
    up = unit(np.asarray(up, dtype=float))
    side = unit(np.cross(up, face))
    face = np.cross(side, up)
    at = lambda x, y, z=0.0: foot + side * ((x - 0.5) * width) + up * (y * length) + face * z * length
    cx, cy = np.mean(hull, axis=0)
    ring = []
    for x, y in hull:
        p = at(x, y, -bulge * 0.5)
        n, c = look(p, face)
        ring.append(part.vertex(p, n, leaf_uv(cell, x, y), c))
    if center:
        p = at(cx, cy, bulge)
        n, c = look(p, face)
        mid = part.vertex(p, n, leaf_uv(cell, cx, cy), c)
        for k in range(len(ring)):
            part.i += [mid, ring[k], ring[(k + 1) % len(ring)]]
    else:
        for k in range(1, len(ring) - 1):
            part.i += [ring[0], ring[k], ring[k + 1]]


def bough(part, path, width, cell, look, fold=0.5, hang=(0, 0, -1.0), across=2, x_range=(0.0, 1.0)):
    """Needles along a branch: a strip folded over it like a roof, its two sides hanging by `fold`."""
    path = np.asarray(path, dtype=float)
    way = unit(np.gradient(path, axis=0))
    along = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))))
    along /= along[-1]
    hang = np.asarray(hang, dtype=float)
    rows = []
    for p, w, y in zip(path, way, along):
        side = unit(np.cross(w, hang))
        drop = unit(np.cross(side, w))
        drop = drop if np.dot(drop, hang) > 0 else -drop
        row = []
        for s in range(across + 1):
            x = s / across
            k = (x - 0.5) * 2
            q = p + side * (k * width / 2 * math.cos(fold)) + drop * (abs(k) * width / 2 * math.sin(fold))
            n, c = look(q, -drop)
            row.append(part.vertex(q, n, leaf_uv(cell, x_range[0] + x * (x_range[1] - x_range[0]), y), c))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for s in range(across):
            part.i += [a[s], b[s], b[s + 1], a[s], b[s + 1], a[s + 1]]


def hull_of(alpha, corners=6, turn=0.0):
    """The tightest `corners`-sided shape round a cell's painted pixels (rows from the bottom), as points 0..1."""
    h, w = alpha.shape
    y, x = np.nonzero(alpha > 0.3)
    pts = np.stack(((x + 0.5) / w, (y + 0.5) / h), 1)
    a = turn + np.arange(corners) / corners * 2 * math.pi
    ways = np.stack((np.cos(a), np.sin(a)), 1)
    far = (pts @ ways.T).max(0) + 0.004
    out = []
    for k in range(corners):
        j = (k + 1) % corners
        out.append(np.linalg.solve(np.stack((ways[k], ways[j])), np.array([far[k], far[j]])))
    return np.clip(np.array(out), 0, 1)
