"""Shapes and paint for the arenas' models (arena_scenery.py): smooth, bevelled, chunky, coloured by vertex.

Colours come only from the arenas' ramps (client/src/visuals/arenas/ramps.ts, read here), as light (0), mid (1) and
shade (2). A part is painted before it's joined: a ramp, a tone, a little jitter a part, lighter where it faces up,
shade at its foot, and moss or dirt where asked. The client draws every model with one plain matte material that shows
these colours, so a model is one draw however many parts it has.
"""
import math
import os
import re

import bmesh
import bpy
from mathutils import Vector

RAMPS_TS = "client/src/visuals/arenas/ramps.ts"


def read_ramps(path=RAMPS_TS):
    ramps = {}
    for name, a, b, c in re.findall(r'^\s*(\w+): \["(#\w{6})", "(#\w{6})", "(#\w{6})"\]', open(path).read(), re.M):
        ramps[name] = [srgb(h) for h in (a, b, c)]
    return ramps


def srgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


RAMPS = read_ramps() if os.path.exists(RAMPS_TS) else {}


def ramp_color(name, t):
    r = RAMPS[name]
    t = min(2.0, max(0.0, t))
    i = min(1, int(t))
    f = t - i
    return tuple(r[i][k] + (r[i + 1][k] - r[i][k]) * f for k in range(3))


def mix(a, b, f):
    return tuple(a[k] + (b[k] - a[k]) * f for k in range(3))


# --- Paint ---------------------------------------------------------------------------------------------------------

def paint(obj, ramp, t=1.0, rand=None, jitter=0.12, up=0.35, foot=0.5, foot_h=0.45, over=None, grade=None):
    """Colours every corner of `obj` (world placing applied first).

    `t`: the part's tone; `jitter`: ± a part; `up`: lighter by this where it faces up; `foot`: toward shade by this at
    the ground, fading out by `foot_h` metres; `over`: (ramp, tone, share(co, normal) -> 0..1) laid on top (moss, dirt);
    `grade`: (co) -> extra tone, for a gradient along the part.
    """
    apply_placing(obj)
    me = obj.data
    if "Col" not in me.color_attributes:
        me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    col = me.color_attributes["Col"]
    part_t = t + (rand.uniform(-jitter, jitter) if rand else 0)
    for poly in me.polygons:
        n = poly.normal
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            tt = part_t - up * max(0.0, n.z) + foot * max(0.0, 1 - max(0.0, co.z) / foot_h) + 0.15 * max(0.0, -n.z)
            if grade:
                tt += grade(co)
            c = ramp_color(ramp, tt)
            if over:
                share = over[2](co, n)
                if share > 0:
                    c = mix(c, ramp_color(over[0], over[1] - 0.3 * max(0.0, n.z)), min(1.0, share))
            col.data[li].color = (to_linear(c[0]), to_linear(c[1]), to_linear(c[2]), 1.0)
    return obj


def apply_placing(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def moss_on_top(amount, rand, patchy=0.5):
    """Moss on faces that look up, in patches (a few big ones, not a speckle)."""
    seeds = [Vector((rand.uniform(-3, 3), rand.uniform(-3, 3), 0)) for _ in range(3)]
    phase = rand.uniform(0, 6)

    def share(co, n):
        if n.z < 0.45:
            return 0.0
        wave = 0.5 + 0.5 * math.sin(co.x * 1.3 + phase) * math.cos(co.y * 1.1 - phase)
        near = max(0.0, 1 - min((co.xy - s.xy).length for s in seeds) / 3)
        return amount * smooth(0.35, 0.65, (wave * (1 - patchy) + near * patchy)) * smooth(0.45, 0.8, n.z)
    return share


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# --- Shapes --------------------------------------------------------------------------------------------------------

def new_object(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    return obj


def bevel(obj, width, segments=2, angle=50):
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments, mod.limit_method = width, segments, "ANGLE"
    mod.angle_limit = math.radians(angle)
    mod.harden_normals = False
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def block(name, size, at=(0, 0, 0), rot=(0, 0, 0), bev=0.06, segments=2, sag=0.0, rand=None):
    """A bevelled box standing on `at` (its foot at at.z); `sag` rounds and lumps it like worn stone."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2] + size[2] / 2))
        if rand and sag:
            v.co += Vector((rand.uniform(-1, 1), rand.uniform(-1, 1), rand.uniform(-1, 0.3))) * sag
    obj = new_object(name, bm)
    if bev:
        bevel(obj, min(bev, min(size) * 0.45), segments)
    obj.rotation_euler = rot
    obj.location = at
    return obj


def lathe(name, profile, sides=16, at=(0, 0, 0), wobble=None):
    """A solid of turning: `profile` is (radius, z) from the bottom up; closed at both ends."""
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            rr = r * (1 + (wobble(a, z) if wobble else 0))
            ring.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    if profile[0][0] > 0:
        bm.faces.new(list(reversed(rings[0])))
    if profile[-1][0] > 0:
        bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = new_object(name, bm)
    obj.location = at
    return obj


def blob(name, radius, at, rand, lumps=0.18, squash=(1, 1, 1), subdiv=3, sink=0.0):
    """A smooth lumpy ball (a bush's clump, a boulder): low-frequency lumps, never a spike."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    k = [Vector((rand.uniform(-1, 1), rand.uniform(-1, 1), rand.uniform(-1, 1))).normalized() for _ in range(5)]
    w = [rand.uniform(0.4, 1) for _ in k]
    for v in bm.verts:
        d = v.co.normalized()
        bump = sum(wi * max(0.0, d.dot(ki)) ** 2 for wi, ki in zip(w, k)) / sum(w)
        v.co = v.co * (1 + lumps * (bump - 0.25) * 2)
        v.co = Vector((v.co.x * squash[0], v.co.y * squash[1], v.co.z * squash[2]))
        if sink and v.co.z < -radius * squash[2] * (1 - sink):
            v.co.z = -radius * squash[2] * (1 - sink)
    obj = new_object(name, bm)
    obj.location = at
    return obj


def limb(name, points, radii, sides=8, rand=None):
    """A smooth tapering tube through `points` (a trunk, branch, root), its rings turned to follow the path."""
    bm = bmesh.new()
    rings = []
    pts = [Vector(p) for p in points]
    for i, (p, r) in enumerate(zip(pts, radii)):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized()
        up = side.cross(d).normalized()
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            rr = r * (1 + (rand.uniform(-0.06, 0.06) if rand else 0))
            ring.append(bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * rr))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for k in range(sides):
            j = (k + 1) % sides
            bm.faces.new((lo[k], lo[j], hi[j], hi[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_object(name, bm)


def curve_points(start, direction, length, steps, bend, rand, droop=0.0):
    """Points along a gently wandering path (a branch's line)."""
    p, d, out = Vector(start), Vector(direction).normalized(), []
    for i in range(steps + 1):
        out.append(p.copy())
        d = (d + Vector((rand.uniform(-1, 1), rand.uniform(-1, 1), rand.uniform(-1, 1) - droop)) * bend).normalized()
        p = p + d * (length / steps)
    return out


def join(name, parts, smooth_angle=40):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.set_sharp_from_angle(angle=math.radians(smooth_angle))
    return obj


def set_material(obj, name, glow=None):
    """One plain material (`arena-paint`) for the painted parts; faces whose tone is a glow get `<name>-glow`."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.9
    if glow:
        bsdf.inputs["Emission Color"].default_value = (*[to_linear(c) for c in glow], 1)
        bsdf.inputs["Emission Strength"].default_value = 2.0
    obj.data.materials.append(m)
    return len(obj.data.materials) - 1
