"""Paints the trees' bark, joins it and the leaf cells into the two pictures the game loads.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/trees/pictures.py -- \
        <cells_dir> <out_dir>

Bark is one height map a kind, wrapping round and up: its colour is the height's (pale ridges, dark cracks) and its
relief a normal map made from it. Leaves' colours are spread out past their edges, so no mip draws a pale rim.
Writes PNGs; the script in this folder's README line turns them into WebP.
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cells import ATLAS, BARK_PX, BARKS, CELL_PX, COLUMNS, ROWS  # noqa: E402

W, H = BARK_PX[0] // len(BARKS), BARK_PX[1]
rng = np.random.default_rng(4)


def noise(fx, fy, seed):
    """Smooth noise in 0..1 that wraps: fx cells round, fy up."""
    g = np.random.default_rng(seed).random((fy, fx))
    y, x = np.meshgrid(np.arange(H) / H * fy, np.arange(W) / W * fx, indexing="ij")
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
    ty, tx = y - y0, x - x0
    ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
    at = lambda a, b: g[a % fy, b % fx]
    return (at(y0, x0) * (1 - tx) + at(y0, x0 + 1) * tx) * (1 - ty) + (at(y0 + 1, x0) * (1 - tx) + at(y0 + 1, x0 + 1) * tx) * ty


def cracked(nx, ny, seed, bend, jitter=0.9):
    """Plates round scattered middles: the distance to the crack between the two nearest (0 at it), and which plate."""
    r = np.random.default_rng(seed)
    y, x = np.meshgrid(np.arange(H) / H * ny, np.arange(W) / W * nx, indexing="ij")
    x, y = x + bend[0], y + bend[1]
    best, next_, who = np.full((H, W), 9.0), np.full((H, W), 9.0), np.zeros((H, W))
    px, py, pid = r.random((ny, nx)) * jitter, r.random((ny, nx)) * jitter, r.random((ny, nx))
    cx, cy = np.floor(x).astype(int), np.floor(y).astype(int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            i, j = cy + dy, cx + dx
            d = np.hypot(x - j - px[i % ny, j % nx], y - i - py[i % ny, j % nx])
            near = d < best
            next_ = np.where(near, best, np.minimum(next_, d))
            who = np.where(near, pid[i % ny, j % nx], who)
            best = np.minimum(best, d)
    return next_ - best, who


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(t, *hexes):
    c = np.array([[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)] for h in hexes])
    t = np.clip(t, 0, 1) * (len(c) - 1)
    i = np.minimum(t.astype(int), len(c) - 2)
    f = (t - i)[..., None]
    return c[i] * (1 - f) + c[i + 1] * f


def oak():
    bend = (1.1 * (noise(4, 6, 1) - 0.5) + 0.5 * (noise(9, 14, 2) - 0.5), 1.2 * (noise(5, 5, 3) - 0.5))
    gap, who = cracked(9, 5, 5, bend)
    ridge = step(0.02, 0.42, gap) ** 0.7
    fine = noise(40, 26, 7) * 0.6 + noise(90, 40, 8) * 0.4
    h = ridge * (0.72 + 0.28 * who) - 0.22 * (1 - fine) * ridge
    # Hardly any moss: only a breath of green low in the cracks' lips.
    c = ramp(0.08 + 0.72 * h + 0.2 * (noise(6, 5, 9) - 0.5), "#33271f", "#5b4636", "#7e6550", "#a18a72")
    return h, c


def pine():
    bend = (0.9 * (noise(5, 8, 11) - 0.5), 0.7 * (noise(6, 9, 12) - 0.5))
    gap, who = cracked(7, 9, 15, bend)
    plate = step(0.01, 0.3, gap)
    layers = np.floor(3 * noise(18, 22, 17) + who) / 4
    h = plate * (0.55 + 0.45 * layers) - 0.12 * noise(70, 60, 18)
    c = ramp(0.1 + 0.75 * h + 0.35 * (who - 0.5) * plate, "#2f2320", "#583f34", "#805d49", "#a07f68")
    return h, c


def birch():
    paper = 0.5 + 0.25 * noise(5, 9, 21) + 0.15 * noise(3, 60, 22) + 0.1 * noise(50, 90, 23)
    r = np.random.default_rng(24)
    y, x = np.meshgrid(np.arange(H), np.arange(W), indexing="ij")
    dark = np.zeros((H, W))
    for _ in range(120):
        cx, cy, half, thick = r.random() * W, r.random() * H, r.uniform(5, 34), r.uniform(0.9, 2.6)
        dx = np.abs((x - cx + W / 2) % W - W / 2)
        dy = np.abs((y - cy + H / 2) % H - H / 2)
        dark = np.maximum(dark, step(1.2, 0.6, np.hypot(dx / half, dy / thick)) * r.uniform(0.5, 1))
    for _ in range(7):
        cx, cy, size = r.random() * W, r.random() * H, r.uniform(9, 26)
        dx = np.abs((x - cx + W / 2) % W - W / 2) + 12 * (noise(12, 24, 25) - 0.5)
        dy = np.abs((y - cy + H / 2) % H - H / 2) + 12 * (noise(20, 20, 26) - 0.5)
        dark = np.maximum(dark, step(1.25, 0.7, np.abs(dx) / (size * 1.7) + np.abs(dy) / size))
    h = 0.75 * paper + 0.1 - 0.4 * dark
    c = ramp(paper, "#b9a88e", "#d9ccb4", "#efe7d6") * (1 - dark[..., None]) + np.array([0.17, 0.14, 0.13]) * dark[..., None]
    return h, c


def dead():
    bend = 0.35 * (noise(3, 3, 31) - 0.5) + 0.12 * (noise(8, 7, 32) - 0.5)
    y, x = np.meshgrid(np.arange(H) / H, np.arange(W) / W, indexing="ij")
    grain = np.zeros((H, W))
    for k, (f, up, a) in enumerate(((16, 3, 0.5), (34, 4, 0.3), (72, 6, 0.2))):
        g = np.random.default_rng(33 + k).random((up, f))
        u = (x + bend) * f
        v = y * up
        u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int)
        tu, tv = u - u0, v - v0
        tv = tv * tv * (3 - 2 * tv)
        at = lambda b, q: g[b % up, q % f]
        grain += a * ((at(v0, u0) * (1 - tu) + at(v0, u0 + 1) * tu) * (1 - tv) + (at(v0 + 1, u0) * (1 - tu) + at(v0 + 1, u0 + 1) * tu) * tv)
    split = step(0.36, 0.24, grain)
    h = grain - 0.45 * split
    c = ramp(0.05 + 0.95 * h + 0.15 * (noise(5, 4, 39) - 0.5), "#322a26", "#6b5f54", "#948676", "#b8ab99")
    return h, c


def relief(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack((-dx, -dy, np.ones_like(h)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save(path, rgb, alpha=None):
    """`rgb`: rows from the bottom, as Blender keeps them."""
    h, w = rgb.shape[:2]
    img = bpy.data.images.new("out", w, h, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    if alpha is not None:
        px[..., 3] = alpha
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw, img.file_format = path, "PNG"
    img.save()


def load(path):
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    px = np.empty(len(img.pixels), dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(img.size[1], img.size[0], 4)


def bled(rgb, alpha):
    """The leaves' colours spread over the empty ground round them (halving, then filling from the halves)."""
    known = (alpha > 0.5).astype(np.float32)[..., None]
    levels = [(rgb * known, known)]
    while levels[-1][0].shape[0] > 1:
        c, k = levels[-1]
        s = lambda a: a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]
        levels.append((s(c), s(k)))
    fill = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for c, k in reversed(levels[:-1]):
        up = np.repeat(np.repeat(fill, 2, 0), 2, 1)
        fill = np.where(k > 0, c / np.maximum(k, 1e-6), up)
    return fill


