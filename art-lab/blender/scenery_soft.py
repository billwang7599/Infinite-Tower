"""The overworld's rocks in the smooth painted look: rounded, smooth shaded, painted in the palette's
ramps (client/src/visuals/regions/palette.ts) as vertex colours, with no outlines and no pixels.

Run from the repo root (Blender isn't on PATH on macOS):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/scenery_soft.py -- \
        [out_dir] [preview_dir]

These are new files beside scenery.py's (the arenas keep using those). Each model is one object; its parts' materials
are named `<thing>-<part>` as there, white, so the vertex colours carry the paint. The trees are trees/trees.py's.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_DIR = ARGS[0] if ARGS else "client/public/models"
PREVIEW_DIR = ARGS[1] if len(ARGS) > 1 else None

# The palette's ramps (light, mid, shade), as in regions/palette.ts.
RAMPS = {
    "stone": ("#b9b3a4", "#969183", "#6c6b6a"),
    "moss": ("#93b85c", "#6d9a4b", "#477347"),
}


def srgb(hex_color):
    h = hex_color.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def tone(ramp, t):
    """-1 the ramp's shade, 0 its mid, 1 its light. Written as sRGB, the palette's own numbers: the game's plain
    materials take vertex colours as they come, in the same space as every colour in the client."""
    light, mid, shade = (srgb(c) for c in RAMPS[ramp])
    t = max(-1.0, min(1.0, t))
    far = light if t >= 0 else shade
    return tuple(m + (f - m) * abs(t) for m, f in zip(mid, far))


def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (1, 1, 1, 1)
    bsdf.inputs["Roughness"].default_value = 0.9
    # The preview reads the vertex colours through this node.
    attr = m.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def soften(obj, voxel, decimate):
    """One rounded body from overlapping parts: remeshed into a single skin, smoothed, thinned."""
    mod = obj.modifiers.new("remesh", "REMESH")
    mod.mode, mod.voxel_size, mod.use_smooth_shade = "VOXEL", voxel, True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod = obj.modifiers.new("smooth", "SMOOTH")
    mod.factor, mod.iterations = 0.8, 6
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if decimate < 1:
        mod = obj.modifiers.new("decimate", "DECIMATE")
        mod.ratio = decimate
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def ico(name, radius, at, squash=(1, 1, 1), subdiv=3, wobble=0.0, seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=at)
    obj = bpy.context.object
    obj.name = name
    for v in obj.data.vertices:
        if wobble:
            n = noise.noise(v.co * 1.7 + Vector((seed, seed * 0.3, 0)))
            v.co *= 1 + n * wobble
        v.co.x *= squash[0]
        v.co.y *= squash[1]
        v.co.z *= squash[2]
    return obj


def cone(name, r1, r2, depth, verts, at=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth,
                                    location=(at[0], at[1], at[2] + depth / 2))
    obj = bpy.context.object
    obj.name = name
    return obj


def merge(name, parts):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def paint(obj, mat_name, colour_at):
    """Gives the object one material and paints each corner by `colour_at(position, normal)`."""
    obj.data.materials.clear()
    obj.data.materials.append(material(mat_name))
    if "Col" not in obj.data.color_attributes:
        obj.data.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    col = obj.data.color_attributes["Col"]
    for loop in obj.data.loops:
        v = obj.data.vertices[loop.vertex_index]
        c = colour_at(v.co, v.normal)
        col.data[loop.index].color = (c[0], c[1], c[2], 1.0)
    obj.data.color_attributes.active_color = col
    return obj


def bounds(obj):
    zs = [v.co.z for v in obj.data.vertices]
    xs = [v.co.x for v in obj.data.vertices]
    ys = [v.co.y for v in obj.data.vertices]
    return Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2)), min(zs), max(zs)


def apply_paint(obj, mat_name, at):
    return paint(obj, mat_name, at)


# --- Trees: look A's round shapes (Bill's pick), painted in the smooth look --------------------------------------

# --- Rocks -------------------------------------------------------------------------------------------------------

def boulder(seed, size, squash, moss=True):
    rand = random.Random(seed)
    body = ico("rock", size, (0, 0, size * squash[2] * 0.42), squash=squash, subdiv=4, wobble=0.18, seed=seed)
    # A few flat-ish facets, so it reads as stone, not dough.
    for v in body.data.vertices:
        for k in range(3):
            d = Vector((math.cos(seed + k * 2.1), math.sin(seed + k * 2.1), 0.4 + 0.3 * k)).normalized()
            depth = v.co.dot(d) - size * 0.78 * (0.9 + 0.1 * k)
            if depth > 0:
                v.co -= d * depth * 0.7
    soften(body, max(0.035, size * 0.06), 0.3)
    centre, lo, hi = bounds(body)

    def at(p, n):
        up = (p.z - lo) / max(hi - lo, 1e-3)
        stone = tone("stone", -0.7 + 1.2 * up + 0.2 * noise.noise(p * 2.2 + Vector((seed, 0, 0))))
        if not moss:
            return stone
        cap = max(0.0, min(1.0, (n.z - 0.55) * 3 + noise.noise(p * 1.6) * 0.8))
        green = tone("moss", -0.2 + 0.5 * up)
        return tuple(s + (g - s) * cap for s, g in zip(stone, green))
    apply_paint(body, "softrock-stone", at)
    return body


def rock_cluster(seed):
    parts = []
    for i, (x, y, s) in enumerate([(0, 0, 0.55), (0.6, 0.28, 0.34), (-0.42, 0.45, 0.27)]):
        b = boulder(seed + i, s, (1.15, 1, 0.75), moss=i == 0)
        b.location = (x, y, 0)
        parts.append(b)
    return merge("rock_cluster", parts)


MODELS = {
    # Look A's shapes and seeds; one autumn crown as the palette's accent.
    "rock-soft-a": lambda: boulder(31, 0.9, (1.3, 1.0, 0.75)),
    "rock-soft-b": lambda: boulder(32, 0.75, (0.9, 0.8, 1.35)),
    "rock-soft-c": lambda: rock_cluster(33),
}


def export(obj, path):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=False, export_normals=True, export_materials="EXPORT", export_animations=False,
        export_vertex_color="ACTIVE", export_extras=False, export_cameras=False, export_lights=False,
    )


def preview(obj, path, size=(320, 400)):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light, shading.color_type = "STUDIO", "VERTEX"
    scene.render.resolution_x, scene.render.resolution_y = size
    world = bpy.data.worlds.new("bg") if not scene.world else scene.world
    scene.world = world
    world.color = (0.55, 0.62, 0.66)
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
    hi = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
    centre, extent = (lo + hi) / 2, (hi - lo).length
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = centre + Vector((extent * 0.9, -extent * 0.9, extent * 0.7))
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    only = os.environ.get("ONLY")
    for name, make in MODELS.items():
        if only and name not in only.split(","):
            continue
        reset()
        obj = make()
        path = os.path.join(OUT_DIR, f"{name}.glb")
        export(obj, path)
        print(f"{name}: {len(obj.data.polygons)} faces, {os.path.getsize(path)} bytes")
        if PREVIEW_DIR:
            os.makedirs(PREVIEW_DIR, exist_ok=True)
            preview(obj, os.path.abspath(os.path.join(PREVIEW_DIR, f"{name}.png")))


main()
