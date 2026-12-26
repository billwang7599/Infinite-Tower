"""Model the arenas' scenery (client/src/visuals/arenas/) as GLB files, apart from the overworld's (scenery.py).

Run from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/arena_scenery.py -- \
        [out_dir] [only,names]

Every model is smooth, bevelled and painted by vertex from the arenas' ramps (client/src/visuals/arenas/ramps.ts),
with one material, `arena-paint`; a light's flame has its own `<thing>-glow`. Files are `arena-*.glb`, so they never
overwrite the overworld's. Change a model here and run this again; never edit the GLBs by hand.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arena_quarry  # noqa: E402
import arena_ruins  # noqa: E402
import arena_wild  # noqa: E402
from arena_kit import set_material  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_DIR = ARGS[0] if ARGS else "client/public/models"
ONLY = set(ARGS[1].split(",")) if len(ARGS) > 1 and ARGS[1] else None
PREVIEW_DIR = ARGS[2] if len(ARGS) > 2 else None
MODELS = {**arena_ruins.MODELS, **arena_wild.MODELS, **arena_quarry.MODELS}


def export(obj, path):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=False, export_normals=True, export_materials="EXPORT", export_animations=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False,
        export_extras=False, export_cameras=False, export_lights=False,
    )


def preview(obj, path):
    """A quick look without the game: the model in its painted colours, from the arena's side and a quarter turn."""
    import math
    from mathutils import Vector
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "VERTEX"
    scene.render.resolution_x, scene.render.resolution_y = 360, 360
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.55, 0.6, 0.65)
    lo = Vector([min(v[i] for v in obj.bound_box) for i in range(3)])
    hi = Vector([max(v[i] for v in obj.bound_box) for i in range(3)])
    mid, size = (lo + hi) / 2, max((hi - lo).length, 0.5)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    for i, yaw in enumerate((-0.6, 0.9)):
        d = Vector((math.sin(yaw), -math.cos(yaw), 0.45)).normalized()
        cam.location = mid + d * size * 1.5
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = f"{path}-{i}.png"
        bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, make in MODELS.items():
        if ONLY and name not in ONLY:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        obj = make()
        if not obj.data.materials:
            set_material(obj, "arena-paint")
        obj.data.color_attributes.active_color = obj.data.color_attributes["Col"]
        export(obj, os.path.join(OUT_DIR, f"{name}.glb"))
        print(f"{name}: {len(obj.data.polygons)} faces")
        if PREVIEW_DIR:
            os.makedirs(PREVIEW_DIR, exist_ok=True)
            preview(obj, os.path.join(PREVIEW_DIR, name))


main()
