"""Writes a tree's parts as one small GLB: each part a mesh of its own, normals and colours in bytes
(KHR_mesh_quantization), so a tree is a third of what a plain export takes."""
import json
import struct

import numpy as np

FLOAT, BYTE, UBYTE, USHORT = 5126, 5120, 5121, 5123


def write(path, parts):
    """`parts`: [(name, material, {positions, normals, uvs, colors, indices})], z up as in Blender."""
    blob, views, accessors, meshes, nodes, materials = bytearray(), [], [], [], [], []

    def add(data, kind, component, normalized=False, bounds=None, target=34962):
        while len(blob) % 4:
            blob.append(0)
        view = {"buffer": 0, "byteOffset": len(blob), "byteLength": data.nbytes, "target": target}
        if data.ndim == 2:
            view["byteStride"] = data.nbytes // len(data)
        views.append(view)
        blob.extend(data.tobytes())
        a = {"bufferView": len(views) - 1, "componentType": component, "count": len(data), "type": kind}
        if normalized:
            a["normalized"] = True
        if bounds is not None:
            a["min"], a["max"] = (bounds.min(0).tolist(), bounds.max(0).tolist())
        accessors.append(a)
        return len(accessors) - 1

    for name, material, p in parts:
        up = lambda v: np.stack((v[:, 0], v[:, 2], -v[:, 1]), 1)
        at = up(np.asarray(p["positions"], dtype=np.float32)).astype("<f4")
        n = up(np.asarray(p["normals"], dtype=np.float32))
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        n4 = np.zeros((len(n), 4), dtype=np.int8)
        n4[:, :3] = np.round(n * 127)
        uv = np.asarray(p["uvs"], dtype=np.float32).copy()
        uv[:, 1] = 1 - uv[:, 1]
        c = np.round(np.clip(np.asarray(p["colors"]), 0, 1) * 255).astype(np.uint8)
        attributes = {
            "POSITION": add(at, "VEC3", FLOAT, bounds=at), "NORMAL": add(n4, "VEC3", BYTE, True),
            "TEXCOORD_0": add(uv.astype("<f4"), "VEC2", FLOAT), "COLOR_0": add(c, "VEC4", UBYTE, True),
        }
        index = add(np.asarray(p["indices"], dtype="<u2"), "SCALAR", USHORT, target=34963)
        if material not in materials:
            materials.append(material)
        meshes.append({"name": name, "primitives": [{"attributes": attributes, "indices": index, "material": materials.index(material)}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1})
    while len(blob) % 4:
        blob.append(0)
    doc = {
        "asset": {"version": "2.0", "generator": "art-lab/blender/trees"}, "extensionsUsed": ["KHR_mesh_quantization"],
        "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes, "meshes": meshes, "materials": [{"name": m, "pbrMetallicRoughness": {}} for m in materials],
        "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(blob)))
        f.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
        f.write(struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
