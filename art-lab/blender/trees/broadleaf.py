"""Broad-leaved trees: a crown of a few great lobes, the limbs that fill it, and leaf clusters over them."""
import math

import numpy as np

from mesh import Part, card, limb
from skeleton import Skeleton, unit

UP = np.array([0, 0, 1.0])


class Crown:
    """Overlapping rounded lobes: where leaves may be, how deep a point lies inside, and which way is out."""

    def __init__(self, lobes):
        self.at = np.array([l[0] for l in lobes], dtype=float)
        self.size = np.array([l[1] for l in lobes], dtype=float)
        self.middle = self.at.mean(0) - np.array([0, 0, 0.25 * self.size[:, 2].mean()])
        self.low = (self.at[:, 2] - self.size[:, 2]).min()
        self.high = (self.at[:, 2] + self.size[:, 2]).max()

    def depth(self, p):
        """0 in a lobe's heart, 1 at the crown's face, over 1 outside it."""
        return np.linalg.norm((p - self.at) / self.size, axis=1).min()

    def points(self, rng, count):
        """Spread through the lobes, thickest near their faces."""
        out = []
        weight = self.size.prod(1) ** (2 / 3)
        for i in rng.choice(len(self.at), count, p=weight / weight.sum()):
            out.append(self.at[i] + unit(rng.normal(size=3)) * rng.uniform(0.25, 1.0) ** 0.45 * self.size[i])
        return np.array(out)

    def out(self, p):
        """Rounded by lobe and as a whole, a little to the sky: how the crown takes the light."""
        i = np.linalg.norm((p - self.at) / self.size, axis=1).argmin()
        lobe, whole = unit((p - self.at[i]) / self.size[i] ** 2), unit(p - self.middle)
        return unit(0.62 * lobe + 0.5 * whole + 0.16 * UP)


def lobes_for(rng, height, spread, base, count, squash=0.72, lean=(0, 0)):
    """A crown from `base` to `height`, `spread` across: a ring of lobes low, fewer above, none the same."""
    lobes, tall = [], height - base
    big = spread * 0.29
    for k in range(count):
        a = 2 * math.pi * (k / count + rng.uniform(-0.06, 0.06))
        r = spread * 0.5 - big * rng.uniform(0.75, 1.0)
        s = big * rng.uniform(0.75, 1.15)
        z = base + s * squash + tall * rng.uniform(0.0, 0.3)
        lobes.append(((math.cos(a) * r, math.sin(a) * r, z), (s, s, s * squash)))
    for k in range(max(2, count - 2)):
        a = 2 * math.pi * (k / max(2, count - 2) + rng.uniform(-0.1, 0.1)) + 0.6
        s = big * rng.uniform(0.75, 1.05)
        r = spread * rng.uniform(0.08, 0.24)
        lobes.append(((math.cos(a) * r, math.sin(a) * r, height - s * squash - tall * rng.uniform(0.0, 0.28)), (s, s, s * squash)))
    lobes.append(((0, 0, base + tall * 0.5), (big * 1.1, big * 1.1, big * squash * 1.2)))
    return Crown([((x + lean[0] * z, y + lean[1] * z, z), s) for (x, y, z), s in lobes])


def leaf_look(crown, rng, cell_tint=(1, 1, 1), dark=0.42):
    """What a card's corners take: the crown's own roundness, dark inside it and under it, each cluster its own green."""
    v, warm = rng.uniform(0.86, 1.08), rng.uniform(-0.05, 0.05)
    tint = np.array([v * (1 + warm), v, v * (1 - warm)]) * cell_tint

    def look(p, face):
        d = min(1.0, crown.depth(p))
        low = (p[2] - crown.low) / max(0.1, crown.high - crown.low)
        ao = dark + (1 - dark) * d ** 2.4
        ao *= 0.74 + 0.26 * min(1, max(0, low) * 1.7)
        n = unit(0.86 * crown.out(p) + 0.2 * face)
        sway = 0.35 + 0.65 * min(1, d)
        return n, (*np.clip(tint * ao, 0, 1), sway)

    return look


def grow(rng, crown, trunk_top, step=0.3, points=620, trunk_bend=0.10):
    s = Skeleton()
    foot, n = np.array([0, 0, -0.35]), max(3, int(trunk_top / step) + 1)
    drift, at, i = rng.normal(0, trunk_bend, 2), foot, s.add(foot, -1)
    for k in range(n):
        drift = drift * 0.85 + rng.normal(0, trunk_bend, 2)
        at = at + np.array([*(drift * step), (trunk_top + 0.35) / n])
        i = s.add(at, i)
    s.grow(crown.points(rng, points), step, reach=3.2, near=0.5, rng=rng)
    return s


