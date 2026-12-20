"""Model the scenery the client loads as GLB files: trees, rocks, a smith's anvil and forge.

Run from the repo root (Blender isn't on PATH on macOS):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/scenery.py -- \
        [out_dir] [preview_dir]

`out_dir` defaults to client/public/models (Vite serves it as /models/, and copies it into the build). With
`preview_dir` it also renders a four-angle turntable strip of each model there, as a quick look without the game.

Every model is built in code from seeded shapes, so changing one is changing this file and running it again; never
edit the GLBs by hand. A model is one object, low poly, with flat colours and no textures: the game draws it cel
shaded and outlined (client/src/visuals/toon/), so the shapes carry the look and the light does the rest.

Materials are named by part, `<thing>-<part>`, and the client reads the name (toon/marks.ts): a part ending in
-iron, -steel, -brass, -bronze or -copper is worn metal; one ending in -glow is a light, drawn as it is, unshaded.
Colours are written as sRGB hex, the way the client's own colours are.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_DIR = ARGS[0] if ARGS else "client/public/models"
PREVIEW_DIR = ARGS[1] if len(ARGS) > 1 else None

# The palette: muted, never grim; a warm wood, a cool stone, greens from deep pine to a spring birch.
PALETTE = {
    # Pine needles lean yellow, not blue: a warm sun turns a blue-green teal.
    "pine-bark": "#5a4232", "pine-needles": "#33522f",
    "oak-bark": "#4e3a2c", "oak-leaves": "#4f7934",
    "birch-bark": "#d8d2c2", "birch-leaves": "#93ab4c",
    "dead-bark": "#6e6256",
    "rock-stone": "#7c8088", "rock-moss": "#6c8c46",
    # The ring's stones: older and warmer than a field rock, so the ring reads as set there, with a lichen crown.
    "ring-stone": "#8f897d", "ring-moss": "#5f7d3c", "ring-lichen": "#b3a774",
    "stump-bark": "#5b4030", "stump-wood": "#b48c5f",
    "anvil-iron": "#50535a", "hammer-wood": "#8a6440", "hammer-iron": "#5d6068",
    "forge-stone": "#7d736a", "forge-brick": "#8a4f3d", "forge-coal": "#2c2624", "forge-glow": "#ff8f3f",
    "forge-wood": "#7a5a3c", "forge-leather": "#6b4836", "forge-iron": "#4a4c52",
}
GLOW_STRENGTH = 2.5


def linear(hex_color):
    def channel(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = hex_color.lstrip("#")
    return tuple(channel(int(h[i:i + 2], 16)) for i in (0, 2, 4)) + (1.0,)


def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    color = linear(PALETTE[name])
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Metallic"].default_value = 0.0
    if name.endswith("-glow"):
        bsdf.inputs["Emission Color"].default_value = color
        bsdf.inputs["Emission Strength"].default_value = GLOW_STRENGTH
    m.diffuse_color = color  # the Workbench preview's colour
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def finish(obj, mat_name, smooth=False):
    obj.data.materials.append(material(mat_name))
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj


def cone(name, mat, r1, r2, depth, verts, at=(0, 0, 0), smooth=False, rooted=False):
    """A cone standing on `at`; `rooted`: its origin at its base, so it turns about its root (a trunk, a branch)."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth,
                                    location=(at[0], at[1], at[2] + depth / 2))
    obj = bpy.context.object
    obj.name = name
    if rooted:
        obj.data.transform(Matrix.Translation((0, 0, depth / 2)))
        obj.location = at
    return finish(obj, mat, smooth)


def box(name, mat, size, at=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(at[0], at[1], at[2] + size[2] / 2))
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(obj, mat)


