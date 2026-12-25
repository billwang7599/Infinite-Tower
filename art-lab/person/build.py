"""Writes the fighters' body, one skinned mesh on the game's own joints, read by person/mesh.ts. Needs numpy only:
python3 art-lab/person/build.py [out.glb]   (default: client/public/models/person.glb)"""
import json
import pathlib
import struct
import sys

import numpy as np
import body
import head

OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).parents[2] / "client/public/models/person.glb")
NAMES = list(body.BONES)
ARM, LEG = ("upper", "elbow", "fore", "hand"), ("thigh", "knee", "shin", "foot")


def joints_of(weights, count):
    """Each point's four strongest bones."""
    w = np.zeros((count, len(NAMES)))
    for name, share in weights.items():
        w[:, NAMES.index(name)] = share
    best = np.argsort(-w, 1, kind="stable")[:, :4]
    share = np.take_along_axis(w, best, 1)
    share[share < .01] = 0
    best[share == 0] = 0
    return best.astype(np.uint8), (share / share.sum(1, keepdims=True)).astype(np.float32)


def triangles(p, q, n):
    """Each quad cut along its shorter diagonal, slivers dropped, each half facing the way its normals point."""
    a, b = np.linalg.norm(p[q[:, 0]] - p[q[:, 2]], axis=1), np.linalg.norm(p[q[:, 1]] - p[q[:, 3]], axis=1)
    t = np.where((a <= b)[:, None, None], q[:, [[0, 1, 2], [0, 2, 3]]], q[:, [[0, 1, 3], [1, 2, 3]]]).reshape(-1, 3)
    face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    t = np.where((face * n[t].sum(1)).sum(1, keepdims=True) < 0, t[:, ::-1], t)
    return t[np.linalg.norm(face, axis=1) > 1e-7]


def used(tris, *arrays):
    keep, back = np.unique(tris, return_inverse=True)
    return back.reshape(-1, 3), *(None if a is None else a[keep] for a in arrays)


meshes = {}
def add(key, tris, p, n, uv=None, joints=None, weights=None):
    meshes.setdefault(key, []).append(used(tris, p, n, uv, joints, weights))


for material, region, p, q, n, weigh in body.parts():
    bones = weigh(p)
    joints, weights = joints_of(bones, len(p))
    tris = triangles(p, q, n)
    if region:
        add((material, region, region), tris, p, n, None, joints, weights)
        continue
    share = lambda part, side: sum((bones.get(f"{b}.{side}", np.zeros(len(p))) for b in part), np.zeros(len(p)))
    of = [("arm.R", share(ARM, "R")), ("arm.L", share(ARM, "L")), ("leg.R", share(LEG, "R")), ("leg.L", share(LEG, "L"))]
    limb = np.stack([w[tris].mean(1) for _, w in of], 1)
    which = np.where(limb.max(1) > .5, limb.argmax(1), 4)
    for i, name in enumerate([*(r for r, _ in of), "torso"]):
        if (which == i).any():
            add((material, name, name), tris[which == i], p, n, None, joints, weights)
for material, region, name, p, q, n, uv in head.parts():
    add((material, region, name), triangles(p, q, n), p, n, uv)

# --- the GLB: one buffer, tightly packed; glTF's axes are the game's with x mirrored ---
data, views, accessors, gltf_meshes, nodes = bytearray(), [], [], [], []
def store(a, kind, component):
    data.extend(b"\0" * (-len(data) % 4))
    views.append({"buffer": 0, "byteOffset": len(data), "byteLength": a.nbytes})
    data.extend(a.tobytes())
    accessors.append({"bufferView": len(views) - 1, "componentType": component, "count": len(a.reshape(-1)) if kind == "SCALAR" else len(a), "type": kind,
                      **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" else {})})
    return len(accessors) - 1


FLOAT, SHORT, BYTE = 5126, 5123, 5121
count = {}
for (material, region, name), pieces in meshes.items():
    base, tris = 0, []
    for t, p, *_ in pieces:
        tris.append(t + base)
        base += len(p)
    p, n, uv, joints, weights = (None if pieces[0][i] is None else np.concatenate([x[i] for x in pieces]) for i in range(1, 6))
    tris = np.concatenate(tris).astype(np.uint16)
    flip = np.array([-1, 1, 1])
    attributes = {"POSITION": store((p * body.M * flip).astype(np.float32), "VEC3", FLOAT), "NORMAL": store((n * flip).astype(np.float32), "VEC3", FLOAT)}
    if uv is not None:
        attributes["TEXCOORD_0"] = store(uv.astype(np.float32), "VEC2", FLOAT)
    if joints is not None:
        attributes |= {"JOINTS_0": store(joints, "VEC4", BYTE), "WEIGHTS_0": store(weights, "VEC4", FLOAT)}
    nodes.append({"name": f"{material}|{region}|{name}", "mesh": len(gltf_meshes), **({"skin": 0} if joints is not None else {})})
    # Faces are kept counter-clockwise from outside once mirrored.
    gltf_meshes.append({"name": name, "primitives": [{"attributes": attributes, "indices": store(tris[:, ::-1].copy(), "SCALAR", SHORT)}]})
    count[f"{material}|{name}"] = len(tris)
first = len(nodes)
unbind = np.tile(np.eye(4, dtype=np.float32), (len(NAMES), 1, 1))
for i, at in enumerate(body.BONES.values()):
    x, y, z = (float(v) * body.M for v in at)
    nodes.append({"name": NAMES[i], "translation": [-x, y, z]})
    unbind[i, 3, :3] = [x, -y, -z]
gltf = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": gltf_meshes,
        "skins": [{"joints": list(range(first, len(nodes))), "inverseBindMatrices": store(unbind, "MAT4", FLOAT)}],
        "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(data) + -len(data) % 4}]}
data.extend(b"\0" * (-len(data) % 4))
text = json.dumps(gltf, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
OUT.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(data)) + struct.pack("<I4s", len(text), b"JSON") + text
                + struct.pack("<I4s", len(data), b"BIN\0") + data)
shared = sum(c for k, c in count.items() if not k.startswith("hair|") and "ponytail" not in k)
for style in head.STYLES:
    print(style, shared + sum(c for k, c in count.items() if f"|{style}-" in k), "triangles")
print({k: c for k, c in count.items()}, f"{OUT.stat().st_size // 1024} KB")
