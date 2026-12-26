"""Paints the trees' leaf clusters: real little leaves and needles modelled on twigs, rendered flat into one atlas.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/trees/leaf_atlas.py -- <out_dir>

Writes `<out_dir>/<cell>.png`, one square a cell (ATLAS in cells.py says where each goes; pack.py joins them). Each
leaf is lit a little by how it lies, darker the deeper it hangs, so a cluster has depth before the game lights it.
Every cluster grows from the middle of its cell's foot, upward.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cells import CELL_PX  # noqa: E402
from palette import tone  # noqa: E402

LIGHT = Vector((-0.35, 0.75, 0.6)).normalized()


class Cluster:
    """Faces in a unit square (x -0.5..0.5, y 0..1), z toward the eye, each with its own flat colour."""

    def __init__(self, seed):
        self.rand = random.Random(seed)
        self.verts, self.faces, self.colors = [], [], []

    def face(self, points, color):
        first = len(self.verts)
        self.verts += [tuple(p) for p in points]
        self.faces.append(tuple(range(first, first + len(points))))
        self.colors.append(color)

    def leaf(self, at, turn, tilt, roll, size, outline, ramp, base=0.0):
        """A leaf in two halves folded along its rib, so each side takes the light its own way."""
        m = (Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(tilt, 4, "X")
             @ Matrix.Rotation(roll, 4, "Y"))
        t = base + self.rand.uniform(-0.28, 0.28) + 0.55 * at[2] / 0.12
        for side in (-1, 1):
            pts = [m @ Vector((side * x * size, y * size, abs(x) * size * 0.45)) for x, y in outline]
            n = (pts[2] - pts[0]).cross(pts[1] - pts[0]).normalized()
            if n.z < 0:
                n = -n
            lit = 0.75 * (n.dot(LIGHT) - 0.55)
            self.face(pts, tone(ramp, t + lit))
        rib = 0.022 * size
        tip = outline[-1][1]
        self.face([m @ Vector((x, y * size, 0.012 * size)) for x, y in
                   ((-rib, 0), (rib, 0), (rib * 0.3, tip * 0.9), (-rib * 0.3, tip * 0.9))], tone(ramp, t + 0.55))

    def stem(self, a, b, wa, wb, ramp="twig", t=0.0):
        a, b = Vector(a), Vector(b)
        side = Vector((-(b - a).y, (b - a).x, 0)).normalized()
        for k, dt in ((-1, -0.3), (1, 0.35)):
            self.face([a, a + side * wa * k, b + side * wb * k, b], tone(ramp, t + dt))

    def object(self):
        me = bpy.data.meshes.new("cluster")
        me.from_pydata(self.verts, [], self.faces)
        col = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        k = 0
        for f, c in zip(self.faces, self.colors):
            for _ in f:
                col.data[k].color = (*c, 1)
                k += 1
        obj = bpy.data.objects.new("cluster", me)
        bpy.context.scene.collection.objects.link(obj)
        return obj


# Half outlines, foot to tip: x out from the rib, y along it.
OAK = ((0, 0), (0.07, 0.06), (0.2, 0.16), (0.15, 0.27), (0.29, 0.4), (0.2, 0.51), (0.3, 0.64), (0.18, 0.75), (0.17, 0.88), (0, 1.0))
OVAL = ((0, 0), (0.16, 0.14), (0.27, 0.34), (0.26, 0.54), (0.15, 0.78), (0, 1.0))
BIRCH = ((0, 0), (0.24, 0.16), (0.32, 0.32), (0.22, 0.56), (0.1, 0.8), (0, 1.0))
MAPLE = ((0, 0), (0.14, 0.1), (0.4, 0.12), (0.3, 0.3), (0.5, 0.52), (0.26, 0.54), (0.2, 0.76), (0, 1.0))


def spray(c, outline, ramp, size, twigs, per_twig, reach=0.46, base=0.0, droop=0.0):
    """Leafy twigs fanning from the foot of the cell round its middle: dense inside, ragged at the rim."""
    r = c.rand
    foot, hub = Vector((0, 0.0, -0.1)), Vector((r.uniform(-0.03, 0.03), 0.34, -0.06))
    c.stem(foot, hub, 0.013, 0.01)
    for k in range(twigs):
        a = math.radians(-150 + 300 * (k + r.uniform(0.2, 0.8)) / twigs)
        length = reach * r.uniform(0.62, 1.0) * (1.0 - 0.18 * abs(a) / math.pi)
        start = foot.lerp(hub, r.uniform(0.75, 1.0))
        way = Vector((math.sin(a), math.cos(a), 0))
        z = r.uniform(-0.08, 0.08)
        end = hub + way * length + Vector((0, -droop * length, z))
        c.stem(start, end, 0.007, 0.003)
        for i in range(per_twig):
            f = 0.12 + 0.88 * (i + r.uniform(0, 0.6)) / per_twig
            at = start.lerp(end, min(f, 1)) + Vector((r.uniform(-0.03, 0.03), r.uniform(-0.03, 0.03), r.uniform(-0.03, 0.05)))
            side = -1 if i % 2 else 1
            turn = -a + side * r.uniform(0.35, 1.15) if f < 0.92 else -a + r.uniform(-0.3, 0.3)
            s = size * r.uniform(0.75, 1.15)
            out = at + Vector((-math.sin(turn), math.cos(turn), 0)) * s
            if abs(out.x) > 0.485 or not 0.015 < out.y < 0.985:
                continue
            c.leaf(at, turn, r.uniform(-0.7, 0.5), r.uniform(-0.6, 0.6), s, outline, ramp, base)


def birch(c):
    """Fine twigs hanging from the top of the cell (it's drawn upside down on the tree: the foot is where it hangs)."""
    r = c.rand
    for k in range(13):
        x0, x1 = r.uniform(-0.05, 0.05), -0.42 + 0.84 * (k + r.uniform(0.1, 0.9)) / 13
        length = r.uniform(0.62, 0.97)
        z = r.uniform(-0.08, 0.08)
        pts = [Vector((x0 + (x1 - x0) * min(1, 1.9 * f) ** 0.8, f * length, z)) for f in [i / 8 for i in range(9)]]
        for a, b in zip(pts, pts[1:]):
            c.stem(a, b, 0.004, 0.003)
        n = 22
        for i in range(n):
            f = 0.12 + 0.88 * i / (n - 1)
            j = min(7, int(f * 8))
            at = pts[j].lerp(pts[j + 1], f * 8 - j) + Vector((0, 0, r.uniform(-0.03, 0.04)))
            turn = (-1 if i % 2 else 1) * r.uniform(0.3, 1.2)
            s = 0.08 * r.uniform(0.75, 1.15)
            out = at + Vector((-math.sin(turn), math.cos(turn), 0)) * s
            if abs(out.x) < 0.485 and 0.01 < out.y < 0.985:
                c.leaf(at, turn, r.uniform(-0.6, 0.5), r.uniform(-0.6, 0.6), s, BIRCH, "birch")


def needles(c, a, b, length, per, ramp, t):
    """Needles both sides of a twig, leaning to its tip."""
    r = c.rand
    way = (b - a).normalized()
    side = Vector((-way.y, way.x, 0))
    n = max(4, int((b - a).length * per))
    for i in range(n):
        at = a.lerp(b, i / n)
        for k in (-1, 1):
            lean = r.uniform(0.35, 0.95)
            tip = at + (way * lean + side * k).normalized() * length * r.uniform(0.75, 1.15)
            tip.z += r.uniform(-0.02, 0.05)
            if abs(tip.x) > 0.49 or not 0.005 < tip.y < 0.995:
                continue
            w = way * 0.0038
            c.face([at - w, at + w, tip], tone(ramp, t + r.uniform(-0.35, 0.35) + (0.25 if k < 0 else -0.05)))


def pine(c, side_twigs=10, spread=0.46, ramp="pine", length=0.05):
    """A bough from above: a stem with side twigs, shorter to the tip, each furred with needles, its new growth pale."""
    r = c.rand
    tip = Vector((r.uniform(-0.02, 0.02), 0.95, 0.02))
    foot = Vector((0, 0, 0))
    c.stem(foot, tip, 0.012, 0.004)
    twigs = []
    for i in range(side_twigs):
        f = 0.06 + 0.86 * (i + r.uniform(-0.15, 0.15)) / side_twigs
        for k in (-1, 1):
            at = foot.lerp(tip, max(0.03, f + 0.03 * k))
            reach = spread * (1 - f) ** 0.62 * r.uniform(0.8, 1.05) * min(1, 0.55 + 2.2 * f)
            a = math.radians(r.uniform(46, 62))
            end = at + Vector((k * math.sin(a), math.cos(a), 0)) * reach / max(0.75, math.sin(a))
            end.z = r.uniform(-0.05, 0.05)
            end.x = max(-0.47, min(0.47, end.x))
            twigs.append((at, end))
    for at, end in twigs:
        c.stem(at, end, 0.006, 0.003)
        # Twigs off the twigs, or a bough reads as a comb.
        way = end - at
        for j in range(3):
            f = 0.25 + 0.24 * j
            s = at.lerp(end, f)
            for k in (-1, 1):
                w = Matrix.Rotation(k * 0.75, 3, "Z") @ way
                e = s + w * (0.34 * (1 - f * 0.6))
                if abs(e.x) < 0.47:
                    needles(c, s, e, length * 0.85, 95, ramp, -0.15 + 0.3 * f)
        needles(c, at, at.lerp(end, 0.7), length, 100, ramp, -0.2)
        needles(c, at.lerp(end, 0.7), end, length, 110, ramp, 0.4)
    needles(c, foot, tip, length, 110, ramp, -0.05)


def cypress(c):
    """Upright feathery sprays, scale leaves close on their twigs."""
    r = c.rand
    for k in range(13):
        a = math.radians(-34 + 68 * (k + r.uniform(0.2, 0.8)) / 13)
        length = r.uniform(0.6, 0.98) * (1 - 0.25 * abs(a))
        z = r.uniform(-0.1, 0.1)
        a0, prev = Vector((r.uniform(-0.05, 0.05), 0, z)), None
        for i in range(8):
            f = (i + 1) / 8
            at = a0 + Vector((math.sin(a) * length * f ** 1.25, length * f, 0))
            if prev is not None or i == 0:
                start = prev or a0
                needles(c, start, at, 0.045 * (1.15 - 0.6 * f), 130, "cypress", -0.35 + 0.8 * f + z * 2)
                if i in (1, 2, 3, 4, 5):
                    for s in (-1, 1):
                        e = at + Vector((s * 0.07, 0.11, 0)) * r.uniform(0.7, 1.1)
                        if abs(e.x) < 0.46 and e.y < 0.97:
                            needles(c, at, e, 0.032, 150, "cypress", -0.1 + 0.6 * f + z * 2)
            prev = at


def lichen(c):
    """Beard lichen hanging in strands: left half of the cell. Bare forked twigs: the right half."""
    r = c.rand
    for k in range(34):
        x = -0.46 + 0.42 * (k + r.uniform(0, 1)) / 34
        length = r.uniform(0.3, 0.97) * (1 - 1.7 * abs(x + 0.25))
        z, prev, s = r.uniform(-0.05, 0.05), Vector((x, 0, 0)), r.uniform(0, 6)
        for i in range(10):
            f = (i + 1) / 10
            at = Vector((min(-0.02, max(-0.49, x + 0.02 * math.sin(s + f * 7))), length * f, z))
            c.stem(prev, at, 0.0085 * (1.15 - f), 0.0085 * (1.05 - f), "lichen", r.uniform(-0.4, 0.5))
            if r.random() < 0.7:
                e = at + Vector((r.choice((-1, 1)) * r.uniform(0.01, 0.03), r.uniform(0.02, 0.05), 0))
                if -0.49 < e.x < -0.01 and e.y < 0.98:
                    c.stem(at, e, 0.0045, 0.002, "lichen", r.uniform(-0.2, 0.6))
            prev = at

    def fork(at, a, length, w, depth):
        end = at + Vector((math.sin(a), math.cos(a), 0)) * length
        end.x = max(0.02, min(0.48, end.x))
        end.y = min(end.y, 0.98)
        c.stem(at, end, w, w * 0.6, "deadtwig", r.uniform(-0.3, 0.4))
        if depth == 0:
            return
        for k in (-1, 1):
            fork(at.lerp(end, r.uniform(0.6, 1.0)), a + k * r.uniform(0.25, 0.7), length * r.uniform(0.6, 0.85), w * 0.62, depth - 1)
        fork(end, a + r.uniform(-0.2, 0.2), length * 0.75, w * 0.7, depth - 1)

    fork(Vector((0.25, 0, 0)), 0.03, 0.27, 0.011, 4)


def make(name):
    c = Cluster({"oak-a": 3, "oak-b": 5, "autumn": 7, "birch": 9, "pine-a": 11, "pine-b": 13, "cypress": 15, "lichen": 17}[name])
    if name == "oak-a":
        spray(c, OAK, "oak", 0.125, 21, 12, reach=0.5)
    elif name == "oak-b":
        spray(c, OVAL, "oak", 0.105, 23, 13, reach=0.5, base=-0.05)
    elif name == "autumn":
        spray(c, MAPLE, "autumn", 0.12, 21, 12, reach=0.5)
    elif name == "birch":
        birch(c)
    elif name == "pine-a":
        pine(c)
    elif name == "pine-b":
        pine(c, 8, 0.36, length=0.06)
    elif name == "cypress":
        cypress(c)
    else:
        lichen(c)
    return c.object()


def render(path):
    s = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale = "ORTHO", 1.0
    cam.location = (0, 0.5, 5)
    s.collection.objects.link(cam)
    s.camera = cam
    m = bpy.data.materials.new("flat")
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    attr, emit, out = n.new("ShaderNodeVertexColor"), n.new("ShaderNodeEmission"), n.new("ShaderNodeOutputMaterial")
    attr.layer_name = "Col"
    m.node_tree.links.new(attr.outputs["Color"], emit.inputs["Color"])
    m.node_tree.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    bpy.data.objects["cluster"].data.materials.append(m)
    s.render.engine = "CYCLES"
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = "CPU", 24, False
    s.render.film_transparent = True
    # The colours are sRGB numbers already: written out as they are.
    s.view_settings.view_transform = "Raw"
    s.render.resolution_x = s.render.resolution_y = CELL_PX
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    out = sys.argv[sys.argv.index("--") + 1]
    os.makedirs(out, exist_ok=True)
    only = os.environ.get("ONLY")
    for name in ("oak-a", "oak-b", "autumn", "birch", "pine-a", "pine-b", "cypress", "lichen"):
        if only and name not in only.split(","):
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        make(name)
        render(os.path.abspath(os.path.join(out, f"{name}.png")))


main()
