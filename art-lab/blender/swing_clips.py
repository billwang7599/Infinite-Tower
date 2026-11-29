"""Author the sword swings as Blender actions on the game's skeleton and bake them for the client.

Run from the repo root (Blender isn't on PATH on macOS):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art-lab/blender/swing_clips.py -- \
        client/src/visuals/battle/clips/swings.ts [out.blend] [render_dir]

It builds the rig (the joints of client/src/visuals/battle/person/skeleton.ts, at the medium body's places), a hand
control the right arm reaches for by IK and a tip control the sword aims at, keys each swing on them and the body's
joints, then samples every action and writes the TypeScript data file. With `out.blend` it saves the scene, so the
curves can be opened and edited in Blender's Graph Editor; `--from <file.blend>` bakes an edited scene instead of
the keys in swing_keys.py. With `render_dir` it renders a still strip per swing from the first-person eye (no mesh:
bones as sticks, the sword as a bar), a fallback look at the motion without the game.

The keys (swing_keys.py) are in seconds of each swing's reference: the sword's own light, heavy or stab at the
minimum strength. The client stretches each phase to the swing actually playing, so the data never decides a
timing: the wind-up ends exactly at the drive, the blade crosses ahead in the live window.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FROM = ARGS[ARGS.index("--from") + 1] if "--from" in ARGS else None
POSITIONAL = [a for i, a in enumerate(ARGS) if a != "--from" and (i == 0 or ARGS[i - 1] != "--from")]
OUT_TS = POSITIONAL[0] if POSITIONAL else "client/src/visuals/battle/clips/swings.ts"
OUT_BLEND = POSITIONAL[1] if len(POSITIONAL) > 1 else None
RENDER_DIR = POSITIONAL[2] if len(POSITIONAL) > 2 else None

PX = 1.8 / 64  # SPRITE_SIZE / VIEWS.battle.width
FPS = 60  # the bake's samples a second; keys are in seconds
REACH_M = 13.2 * PX  # upper arm + forearm: the client's PersonBuild.reachM for the medium body
# The joints the client poses from a clip (person/pose.ts POSED_JOINTS); the arms are reached by IK there too.
POSED = ["root", "hips", "spine", "chest", "neck", "thigh.R", "thigh.L", "shin.R", "shin.L"]

UPPER_ARM, FOREARM, THIGH, SHIN = 6.6, 6.6, 6, 5.5
JOINTS = [
    ("root", None, (0, 0, 0)), ("hips", "root", (0, 14, 0)), ("spine", "hips", (0, 6, 0)),
    ("chest", "spine", (0, 6, 0)), ("neck", "chest", (0, 5.6, 0)), ("head", "neck", (0, 2.9, 0)),
    ("upper_arm.R", "chest", (7, 2.4, 0)), ("forearm.R", "upper_arm.R", (0, -UPPER_ARM, 0)),
    ("hand.R", "forearm.R", (0, -FOREARM, 0)),
    ("upper_arm.L", "chest", (-7, 2.4, 0)), ("forearm.L", "upper_arm.L", (0, -UPPER_ARM, 0)),
    ("hand.L", "forearm.L", (0, -FOREARM, 0)),
    ("thigh.R", "hips", (3.3, 0, 0)), ("shin.R", "thigh.R", (0, -THIGH, 0)), ("foot.R", "shin.R", (0, -SHIN, 0)),
    ("thigh.L", "hips", (-3.3, 0, 0)), ("shin.L", "thigh.L", (0, -THIGH, 0)), ("foot.L", "shin.L", (0, -SHIN, 0)),
]


def to_blender(x, y, z):
    """Game (+x right, +y up, +z ahead) to Blender (the figure faces -Y, its right is -X, Z up)."""
    return Vector((-x, -z, y))


def to_game(v):
    return (-v.x, v.z, -v.y)


# A turn in the game's frame is this mirror of Blender's (the x axis flips), so Euler x stays and y, z change sign;
# Babylon applies z, then x, then y, which is Blender's ZXY.
def euler_to_game(q):
    e = q.to_euler("ZXY")
    return (e.x, -e.y, -e.z)


def euler_from_game(x, y, z):
    from mathutils import Euler
    return Euler((x, -y, -z), "ZXY")


# --- the swings: their keys are in swing_keys.py -------------------------------------------------------------
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from swing_keys import all_clips  # noqa: E402

CLIPS = all_clips()

TIP_M = 0.6  # how far out along the blade the tip control sits: far enough to aim, near enough to key in arcs


# --- the scene ---------------------------------------------------------------------------------------------------
def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    world_at = {}
    for name, parent, off in JOINTS:
        world_at[name] = (world_at[parent] if parent else Vector()) + to_blender(*(c * PX for c in off))
    data = bpy.data.armatures.new("Rig")
    rig = bpy.data.objects.new("Rig", data)
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, _ in JOINTS:
        b = data.edit_bones.new(name)
        b.head = world_at[name]
        b.tail = world_at[name] + Vector((0, 0, 0.06))  # every bone points up, roll 0: rest frames are the model's
        b.roll = 0
        if parent:
            b.parent = data.edit_bones[parent]
    # The arm bones run shoulder to elbow to wrist, so IK can bend them.
    for s in ("R", "L"):
        data.edit_bones[f"upper_arm.{s}"].tail = world_at[f"forearm.{s}"]
        data.edit_bones[f"forearm.{s}"].tail = world_at[f"hand.{s}"]
        data.edit_bones[f"forearm.{s}"].use_connect = True
    sword = data.edit_bones.new("sword")
    sword.head = world_at["hand.R"]
    sword.tail = world_at["hand.R"] + Vector((0, -1.0, 0))
    sword.parent = data.edit_bones["hand.R"]
    bpy.ops.object.mode_set(mode="OBJECT")

    hand_ctrl = bpy.data.objects.new("hand_ctrl", None)
    tip_ctrl = bpy.data.objects.new("tip_ctrl", None)
    for o in (hand_ctrl, tip_ctrl):
        o.empty_display_size = 0.05
        scene.collection.objects.link(o)
    bpy.ops.object.mode_set(mode="POSE")
    for pb in rig.pose.bones:
        pb.rotation_mode = "ZXY"
    ik = rig.pose.bones["forearm.R"].constraints.new("IK")
    ik.target, ik.chain_count = hand_ctrl, 2
    ik.pole_target, ik.pole_angle = None, 0
    aim = rig.pose.bones["sword"].constraints.new("DAMPED_TRACK")
    aim.target, aim.track_axis = tip_ctrl, "TRACK_Y"
    bpy.ops.object.mode_set(mode="OBJECT")
    return scene, rig, hand_ctrl, tip_ctrl


def key_swing(scene, rig, hand_ctrl, tip_ctrl, clip, phases, keys):
    act = bpy.data.actions.new(f"swing:{clip}")
    ctrl_act = bpy.data.actions.new(f"swing:{clip}.ctrl")
    tip_act = bpy.data.actions.new(f"swing:{clip}.tip")
    for a in (act, ctrl_act, tip_act):
        a.use_fake_user = True
    act["phases"] = phases
    rig.animation_data_create().action = act
    hand_ctrl.animation_data_create().action = ctrl_act
    tip_ctrl.animation_data_create().action = tip_act
    for t, k in keys:
        frame = t * FPS
        hand = Vector(k["hand"])
        blade = Vector(k["blade"]).normalized()
        hand_ctrl.location = to_blender(*hand)
        tip_ctrl.location = to_blender(*(hand + blade * TIP_M))
        hand_ctrl.keyframe_insert("location", frame=frame)
        tip_ctrl.keyframe_insert("location", frame=frame)
        for name in POSED:
            pb = rig.pose.bones[name]
            pb.rotation_euler = euler_from_game(*k["body"].get(name, (0, 0, 0)))
            pb.keyframe_insert("rotation_euler", frame=frame, group=name)
    # Auto-clamped Béziers: smooth through each key, flat at the ends and at turning points (no overshoot).
    for a in (act, ctrl_act, tip_act):
        for fc in a.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"
            fc.update()
    return act, ctrl_act, tip_act


def use(rig, hand_ctrl, tip_ctrl, clip):
    rig.animation_data.action = bpy.data.actions[f"swing:{clip}"]
    hand_ctrl.animation_data.action = bpy.data.actions[f"swing:{clip}.ctrl"]
    tip_ctrl.animation_data.action = bpy.data.actions[f"swing:{clip}.tip"]


def phases_of(clip):
    return list(bpy.data.actions[f"swing:{clip}"]["phases"])


def clip_ids():
    """The swings in the scene, by their clip ids ("light.trbl", "stab")."""
    names = [a.name for a in bpy.data.actions]
    return [n[6:] for n in names if n.startswith("swing:") and not n.endswith((".ctrl", ".tip"))]


def bake(scene, rig, hand_ctrl, tip_ctrl, clip):
    """Every 1/FPS s: the hand and blade in the root's frame (as the client's IK reads them), and the posed joints."""
    use(rig, hand_ctrl, tip_ctrl, clip)
    shoulder = Vector((7 * PX, 28.4 * PX, 0))  # upper_arm.R at rest, in the game's frame
    phases = phases_of(clip)
    n = round(phases[4] * FPS) + 1
    out = {"phases": phases, "hand": [], "blade": [], "joints": {name: [] for name in POSED}}
    for i in range(n):
        scene.frame_set(i)
        bpy.context.view_layer.update()
        root_pb = rig.pose.bones["root"]
        # The root's pose (its lean) without its rest frame, which points the bone up.
        root_inv = (rig.matrix_world @ root_pb.matrix @ root_pb.bone.matrix_local.inverted()).inverted()
        hand_w = hand_ctrl.matrix_world.translation
        tip_w = tip_ctrl.matrix_world.translation
        hand = Vector(to_game(root_inv @ hand_w))
        blade = Vector(to_game(root_inv.to_3x3() @ (tip_w - hand_w))).normalized()
        rel = (hand - shoulder) / REACH_M
        out["hand"] += [round(c, 4) for c in rel]
        out["blade"] += [round(c, 4) for c in blade]
        for name in POSED:
            pb = rig.pose.bones[name]
            out["joints"][name] += [round(c, 4) for c in euler_to_game(pb.matrix_basis.to_quaternion())]
    return out


def write_ts(path, clips):
    lines = [
        "// Generated by art-lab/blender/swing_clips.py from its Blender actions; don't edit by hand, run it again.",
        'import type { SwingClips } from "./clip.js";',
        "",
        "export const SWING_CLIPS: SwingClips = {",
    ]

    def clip_lines(c, pad):
        out = [f"{pad}phases: {json.dumps([round(p, 5) if p else 0 for p in c['phases']])}, fps: {FPS},",
               f"{pad}hand: {json.dumps(c['hand'], separators=(',', ':'))},",
               f"{pad}blade: {json.dumps(c['blade'], separators=(',', ':'))},", f"{pad}joints: {{"]
        for name, values in c["joints"].items():
            if any(abs(v) > 1e-4 for v in values):
                out.append(f"{pad}  {json.dumps(name)}: {json.dumps(values, separators=(',', ':'))},")
        return out + [f"{pad}}},"]

    def set_lines(prefix, pad):
        """One hand's set ("" for one hand, "two." for both): slashes by attack and way, then the stab."""
        out = []
        for attack in ("light", "heavy"):
            out.append(f"{pad}{attack}: {{")
            for clip, c in clips.items():
                if clip.startswith(prefix + attack + "."):
                    out += [f"{pad}  {clip.split('.')[-1]}: {{", *clip_lines(c, pad + "    "), f"{pad}  }},"]
            out.append(f"{pad}}},")
        if prefix + "stab" in clips:
            out += [f"{pad}stab: {{", *clip_lines(clips[prefix + "stab"], pad + "  "), f"{pad}}},"]
        return out

    lines += set_lines("", "  ")
    if any(clip.startswith("two.") for clip in clips):
        lines += ["  // One blade in both hands: its own cuts, the hilt riding where both arms reach.", "  two: {",
                  *set_lines("two.", "    "), "  },"]
    lines += ["};", ""]
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w") as f:
        f.write("\n".join(lines))
    print("WROTE", path, os.path.getsize(path))