def main():
    cells, out = sys.argv[sys.argv.index("--") + 1:][:2]
    os.makedirs(out, exist_ok=True)
    made = {"oak": oak, "pine": pine, "birch": birch, "dead": dead}
    strength = {"oak": 3.2, "pine": 2.8, "birch": 1.6, "dead": 3.4}
    color, normal = [], []
    for name in BARKS:
        h, c = made[name]()
        color.append(c)
        normal.append(relief(h, strength[name]))
    save(os.path.join(out, "tree-bark.png"), np.hstack(color))
    save(os.path.join(out, "tree-bark-relief.png"), np.hstack(normal))

    leaves, alpha = np.zeros((ROWS * CELL_PX, COLUMNS * CELL_PX, 3)), np.zeros((ROWS * CELL_PX, COLUMNS * CELL_PX))
    for name, (c, r) in ATLAS.items():
        px = load(os.path.join(cells, f"{name}.png"))
        y, x = (ROWS - 1 - r) * CELL_PX, c * CELL_PX
        leaves[y:y + CELL_PX, x:x + CELL_PX] = bled(px[..., :3], px[..., 3])
        alpha[y:y + CELL_PX, x:x + CELL_PX] = px[..., 3]
    save(os.path.join(out, "tree-leaves.png"), leaves, alpha)


if "--import" not in sys.argv:
    main()
