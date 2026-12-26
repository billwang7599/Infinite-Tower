"""Paints each tree as it looks from afar: seen level, unlit (the game lights it), one square of the far picture a tree."""
import math
import os

import bpy
import numpy as np

FAR_PX, FAR_COLUMNS = 256, 8


def object_of(name, part, picture):
    d = part.data()
    me = bpy.data.meshes.new(name)
    tris = d["indices"].reshape(-1, 3)
    me.from_pydata(d["positions"].tolist(), [], tris.tolist())
    flat = d["indices"]
    c = d["colors"][flat].astype(np.float32)
    c[:, 3] = 1
    # One layer filled before the next is made: making a layer moves the ones before it.
    me.uv_layers.new(name="uv").data.foreach_set("uv", d["uvs"][flat].astype(np.float32).ravel())
    me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER").data.foreach_set("color", c.ravel())
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links
    n.clear()
    tex, attr, mul = n.new("ShaderNodeTexImage"), n.new("ShaderNodeVertexColor"), n.new("ShaderNodeVectorMath")
    emit, clear, mix, out = (n.new(k) for k in ("ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeOutputMaterial"))
    tex.image = picture
    attr.layer_name, mul.operation = "Col", "MULTIPLY"
    link.new(tex.outputs["Color"], mul.inputs[0])
    link.new(attr.outputs["Color"], mul.inputs[1])
    link.new(mul.outputs[0], emit.inputs["Color"])
    link.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    link.new(clear.outputs[0], mix.inputs[1])
    link.new(emit.outputs[0], mix.inputs[2])
    link.new(mix.outputs[0], out.inputs["Surface"])
    me.materials.append(m)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def picture(path):
    img = bpy.data.images.load(os.path.abspath(path), check_existing=True)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    return img


def span_of(parts):
    """The square (metres a side) that holds the tree, its foot at the middle of the bottom edge."""
    p = np.vstack([q.data()["positions"] for q in parts.values() if len(q)])
    return float(max(p[:, 2].max(), 2 * np.abs(p[:, 0]).max()) * 1.02)


def paint(name, parts, pictures, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s, span = bpy.context.scene, span_of(parts)
    object_of("bark", parts["bark-full"], picture(os.path.join(pictures, "tree-bark.png")))
    if len(parts.get("leaves-full", ())):
        object_of("leaves", parts["leaves-full"], picture(os.path.join(pictures, "tree-leaves.png")))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale = "ORTHO", span
    cam.location, cam.rotation_euler = (0, -60, span / 2), (math.pi / 2, 0, 0)
    s.collection.objects.link(cam)
    s.camera = cam
    s.render.engine, s.cycles.device = "CYCLES", "CPU"
    s.cycles.samples, s.cycles.use_denoising = 32, False
    s.cycles.transparent_max_bounces, s.cycles.max_bounces = 64, 0
    s.render.film_transparent, s.view_settings.view_transform = True, "Raw"
    s.render.resolution_x = s.render.resolution_y = FAR_PX
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    s.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    return span