def render_strips(scene, rig, hand_ctrl, tip_ctrl, out_dir):
    """Stills from the first-person eye (client firstPerson.ts POSED_FOR: 12° down, 75° tall view, 16:9)."""
    os.makedirs(out_dir, exist_ok=True)
    cam = bpy.data.objects.new("Eye", bpy.data.cameras.new("Eye"))
    scene.collection.objects.link(cam)
    cam.location = to_blender(0, 1.2832, -0.3913)
    cam.rotation_euler = (to_blender(0, 1.2832 - 0.2079, -0.3913 + 0.9781) - cam.location).to_track_quat("-Z", "Y")\
        .to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(75)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 640, 360
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "FLAT"
    scene.display.shading.color_type = "OBJECT"
    world = bpy.data.worlds.new("W")
    world.color = (0.13, 0.14, 0.16)
    scene.world = world
    # Sticks for the bones the eye might see, and the sword as a long bar on its bone.
    sticks = []
    for name, w, colour in (("upper_arm.R", 0.07, (0.8, 0.6, 0.5, 1)), ("forearm.R", 0.06, (0.8, 0.6, 0.5, 1)),
                            ("sword", 0.025, (0.85, 0.88, 0.92, 1))):
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (w, 1.0 if name == "sword" else 0.185, w)
        o.location = (0, 0.5 if name == "sword" else 0.0925, 0)
        bpy.ops.object.transform_apply(location=True, scale=True)
        o.parent, o.parent_type, o.parent_bone = rig, "BONE", name
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.location = (0, -rig.data.bones[name].length, 0)
        o.color = colour
        sticks.append(o)
    paths = []
    for clip in clip_ids():
        use(rig, hand_ctrl, tip_ctrl, clip)
        p = phases_of(clip)
        for t in (p[0], 0.5 * p[1], p[1], (p[1] + p[2]) / 2, p[2], (p[2] + p[3]) / 2, p[3], p[4]):
            scene.frame_set(int(t * FPS), subframe=t * FPS % 1)
            path = os.path.join(out_dir, f"blender-{clip}-{int(t * 1000):04d}ms.png")
            scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
            paths.append(path)
    print("RENDERED", len(paths))


def main():
    if FROM:
        bpy.ops.wm.open_mainfile(filepath=FROM)
        scene = bpy.context.scene
        rig, hand_ctrl, tip_ctrl = (bpy.data.objects[n] for n in ("Rig", "hand_ctrl", "tip_ctrl"))
    else:
        scene, rig, hand_ctrl, tip_ctrl = build_scene()
        for clip, (phases, keys) in CLIPS.items():
            key_swing(scene, rig, hand_ctrl, tip_ctrl, clip, phases, keys)
    write_ts(OUT_TS, {clip: bake(scene, rig, hand_ctrl, tip_ctrl, clip) for clip in clip_ids()})
    if OUT_BLEND:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT_BLEND))
    if RENDER_DIR:
        render_strips(scene, rig, hand_ctrl, tip_ctrl, RENDER_DIR)


# held_clips.py imports the rig from here.
if __name__ == "__main__":
    main()