def bark_parts(s, crown, bark, trunk_r, full_least, mid_least, tint, seed, flare, tip=0.012, moss=0.0):
    r, kids = s.radii(tip)
    r *= trunk_r / r[min(3, len(r) - 1)]
    at = np.array(s.at)
    dark = lambda p: 0.55 + 0.45 * min(1.0, crown.depth(p)) ** 2 if p[2] > crown.low else 1.0
    full, mid = Part(), Part()
    for k, run in enumerate(s.limbs(r, kids)):
        path, radii = at[run], np.maximum(r[run], 0.008)
        if k:
            # A limb leaves its bearer from inside it, no thicker than itself.
            radii[0] = radii[1] * 1.15
        thick = radii[1] if len(run) > 1 else radii[0]
        keep = lambda least: len([x for x in radii if x > least * 0.6])
        opts = dict(tint=tint, seed=seed + k, shade=dark, sway=0.0 if k == 0 else 0.25, moss=moss if k < 6 else 0)
        if thick > full_least and keep(full_least) > 1:
            n = keep(full_least)
            limb(full, path[:n], radii[:n], bark, 14, flare=flare if k == 0 else 0, **opts)
        if thick > mid_least and keep(mid_least) > 1:
            n = keep(mid_least)
            pick = sorted(set(list(range(0, n, 2)) + [n - 1])) if n > 3 else list(range(n))
            limb(mid, path[:n][pick], radii[:n][pick], bark, 7, flare=flare if k == 0 else 0, **opts)
    return full, mid, r, kids


def clusters(rng, s, crown, r, kids, twig, count):
    """Where leaves grow: on the thin wood, mostly at its tips, spread so no part of the crown is bare."""
    at = np.array(s.at)
    thin = [i for i in range(1, len(at)) if r[i] < twig and crown.depth(at[i]) > 0.38]
    rng.shuffle(thin)
    thin.sort(key=lambda i: len(kids[i]) > 0)
    chosen, taken = [], np.zeros((0, 3))
    for gap in (0.62, 0.5, 0.4, 0.3, 0.2, 0.1):
        for i in thin:
            if len(chosen) >= count:
                break
            if len(taken) and np.linalg.norm(taken - at[i], axis=1).min() < gap:
                continue
            chosen.append(i)
            taken = np.vstack((taken, at[i]))
    return [(at[i], unit(at[i] - at[s.parent[i]])) for i in chosen]


def leaves(rng, sites, crown, cells, hulls, size, center, share=1.0, grow_by=1.0, tint=(1, 1, 1), hanging=False, dark=0.42):
    part = Part()
    for k, (p, way) in enumerate(sites):
        if share < 1 and (k * share) % 1 >= share:
            continue
        cell = cells[int(rng.integers(len(cells)))]
        length = size * rng.uniform(0.85, 1.2) * grow_by
        out = crown.out(p)
        if hanging:
            up = unit(np.array([0, 0, -1.0]) + 0.35 * rng.normal(size=3) * 0.6 + 0.35 * out * np.array([1, 1, 0]))
            face = unit(out * np.array([1, 1, 0.1]) + 0.75 * rng.normal(size=3))
            foot = p + UP * 0.12
        else:
            # Most turn their broad side out, as leaves do to the light; the rest reach out past the crown's edge.
            edge = k % 5 < 2
            jitter = unit(rng.normal(size=3))
            face = unit(np.cross(way + 0.6 * jitter, out)) if edge else unit(out + 0.62 * jitter)
            up = unit(out + 0.5 * way + 0.25 * jitter + 0.1 * UP) if edge else unit(way + 0.5 * jitter + 0.25 * UP)
            foot = p - up * length * (0.12 if edge else 0.36)
        card(part, foot, up, face, length, length, hulls[cell], cell, leaf_look(crown, rng, tint, dark), center=center)
    return part


def broadleaf(seed, hulls, height=6.6, spread=5.6, base=2.3, lobes=6, trunk=0.24, cells=("oak-a", "oak-b"), bark="oak",
              count=300, size=1.3, squash=0.74, tint=(1, 1, 1), bark_tint=(1, 1, 1), hanging=False, lean=(0, 0), flare=0.36,
              step=0.3, moss=0.0, twig=0.034, trunk_top=None, mid_share=0.34, mid_grow=1.5):
    rng = np.random.default_rng(seed)
    crown = lobes_for(rng, height, spread, base, lobes, squash, lean)
    s = grow(rng, crown, trunk_top or base * 0.8, step)
    full, mid, r, kids = bark_parts(s, crown, bark, trunk, 0.016, 0.045, bark_tint, seed, flare, moss=moss)
    sites = clusters(rng, s, crown, r, kids, twig, count)
    look = dict(tint=tint, hanging=hanging)
    return {
        "bark-full": full, "bark-mid": mid,
        "leaves-full": leaves(rng, sites, crown, cells, hulls, size, True, **look),
        "leaves-mid": leaves(rng, sites, crown, cells, hulls, size, False, mid_share, mid_grow, **look),
    }
