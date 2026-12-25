"""Shapes in numpy alone: distance fields meshed into quads, and surfaces laid out as grids. Units: the skeleton's
sprite pixels (person/skeleton.ts), +x the person's right, +y up, +z ahead."""
import numpy as np


def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def prof(y, ys, vs):
    """A smooth profile through points (monotone between them)."""
    ys, vs = np.array(ys, float), np.array(vs, float)
    d = np.diff(vs) / np.diff(ys)
    m = np.zeros(len(ys))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(ys) - 1):
        m[i] = 0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])
    y = np.clip(y, ys[0], ys[-1])
    i = np.clip(np.searchsorted(ys, y, "right") - 1, 0, len(ys) - 2)
    h = ys[i + 1] - ys[i]
    t = (y - ys[i]) / h
    return ((2 * t**3 - 3 * t**2 + 1) * vs[i] + (t**3 - 2 * t**2 + t) * h * m[i]
            + (3 * t**2 - 2 * t**3) * vs[i + 1] + (t**3 - t**2) * h * m[i + 1])


def column(x, z, wx, wz, cz=0.0, n=2.3):
    k = (np.abs(x / wx) ** n + np.abs((z - cz) / wz) ** n) ** (1 / n)
    return (k - 1) * np.minimum(wx, wz)


def capsule(x, y, z, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2) - (ra + (rb - ra) * t)


def ellipsoid(x, y, z, c, r):
    k = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
    return (k - 1) * min(r)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def slope(f, p, e=0.16):
    """The field's outward normal at each point."""
    x, y, z = p.T
    return unit(np.stack([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], 1))


def onto(f, p, steps=3):
    """Points moved onto the field's surface."""
    for _ in range(steps):
        p = p - slope(f, p, 0.05) * f(*p.T)[:, None].clip(-0.15, 0.15)
    return p


def nets(d):
    """Surface nets: one vertex a cell the surface crosses, quads across every crossed edge."""
    s = d < 0
    nx, ny, nz = d.shape
    acc, cnt = np.zeros((nx - 1, ny - 1, nz - 1, 3)), np.zeros((nx - 1, ny - 1, nz - 1))
    corner = lambda a, c: a[c[0]:nx - 1 + c[0], c[1]:ny - 1 + c[1], c[2]:nz - 1 + c[2]]
    for c in [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]:
        for ax in range(3):
            if c[ax]:
                continue
            e = list(c)
            e[ax] = 1
            a, b = corner(d, c), corner(d, e)
            x = (a < 0) != (b < 0)
            t = np.where(x, a / np.where(x, a - b, 1), 0)
            for q in range(3):
                acc[..., q] += np.where(x, c[q] + (t if q == ax else 0), 0)
            cnt += x
    on = cnt > 0
    ids = np.full(on.shape, -1)
    ids[on] = np.arange(on.sum())
    pts = np.argwhere(on) + acc[on] / cnt[on][:, None]
    quads = []
    for ax in range(3):
        o1, o2 = [(1, 2), (2, 0), (0, 1)][ax]
        a, b = np.take(s, range(d.shape[ax] - 1), ax), np.take(s, range(1, d.shape[ax]), ax)
        for flip, m in ((False, a & ~b), (True, ~a & b)):
            v = np.argwhere(m)
            v = v[(v[:, o1] > 0) & (v[:, o2] > 0) & (v[:, o1] < d.shape[o1] - 1) & (v[:, o2] < d.shape[o2] - 1)]

            def cell(i, j):
                w = v.copy()
                w[:, o1] -= i
                w[:, o2] -= j
                return ids[w[:, 0], w[:, 1], w[:, 2]]
            r = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1)
            quads.append(r[:, ::-1] if flip else r)
    return pts, np.concatenate(quads)


def mesh(f, voxel, box=((-26, 26), (-1, 46), (-9.5, 9.5))):
    """The field's surface as points and quads, found first with a coarse look."""
    ax = [np.arange(lo, hi, 1.0) for lo, hi in box]
    near = np.argwhere(f(*np.meshgrid(*ax, indexing="ij")) < 1.3)
    box = [(ax[i][near[:, i].min()] - 1.2, ax[i][near[:, i].max()] + 1.2) for i in range(3)]
    pts, quads = nets(f(*np.meshgrid(*[np.arange(lo, hi, voxel) for lo, hi in box], indexing="ij")))
    return onto(f, pts * voxel + np.array([b[0] for b in box])), quads


def grid(p, close_u=False, close_v=False):
    """Quads and smooth normals over points laid out [v][u]."""
    nv, nu, _ = p.shape
    idx = np.arange(nv * nu).reshape(nv, nu)
    r = lambda a, k, ax, close: np.roll(a, -k, ax) if close else a.take(np.clip(np.arange(a.shape[ax]) + k, 0, a.shape[ax] - 1), ax)
    du, dv = r(p, 1, 1, close_u) - r(p, -1, 1, close_u), r(p, 1, 0, close_v) - r(p, -1, 0, close_v)
    n = unit(np.cross(du, dv))
    vs, us = range(nv if close_v else nv - 1), range(nu if close_u else nu - 1)
    q = np.array([[idx[v, u], idx[v, (u + 1) % nu], idx[(v + 1) % nv, (u + 1) % nu], idx[(v + 1) % nv, u]] for v in vs for u in us])
    return p.reshape(-1, 3), q, n.reshape(-1, 3)


def tube(path, r, sides=6, close=False, flat=None):
    """A round cord along a path; `flat` (normals along it) lays it as a band, `r` = (half width, half thickness)."""
    p = np.asarray(path, float)
    t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0) if close else np.gradient(p, axis=0))
    if flat is None:
        n = np.tile([0.0, 0.0, 1.0], (len(p), 1))
        n[np.abs(t[:, 2]) > 0.9] = [0, 1, 0]
    else:
        n = np.asarray(flat, float)
    n = unit(n - (n * t).sum(1, keepdims=True) * t)
    s = np.cross(t, n)
    rw, rt = (r, r) if np.isscalar(r) else r
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False) + (np.pi / sides if flat is not None else 0)
    ring = s[:, None] * (rw * np.cos(a))[None, :, None] + n[:, None] * (rt * np.sin(a))[None, :, None]
    if flat is not None:
        ring /= np.cos(np.pi / sides)
    q, f, _ = grid(p[:, None] + ring, close_u=True, close_v=close)
    out = s[:, None] * (np.cos(a) / rw)[None, :, None] + n[:, None] * (np.sin(a) / rt)[None, :, None]
    return q, f, unit(out).reshape(-1, 3)


def outward(part):
    """Faces turned the way their normals point (counter-clockwise from outside)."""
    p, q, n = part
    face = np.cross(p[q[:, 1]] - p[q[:, 0]], p[q[:, 2]] - p[q[:, 0]])
    wrong = (face * n[q].sum(1)).sum(1) < 0
    q = q.copy()
    q[wrong] = q[wrong][:, ::-1]
    return p, q, n


def merge(parts):
    p, q, n, k = [], [], [], 0
    for a, b, c in parts:
        p.append(a)
        q.append(np.asarray(b) + k)
        n.append(c)
        k += len(a)
    return np.concatenate(p), np.concatenate(q), np.concatenate(n)
