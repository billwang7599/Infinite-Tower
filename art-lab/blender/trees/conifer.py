"""Pines and firs: a straight stem, whorls of boughs that sag with their needles and lift at the tip."""
import math

import numpy as np

from mesh import Part, bough, card, limb
from skeleton import unit

UP = np.array([0, 0, 1.0])


def pine(seed, hulls, height=8.5, spread=3.9, base=0.13, whorls=17, per=6, cells=("pine-a", "pine-b"), bark="pine",
         trunk=0.19, tint=(1, 1, 1), taper=0.85, gaps=0.08, lichen=0, moss=0.0, bark_tint=(1, 1, 1), sag=0.42):
    rng = np.random.default_rng(seed)
    full, mid, near, some = Part(), Part(), Part(), Part()
    bend, ph = rng.uniform(0.02, 0.09), rng.uniform(0, 6.28)
    stem = lambda z: np.array([bend * math.sin(z * 0.55 + ph) - bend * math.sin(ph), bend * math.cos(z * 0.45 + ph) - bend * math.cos(ph), z])
    zs = np.concatenate(([-0.3], np.linspace(0, height * 0.985, 13)))
    rad = lambda z: trunk * (1 - max(0, z) / height) ** 0.9 + 0.008
    limb(full, [stem(z) for z in zs], [rad(z) for z in zs], bark, 12, flare=0.3, seed=seed, roots=5, moss=moss, tint=bark_tint)
    limb(mid, [stem(z) for z in zs[[0, 1, 2, 4, 7, 10, 13]]], [rad(z) for z in zs[[0, 1, 2, 4, 7, 10, 13]]], bark, 6, flare=0.3,
         seed=seed, tint=bark_tint, moss=moss)

    def look_for():
        v, warm = rng.uniform(0.84, 1.1), rng.uniform(-0.05, 0.05)
        t = np.array([v * (1 + warm), v, v * (1 - warm)]) * tint

        def look(p, face):
            q = p - stem(p[2])
            wide = spread * 0.5 * max(0, 1 - p[2] / height) ** taper + 0.18
            d = min(1.0, math.hypot(q[0], q[1]) / wide)
            ao = 0.42 + 0.58 * d ** 1.5
            n = unit(0.8 * unit(np.array([q[0], q[1], 0.001])) * min(1, d * 1.6) + 0.42 * UP + 0.4 * face)
            return n, (*np.clip(t * ao, 0, 1), 0.25 + 0.75 * d)

        return look

    turn = rng.uniform(0, 6.28)
    lichens = []
    for w in range(whorls):
        f = (w + 0.2) / whorls
        z0 = height * (base + (0.97 - base) * f ** 0.92)
        turn += 2.4
        n = max(3, round(per * (1 - 0.35 * f)))
        for k in range(n):
            if rng.random() < gaps and f < 0.8:
                continue
            a = turn + 2 * math.pi * (k + rng.uniform(-0.2, 0.2)) / n
            z = z0 + rng.uniform(-0.12, 0.12) * height / whorls * 2
            out = np.array([math.cos(a), math.sin(a), 0])
            length = (spread * 0.5 * max(0, 1 - z / height) ** taper + 0.2) * rng.uniform(0.82, 1.14)
            # Old low boughs sag, young high ones reach up.
            rise = 0.75 * f ** 1.6 - 0.12
            path = []
            for q in np.linspace(0, 1, 5):
                y = length * (rise * q - sag * (1 - 0.75 * f) * q ** 1.5 + 0.3 * sag * q ** 4)
                path.append(stem(z) + out * length * q * (1 - 0.06 * q) + UP * y)
            path = np.array(path)
            thick = rad(z) * 0.32 + 0.006
            if f < 0.75:
                limb(full, path[:4], np.linspace(thick, thick * 0.35, 4), bark, 4, tint=[0.7 * t for t in bark_tint], seed=k, sway=0.4)
            cell = cells[int(rng.integers(len(cells)))]
            width = length * rng.uniform(0.86, 1.08) if length > 1 else length * 1.1
            look = look_for()
            bough(near, path[[0, 1, 2, 3, 4]], width, cell, look, fold=0.55)
            # A second, steeper layer hangs under it, so it's full from the side as well.
            low = path[[0, 2, 4]] - UP * np.array([[0.02], [0.05], [0.0]]) * length
            bough(near, low, width * 0.95, cell, look, fold=1.12)
            if (k + w) % 2 == 0 or f > 0.8:
                bough(some, path[[0, 2, 4]], width * 1.5, cell, look, fold=0.85)
            if lichen and f < 0.55 and rng.random() < lichen:
                lichens.append(path[int(rng.integers(2, 4))])
    # The leader, straight up.
    for part, turns in ((near, 3), (some, 2)):
        for k in range(turns):
            a = turn + math.pi * k / turns
            top = stem(height * 0.86)
            card(part, top, UP, np.array([math.cos(a), math.sin(a), 0]), height * 0.17, height * 0.085, hulls["pine-b"], "pine-b", look_for(),
                 bulge=0, center=False)
    hang_lichen(rng, near, lichens, hulls)
    hang_lichen(rng, some, lichens[::2], hulls, 1.4)
    return {"bark-full": full, "bark-mid": mid, "leaves-full": near, "leaves-mid": some}


def hang_lichen(rng, part, at, hulls, grow=1.0, size=(0.7, 1.4)):
    for p in at:
        a, long_ = rng.uniform(0, 6.28), rng.uniform(*size)
        v = rng.uniform(0.75, 1.0)
        look = lambda q, face: (unit(face * 0.5 + UP * 0.5), (v, v, v, 0.9))
        card(part, p + UP * 0.05, -UP, np.array([math.cos(a), math.sin(a), 0]), long_, long_ * 0.8 * grow, hulls["lichen"], "lichen",
             look, bulge=0, center=False)