def blob(name, mat, radius, at, rand, jitter=0.12, squash=(1, 1, 1), subdiv=2, smooth=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=at)
    obj = bpy.context.object
    obj.name = name
    for v in obj.data.vertices:
        v.co *= 1 + (rand.random() - 0.5) * 2 * jitter
        v.co.x *= squash[0]
        v.co.y *= squash[1]
        v.co.z *= squash[2]
    return finish(obj, mat, smooth)


def join(name, parts):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Weld what the parts share and clean up, so the outline hull stays closed.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    # Every face out: a reversed one would show its inside and hide behind its own outline.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


# --- Trees -------------------------------------------------------------------------------------------------------

def pine(seed, tiers, height, spread):
    """Stacked skirts of needles, each hem cut into points: the clean anime pine."""
    rand = random.Random(seed)
    parts = [cone("trunk", "pine-bark", 0.26, 0.1, height * 0.45, 7)]
    base_z = height * 0.24
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        r = spread * (1 - 0.62 * t) * (0.94 + rand.random() * 0.12)
        h = height * (0.36 - 0.1 * t)
        z = base_z + (height - base_z - h) * t * 0.92
        tier = cone(f"tier{i}", "pine-needles", r, 0.0, h, 10, at=(0, 0, z), smooth=True)
        # The hem: every other point drops and reaches out, so the skirt reads as needles, not a lampshade.
        for v in tier.data.vertices:
            if abs(v.co.z + h / 2) < 1e-4:
                k = round((math.atan2(v.co.y, v.co.x) / (2 * math.pi)) * 10) % 2
                if k == 0:
                    v.co.x *= 1.12
                    v.co.y *= 1.12
                    v.co.z -= h * 0.16
                else:
                    v.co.x *= 0.9
                    v.co.y *= 0.9
        tier.rotation_euler = (rand.uniform(-0.05, 0.05), rand.uniform(-0.05, 0.05), rand.uniform(0, math.pi))
        parts.append(tier)
    return join("pine", parts)


def broadleaf(seed, bark, leaves, height, crown, clumps, lean):
    """A trunk that forks once, under a crown of soft clumps."""
    rand = random.Random(seed)
    trunk_h = height * 0.42
    trunk = cone("trunk", bark, 0.3, 0.17, trunk_h, 8, rooted=True)
    trunk.rotation_euler = (lean, 0, 0)
    # A flared foot, so the trunk stands in the ground instead of on it.
    parts = [trunk, cone("foot", bark, 0.46, 0.26, 0.35, 8)]
    top = Matrix.Rotation(lean, 4, "X") @ Vector((0, 0, trunk_h))
    turn = rand.uniform(0, math.pi)
    for side in (-1, 1):
        branch = cone("branch", bark, 0.13, 0.06, crown * 0.9, 6, rooted=True)
        branch.location = top - Vector((0, 0, 0.35))
        branch.rotation_euler = (0, side * rand.uniform(0.5, 0.7), turn)
        parts.append(branch)
    centre = top + Vector((0, 0, crown * 0.6))
    for i in range(clumps):
        a = (i / clumps) * 2 * math.pi + rand.random() * 0.6
        ring = 0.0 if i == 0 else crown * rand.uniform(0.45, 0.7)
        at = centre + Vector((math.cos(a) * ring, math.sin(a) * ring, rand.uniform(-0.3, 0.45) * crown))
        size = crown * (0.75 if i == 0 else rand.uniform(0.45, 0.6))
        parts.append(blob(f"clump{i}", leaves, size, at, rand, squash=(1, 1, 0.82)))
    return join("broadleaf", parts)


