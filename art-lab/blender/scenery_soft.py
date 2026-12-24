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
    # The crowns' own ramps: a few neighbouring greens, each sunlit warm yellow-green on top and cool blue-green in
    # its shade, and one muted russet as the rare warm accent (not the palette's pure autumn orange).
    "crown-oak": ("#a3bf5c", "#609345", "#2e5846"),
    "crown-deep": ("#8fb45a", "#518443", "#2a5045"),
    "crown-birch": ("#b2c264", "#739c48", "#3f6347"),
    "crown-russet": ("#bfa85c", "#937f42", "#4f5c3b"),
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
    """Lit from above like a handful of leaf clumps: each clump's top catches the sun and its underside turns to the
    ramp's cool shade, the crown darker low and inside, lighter out at the rim; slow clumps of tone, never speckle."""
    centre, lo, hi = bounds(obj)
    radius = max((v.co - centre).length for v in obj.data.vertices)

    def at(p, n):
        up = (p.z - lo) / max(hi - lo, 1e-3)
        out = (p - centre).length / radius
        clump = noise.noise(p * 0.9 + Vector((seed, 0, seed))) * 0.3
        t = -0.95 + 1.5 * up ** 0.85 + 0.4 * (out - 0.7) + 0.45 * max(n.z, 0) + 0.45 * min(n.z, 0) + clump
        return tone(ramp, t)
    return at


def bark_paint(ramp, lift=0.0):
    def at(p, n):
        return tone(ramp, -0.55 + lift + 0.3 * min(p.z / 3.0, 1) + 0.15 * noise.noise(p * Vector((3, 3, 0.6))))
    return at


def apply_paint(obj, mat_name, at):
    return paint(obj, mat_name, at)


# --- Trees: look A's round shapes (Bill's pick), painted in the smooth look --------------------------------------

def lumpy(name, radius, at, rand, squash, seed):
    """A round clump: an icosphere nudged by slow noise (a few broad swells, never per-corner jitter, which shades as
    facets) and squashed. Draws one number per corner from `rand`, as look A's did, so every later clump lands where
    it did there and the silhouette is A's."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=radius, location=at)
    obj = bpy.context.object
    obj.name = name
    for v in obj.data.vertices:
        rand.random()
        v.co *= 1 + noise.noise(v.co * (1.4 / radius) + Vector((seed, seed * 0.7, 0))) * 0.06
        v.co.x *= squash[0]
        v.co.y *= squash[1]
        v.co.z *= squash[2]
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def rooted_cone(name, r1, r2, depth, verts, lean=0.0):
    """A cone with its origin at its base, leaning about its root."""
    obj = cone(name, r1, r2, depth, verts)
    obj.data.transform(Matrix.Translation((0, 0, depth / 2)))
    obj.location = (0, 0, 0)
    obj.rotation_euler = (lean, 0, 0)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def round_broadleaf(seed, ramp, bark, height, crown, clumps, lean):
    """Look A's broadleaf: a chunky trunk with a flared foot under one big crown and a ring of a few big clumps, each
    clump kept its own round shape (no remesh), so the crown reads as a handful of fat balls."""
    rand = random.Random(seed)
    trunk_h = height * 0.42
    foot = cone("foot", 0.62, 0.38, 0.32, 10)
    for p in foot.data.polygons:
        p.use_smooth = True
    wood = merge("wood", [rooted_cone("trunk", 0.42, 0.26, trunk_h, 10, lean), foot])
    apply_paint(wood, f"soft{bark}-bark", bark_paint(bark, 0.25 if bark == "birch" else 0.0))
    top = Matrix.Rotation(lean, 4, "X") @ Vector((0, 0, trunk_h))
    centre = top + Vector((0, 0, crown * 0.62))
    blobs = [lumpy("crown", crown * 0.86, centre, rand, (1, 1, 0.86), seed)]
    for i in range(clumps):
        a = (i / clumps) * 2 * math.pi + rand.random() * 0.5
        ring = crown * rand.uniform(0.55, 0.68)
        at = centre + Vector((math.cos(a) * ring, math.sin(a) * ring, rand.uniform(-0.3, 0.25) * crown))
        size = crown * rand.uniform(0.5, 0.6)
        blobs.append(lumpy(f"clump{i}", size, at, rand, (1, 1, 0.84), seed + i + 1))
    leaves = merge("leaves", blobs)
    apply_paint(leaves, f"soft{ramp}-leaves", crown_paint(leaves, ramp, seed))
    return merge("round_broadleaf", [wood, leaves])


def round_pine(seed, tiers, height, spread):
    """Look A's pine: stacked skirts, each a rounded cone with a notched hem."""
    rand = random.Random(seed)
    trunk = cone("trunk", 0.3, 0.14, height * 0.45, 10)
    for p in trunk.data.polygons:
        p.use_smooth = True
    apply_paint(trunk, "softwood-bark", bark_paint("wood", -0.2))
    base_z = height * 0.24
    skirts = []
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        r = spread * (1 - 0.6 * t) * (0.96 + rand.random() * 0.08)
        h = height * (0.36 - 0.1 * t)
        z = base_z + (height - base_z - h) * t * 0.92
        # A's seven notches round the hem, rounded: twice the corners, each dip a smooth scallop.
        tier = cone(f"tier{i}", r, r * 0.12, h, 28, at=(0, 0, z))
        for v in tier.data.vertices:
            if abs(v.co.z + h / 2) < 1e-4:
                v.co.z -= h * 0.035 * (1 + math.cos(math.atan2(v.co.y, v.co.x) * 7))
        for p in tier.data.polygons:
            p.use_smooth = True
        tier.rotation_euler = (0, 0, rand.uniform(0, math.pi))
        skirts.append(tier)
    needles = merge("needles", skirts)

    def at(p, n):
        up = p.z / height
        # Each skirt lighter on its top, shaded under the one above.
        band = 0.35 * max(n.z, -0.4)
        return tone("pine", -0.45 + 1.2 * up + band + 0.2 * noise.noise(p * 0.8 + Vector((seed, 0, 0))))
    apply_paint(needles, "softpine-needles", at)
    return merge("round_pine", [trunk, needles])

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
    "round-oak-a": lambda: round_broadleaf(61, "crown-oak", "wood", 6.0, 1.7, 4, 0.04),
    "round-oak-b": lambda: round_broadleaf(62, "crown-deep", "wood", 5.0, 1.5, 3, -0.06),
    "round-birch-a": lambda: round_broadleaf(63, "crown-birch", "birch", 6.5, 1.45, 4, 0.05),
    "round-autumn-a": lambda: round_broadleaf(61, "crown-russet", "birch", 6.0, 1.7, 4, 0.04),
    "round-pine-a": lambda: round_pine(64, 4, 8.0, 2.0),
    "round-pine-b": lambda: round_pine(65, 3, 6.0, 1.9),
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
