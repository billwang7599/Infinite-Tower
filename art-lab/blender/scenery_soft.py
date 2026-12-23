"""The overworld's trees and rocks in the smooth painted look: rounded, chunky, smooth shaded, painted in the palette's
ramps (client/src/visuals/regions/palette.ts) as vertex colours, with no outlines and no pixels.

Run from the repo root (Blender isn't on PATH on macOS):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/scenery_soft.py -- \
        [out_dir] [preview_dir]

These are new files beside scenery.py's (the arenas keep using those). Each model is one object; its parts' materials
are named `<thing>-<part>` as there, white, so the vertex colours carry the paint: a soft gradient up each crown from
the ramp's shade to its light, darker toward the crown's inside, a quiet wobble between clumps.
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
    "leaves": ("#9cc05a", "#70a04a", "#467646"),
    "pine": ("#6a9a62", "#4a7a55", "#335a4b"),
    "autumn": ("#e0bb5c", "#c5943f", "#936636"),
    "wood": ("#b48860", "#8d6545", "#644736"),
    "birch": ("#ecdfc4", "#d8c6a4", "#b09c82"),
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


def crown_paint(obj, ramp, seed):
    """Shade low and inside, light on top and out at the rim; slow clumps of tone, never speckle."""
    centre, lo, hi = bounds(obj)
    radius = max((v.co - centre).length for v in obj.data.vertices)

    def at(p, n):
        up = (p.z - lo) / max(hi - lo, 1e-3)
        out = (p - centre).length / radius
        clump = noise.noise(p * 0.9 + Vector((seed, 0, seed))) * 0.35
        t = -1.0 + 1.9 * up ** 0.85 + 0.45 * (out - 0.7) + 0.3 * max(n.z, 0) + clump
        return tone(ramp, t)
    return at


def bark_paint(ramp, lift=0.0):
    def at(p, n):
        return tone(ramp, -0.55 + lift + 0.3 * min(p.z / 3.0, 1) + 0.15 * noise.noise(p * Vector((3, 3, 0.6))))
    return at


def apply_paint(obj, mat_name, at):
    return paint(obj, mat_name, at)


# --- Trees -------------------------------------------------------------------------------------------------------

def trunk_parts(height, lean, rand, bark_r=0.34):
    trunk = cone("trunk", bark_r, bark_r * 0.55, height, 10)
    trunk.rotation_euler = (lean, 0, 0)
    foot = ico("foot", bark_r * 1.5, (0, 0, 0.05), squash=(1, 1, 0.45), subdiv=2)
    top = Matrix.Rotation(lean, 4, "X") @ Vector((0, 0, height))
    branches = []
    turn = rand.uniform(0, math.pi)
    for side in (-1, 1):
        b = cone("branch", bark_r * 0.5, bark_r * 0.25, height * 0.45, 8)
        b.location = top - Vector((0, 0, height * 0.25))
        b.rotation_euler = (0, side * rand.uniform(0.45, 0.65), turn)
        branches.append(b)
    return [trunk, foot] + branches, top


def broadleaf(seed, ramp, bark, height, crown, clumps, lean):
    rand = random.Random(seed)
    parts, top = trunk_parts(height * 0.45, lean, rand)
    wood = merge("wood", parts)
    soften(wood, 0.07, 0.35)
    apply_paint(wood, f"soft{bark}-bark", bark_paint(bark, 0.25 if bark == "birch" else 0.0))
    centre = top + Vector((0, 0, crown * 0.55))
    blobs = []
    for i in range(clumps):
        a = (i / clumps) * 2 * math.pi + rand.random() * 0.5
        ring = 0.0 if i == 0 else crown * rand.uniform(0.5, 0.72)
        at = centre + Vector((math.cos(a) * ring, math.sin(a) * ring, rand.uniform(-0.35, 0.4) * crown))
        size = crown * (0.8 if i == 0 else rand.uniform(0.5, 0.62))
        blobs.append(ico(f"clump{i}", size, at, squash=(1, 1, 0.85), subdiv=3, wobble=0.12, seed=seed + i))
    leaves = merge("leaves", blobs)
    soften(leaves, 0.11, 0.28)
    apply_paint(leaves, f"soft{ramp}-leaves", crown_paint(leaves, ramp, seed))
    return merge("broadleaf", [wood, leaves])


def pine(seed, tiers, height, spread):
    rand = random.Random(seed)
    trunk = cone("trunk", 0.24, 0.12, height * 0.4, 10)
    foot = ico("foot", 0.34, (0, 0, 0.04), squash=(1, 1, 0.45), subdiv=2)
    wood = merge("wood", [trunk, foot])
    soften(wood, 0.06, 0.4)
    apply_paint(wood, "softwood-bark", bark_paint("wood", -0.2))
    base_z = height * 0.2
    skirts = []
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        r = spread * (1 - 0.6 * t) * (0.94 + rand.random() * 0.12)
        h = height * (0.38 - 0.1 * t)
        z = base_z + (height - base_z - h) * t * 0.9
        tier = cone(f"tier{i}", r, r * 0.08, h, 14, at=(0, 0, z))
        # Soft scallops round the hem: chunky, not needles.
        for v in tier.data.vertices:
            if abs(v.co.z + h / 2) < 1e-4:
                a = math.atan2(v.co.y, v.co.x)
                k = 1 + 0.08 * math.cos(a * 7 + i)
                v.co.x *= k
                v.co.y *= k
                v.co.z -= h * 0.08 * (1 + math.cos(a * 7 + i))
        tier.rotation_euler = (rand.uniform(-0.04, 0.04), rand.uniform(-0.04, 0.04), rand.uniform(0, math.pi))
        skirts.append(tier)
    needles = merge("needles", skirts)
    soften(needles, 0.1, 0.3)

    def at(p, n):
        up = p.z / height
        # Each skirt lighter on its top, shaded under the one above.
        band = 0.35 * max(n.z, -0.4)
        return tone("pine", -0.45 + 1.2 * up + band + 0.2 * noise.noise(p * 0.8 + Vector((seed, 0, 0))))
    apply_paint(needles, "softpine-needles", at)
    return merge("pine", [wood, needles])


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
    "oak-soft-a": lambda: broadleaf(21, "leaves", "wood", 6.0, 1.75, 7, 0.04),
    "oak-soft-b": lambda: broadleaf(22, "leaves", "wood", 5.0, 1.55, 6, -0.08),
    "oak-soft-c": lambda: broadleaf(25, "leaves", "wood", 5.6, 1.65, 6, 0.07),
    "birch-soft-a": lambda: broadleaf(23, "autumn", "birch", 6.5, 1.5, 7, 0.06),
    "birch-soft-b": lambda: broadleaf(24, "leaves", "birch", 6.2, 1.45, 6, -0.05),
    "pine-soft-a": lambda: pine(11, 4, 8.0, 2.0),
    "pine-soft-b": lambda: pine(12, 5, 10.0, 1.7),
    "pine-soft-c": lambda: pine(13, 3, 5.5, 1.8),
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