def dead_tree(seed, height):
    """A bare, crooked tree: a leaning trunk and a few broken limbs, for the grey woods and the quarry's edge."""
    rand = random.Random(seed)
    trunk = cone("trunk", "dead-bark", 0.24, 0.07, height, 7, rooted=True)
    trunk.rotation_euler = (0.06, -0.04, 0)
    parts = [trunk, cone("foot", "dead-bark", 0.38, 0.2, 0.3, 7)]
    lean = Matrix.Rotation(0.06, 4, "X") @ Matrix.Rotation(-0.04, 4, "Y")
    for i in range(5):
        up = height * (0.38 + 0.12 * i) * rand.uniform(0.95, 1.05)
        length = height * rand.uniform(0.22, 0.34) * (1 - 0.12 * i)
        limb = cone(f"limb{i}", "dead-bark", 0.1 * (1 - 0.1 * i), 0.025, length, 5, rooted=True)
        limb.location = lean @ Vector((0, 0, up))
        limb.rotation_euler = (0, rand.uniform(0.7, 1.1), i * 2.4 + rand.uniform(-0.3, 0.3))
        parts.append(limb)
    return join("dead_tree", parts)


# --- Rocks -------------------------------------------------------------------------------------------------------

def rock(seed, size, squash, moss):
    rand = random.Random(seed)
    body = blob("rock", "rock-stone", size, (0, 0, size * squash[2] * 0.55), rand, jitter=0.2, squash=squash,
                subdiv=1, smooth=False)
    parts = [body]
    if moss:
        cap = blob("moss", "rock-moss", size * 0.72, (size * 0.08, 0, size * squash[2] * 1.12), rand, jitter=0.1,
                   squash=(squash[0] * 1.05, squash[1] * 1.05, 0.35), subdiv=1, smooth=False)
        parts.append(cap)
    return join("rock", parts)


def standing_stone(seed):
    rand = random.Random(seed)
    slab = box("slab", "rock-stone", (0.9, 0.55, 2.1), bevel=0.08)
    for v in slab.data.vertices:
        if v.co.z > 1.0:
            v.co.x *= 0.72
            v.co.y *= 0.8
            v.co.x += 0.08
        v.co += Vector((rand.uniform(-1, 1), rand.uniform(-1, 1), rand.uniform(-0.5, 0.5))) * 0.04
    moss = blob("moss", "rock-moss", 0.5, (0.05, 0, 0.12), rand, jitter=0.12, squash=(1.3, 0.9, 0.3), subdiv=1)
    return join("standing_stone", [slab, moss])


def rock_cluster(seed):
    rand = random.Random(seed)
    parts = []
    for i, (x, y, s) in enumerate([(0, 0, 0.55), (0.62, 0.25, 0.34), (-0.4, 0.48, 0.26), (0.25, -0.55, 0.2)]):
        parts.append(blob(f"stone{i}", "rock-stone", s, (x, y, s * 0.5), rand, jitter=0.22,
                          squash=(1.2, 1, 0.75), subdiv=1, smooth=False))
    return join("rock_cluster", parts)


def ring_stone(seed, height, width, lichen):
    """One of the arena's ring: a dressed slab gone soft with age, tapered, its top broken, moss at its foot."""
    rand = random.Random(seed)
    depth = width * 0.62
    slab = box("slab", "ring-stone", (width, depth, height), bevel=0.07)
    for v in slab.data.vertices:
        t = v.co.z / height
        v.co.x *= 1 - 0.22 * t
        v.co.y *= 1 - 0.15 * t
        if t > 0.9:
            # The broken top: one shoulder lower than the other.
            v.co.z -= (0.5 + 0.5 * math.copysign(1, v.co.x)) * height * 0.09 + rand.uniform(0, 0.05)
        v.co += Vector((rand.uniform(-1, 1), rand.uniform(-1, 1), 0)) * 0.03
    parts = [slab]
    parts.append(blob("moss", "ring-moss", width * 0.62, (0, 0, 0.05), rand, jitter=0.14,
                      squash=(1.15, 0.95, 0.32), subdiv=1, smooth=False))
    if lichen:
        # On the broken top's high shoulder (−x), spilling a little down the face.
        parts.append(blob("lichen", "ring-lichen", width * 0.34, (-width * 0.16, 0, height * 0.9), rand, jitter=0.1,
                          squash=(1.0, 1.35, 0.45), subdiv=1, smooth=False))
    return join("ring_stone", parts)


# --- The smithy --------------------------------------------------------------------------------------------------

def anvil():
    """A horned anvil on a stump, with its hammer resting on the face."""
    stump = cone("stump", "stump-bark", 0.34, 0.3, 0.5, 10)
    top = [p for p in stump.data.polygons if p.normal.z > 0.9]
    stump.data.materials.append(material("stump-wood"))
    for p in top:
        p.material_index = 1
    z = 0.5
    foot = box("foot", "anvil-iron", (0.42, 0.26, 0.07), at=(0, 0, z), bevel=0.015)
    waist = box("waist", "anvil-iron", (0.24, 0.15, 0.13), at=(0, 0, z + 0.07))
    face = box("face", "anvil-iron", (0.5, 0.19, 0.09), at=(-0.03, 0, z + 0.2), bevel=0.012)
    horn = cone("horn", "anvil-iron", 0.075, 0.012, 0.3, 8, at=(0, 0, 0))
    horn.rotation_euler = (0, math.pi / 2, 0)
    horn.location = (0.22, 0, z + 0.25)
    handle = cone("handle", "hammer-wood", 0.018, 0.015, 0.34, 6)
    handle.rotation_euler = (0, math.pi / 2, 0.5)
    handle.location = (-0.12, 0.02, z + 0.31)
    head = box("head", "hammer-iron", (0.05, 0.12, 0.05), at=(0, 0, 0))
    head.rotation_euler = (0, 0, 0.5)
    head.location = (-0.17, -0.02, z + 0.29)
    return join("anvil", [stump, foot, waist, face, horn, handle, head])


def forge(seed):
    """A stone hearth with a bed of embers, a brick hood and chimney, and bellows at its side."""
    rand = random.Random(seed)
    hearth = box("hearth", "forge-stone", (1.5, 1.1, 0.8), bevel=0.05)
    coal = box("coal", "forge-coal", (1.0, 0.62, 0.06), at=(0, 0.08, 0.8))
    parts = [hearth, coal]
    for i in range(7):
        at = (rand.uniform(-0.38, 0.38), 0.08 + rand.uniform(-0.2, 0.2), 0.86)
        parts.append(blob(f"ember{i}", "forge-glow", rand.uniform(0.07, 0.12), at, rand, jitter=0.15,
                          squash=(1.2, 1, 0.45), subdiv=1, smooth=False))
    back = box("back", "forge-stone", (1.5, 0.3, 0.9), at=(0, -0.4, 0.8), bevel=0.03)
    hood = cone("hood", "forge-brick", 0.85, 0.3, 0.7, 4, at=(0, -0.12, 1.6))
    hood.rotation_euler = (0, 0, math.pi / 4)
    hood.scale = (1.05, 0.8, 1)
    chimney = box("chimney", "forge-brick", (0.46, 0.46, 1.5), at=(0, -0.15, 2.25), bevel=0.02)
    cap = box("cap", "forge-stone", (0.6, 0.6, 0.1), at=(0, -0.15, 3.72), bevel=0.02)
    lip = box("lip", "forge-iron", (1.56, 0.08, 0.08), at=(0, 0.55, 0.74))
    # Bellows on the left: a leather wedge between two boards, its nozzle into the hearth, on a low stand.
    bx = -1.15
    bellows = box("bellows", "forge-leather", (0.75, 0.5, 0.2), at=(bx, 0.1, 0.5))
    for v in bellows.data.vertices:
        if v.co.x > 0:
            v.co.y *= 0.35
            v.co.z *= 0.4
    board = box("board", "forge-wood", (0.8, 0.56, 0.04), at=(bx - 0.03, 0.1, 0.7))
    for v in board.data.vertices:
        if v.co.x > 0:
            v.co.y *= 0.4
    handle = box("handle", "forge-wood", (0.3, 0.06, 0.04), at=(bx - 0.5, 0.1, 0.7))
    stand = box("stand", "forge-wood", (0.5, 0.36, 0.5), at=(bx, 0.1, 0), bevel=0.02)
    nozzle = cone("nozzle", "forge-iron", 0.05, 0.03, 0.4, 6, at=(bx + 0.3, 0.1, 0.6), rooted=True)
    nozzle.rotation_euler = (0, math.pi / 2, 0)
    parts += [bellows, board, handle, stand, nozzle]
    parts += [back, hood, chimney, cap, lip]
    return join("forge", parts)


MODELS = {
    "pine-a": lambda: pine(11, 4, 8.0, 2.0),
    "pine-b": lambda: pine(12, 5, 10.0, 1.7),
    "pine-c": lambda: pine(13, 3, 5.5, 1.8),
    "oak-a": lambda: broadleaf(21, "oak-bark", "oak-leaves", 6.0, 1.7, 7, 0.04),
    "oak-b": lambda: broadleaf(22, "oak-bark", "oak-leaves", 5.0, 1.5, 6, -0.08),
    "birch-a": lambda: broadleaf(23, "birch-bark", "birch-leaves", 6.5, 1.45, 7, 0.06),
    "dead-a": lambda: dead_tree(24, 5.5),
    "ring-a": lambda: ring_stone(51, 1.2, 1.1, False),
    "ring-b": lambda: ring_stone(52, 1.8, 0.95, True),
    "ring-c": lambda: ring_stone(53, 2.4, 1.0, True),
    "rock-a": lambda: rock(31, 0.9, (1.3, 1.0, 0.7), True),
    "rock-b": lambda: standing_stone(32),
    "rock-c": lambda: rock_cluster(33),
    "anvil": anvil,
    "forge": lambda: forge(41),
}


def export(obj, path):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=False, export_normals=True, export_materials="EXPORT", export_animations=False,
        export_extras=False, export_cameras=False, export_lights=False,
    )


def preview(obj, path, size=(320, 400)):
    """A strip of the model turned a quarter at a time, in Workbench's flat colours with outlines."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light, shading.color_type = "STUDIO", "MATERIAL"
    shading.show_object_outline = True
    shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("bg") if not scene.world else scene.world
    scene.world = world
    world.color = (0.55, 0.62, 0.66)
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
    hi = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
    centre, extent = (lo + hi) / 2, (hi - lo).length
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    frames = []
    for i in range(4):
        a = math.radians(35 + 90 * i)
        d = extent * 1.55
        cam.location = centre + Vector((math.sin(a) * d, -math.cos(a) * d, extent * 0.35))
        cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
        frame = f"{path}.{i}.png"
        scene.render.filepath = frame
        bpy.ops.render.render(write_still=True)
        frames.append(frame)
    w, h = size
    strip = bpy.data.images.new("strip", w * 4, h)
    pixels = [0.0] * (w * 4 * h * 4)
    for i, frame in enumerate(frames):
        img = bpy.data.images.load(frame)
        src = list(img.pixels)
        for y in range(h):
            row = y * w * 4
            out = (y * w * 4 + i * w) * 4
            pixels[out:out + w * 4] = src[row:row + w * 4]
        bpy.data.images.remove(img)
        os.remove(frame)
    strip.pixels = pixels
    strip.filepath_raw = path
    strip.file_format = "PNG"
    strip.save()


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, make in MODELS.items():
        reset()
        obj = make()
        path = os.path.join(OUT_DIR, f"{name}.glb")
        export(obj, path)
        print(f"{name}: {len(obj.data.polygons)} faces, {os.path.getsize(path)} bytes")
        if PREVIEW_DIR:
            os.makedirs(PREVIEW_DIR, exist_ok=True)
            preview(obj, os.path.abspath(os.path.join(PREVIEW_DIR, f"{name}.png")))


main()
