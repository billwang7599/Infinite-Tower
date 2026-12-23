import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LOOK_OPTIONS } from "@infinite-tower/shared";
import { BATTLE_BUILDS } from "../../../../src/gfx/look/body.js";
import { JOINT_LIMITS } from "../../../../src/visuals/battle/armBend.js";
import { JOINT_RADII, SHAPES, type BodyPart } from "../../../../src/visuals/battle/person/body.js";
import { HEAD } from "../../../../src/visuals/battle/person/head.js";
import { CLIPS, legDrop } from "../../../../src/visuals/battle/person/pose.js";
import { ROUNDNESS, sectionAt } from "../../../../src/visuals/battle/person/loft.js";
import { M_PER_PX, restAt, restInModel, scaleOf, type JointName } from "../../../../src/visuals/battle/person/skeleton.js";
import { SPRITE_SIZE } from "../../../../src/visuals/battle/pose.js";

type P = { x: number; y: number; z: number };
const px = (j: JointName) => restInModel(j, "medium").y / M_PER_PX;
const bone = (child: JointName) => -restAt(child, "medium").y / M_PER_PX;

/** Whether `p` (px, in the piece's joint's frame) is inside the piece. */
function inside(part: BodyPart, body: (typeof LOOK_OPTIONS.body)[number], p: P): boolean {
  const shape = SHAPES[part], sections = shape.sections(BATTLE_BUILDS[body]), r = shape.roundness ?? ROUNDNESS;
  // A piece lofted ahead has its loft's y along the joint's +z and its z down.
  const q = shape.ahead ? { x: p.x, y: p.z, z: -p.y } : p;
  if (q.y < sections[0]!.y || q.y > sections.at(-1)!.y) return false;
  const s = sectionAt(sections, q.y);
  return (Math.abs(q.x - (s.dx ?? 0)) / s.x) ** r + (Math.abs(q.z - (s.dz ?? 0)) / s.z) ** r < 1;
}

/** Points on a ball of radius `r` about `at`, and its middle. */
function ball(at: P, r: number): P[] {
  const points: P[] = [at];
  for (let i = 0; i <= 8; i++) {
    const up = Math.cos((Math.PI * i) / 8), ring = Math.sin((Math.PI * i) / 8);
    for (let k = 0; k < 16; k++) {
      const a = (2 * Math.PI * k) / 16;
      points.push({ x: at.x + r * ring * Math.sin(a), y: at.y + r * up, z: at.z + r * ring * Math.cos(a) });
    }
  }
  return points;
}

const turnX = (p: P, a: number): P =>
  ({ x: p.x, y: p.y * Math.cos(a) - p.z * Math.sin(a), z: p.y * Math.sin(a) + p.z * Math.cos(a) });
const turnZ = (p: P, a: number): P =>
  ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a), z: p.z });

const thick = (b: (typeof BATTLE_BUILDS)[keyof typeof BATTLE_BUILDS]) => ({ arm: b.arm, leg: b.hip / 2 + 0.1 });

// Each joint: the piece above it (with the joint's place in that piece's frame), the piece below (the joint at its
// own origin), its radius, and how far it bends (the arm's from the joint limits the clips are held to; the legs'
// past the deepest crouch and stride).
const JOINTS = [
  { name: "elbow", upper: "upperArm", at: () => -bone("forearm.R"), lower: "forearm", limb: "arm",
    bendRad: JOINT_LIMITS.elbowFoldRad },
  { name: "wrist", upper: "forearm", at: () => -bone("hand.R"), lower: "hand", limb: "arm",
    bendRad: JOINT_LIMITS.wristRad },
  { name: "knee", upper: "thigh", at: () => -bone("shin.R"), lower: "shin", limb: "leg", bendRad: 2.4 },
  { name: "ankle", upper: "shin", at: () => -bone("foot.R"), lower: "foot", limb: "leg", bendRad: 0.6 },
] as const;

describe("the person's limbs", () => {
  test("hold their joint's ball on both sides of every joint, so no bend in any clip opens a gap", () => {
    for (const body of LOOK_OPTIONS.body) {
      const t = thick(BATTLE_BUILDS[body]);
      for (const j of JOINTS) {
        const r = t[j.limb] * JOINT_RADII[j.name] * 0.97;
        // The piece below turns about the joint; the ball stays where it is, in both pieces however it turns.
        for (const p of ball({ x: 0, y: j.at(), z: 0 }, r)) {
          assert.ok(inside(j.upper, body, p), `${body} ${j.name}: the ${j.upper} at ${JSON.stringify(p)}`);
        }
        for (let step = 0; step <= 6; step++) {
          for (const turn of [turnX, turnZ]) {
            const a = (j.bendRad * step) / 6;
            for (const p of ball({ x: 0, y: 0, z: 0 }, r)) {
              // A point of the ball, in the turned lower piece's frame.
              assert.ok(inside(j.lower, body, turn(p, -a)), `${body} ${j.name} bent ${a.toFixed(2)}: the ${j.lower}`);
            }
          }
        }
      }
    }
  });

  test("the upper arm's top and the thigh's top are round about the shoulder and hip, under the shoulder and pelvis", () => {
    for (const body of LOOK_OPTIONS.body) {
      const t = thick(BATTLE_BUILDS[body]);
      for (const p of ball({ x: 0, y: 0, z: 0 }, t.arm * JOINT_RADII.shoulder * 0.97)) {
        assert.ok(inside("upperArm", body, p) && inside("shoulder", body, p), `${body} shoulder`);
      }
      for (const p of ball({ x: 0, y: 0, z: 0 }, t.leg * JOINT_RADII.hip * 0.97)) assert.ok(inside("thigh", body, p));
      const hip = restAt("thigh.R", body);
      assert.ok(inside("pelvis", body, { x: hip.x / M_PER_PX, y: 0, z: 0 }), `${body} hip joint in the pelvis`);
    }
  });

  test("taper: each limb piece is widest along its length and narrows to the joint below", () => {
    for (const part of ["upperArm", "forearm", "thigh", "shin"] as const) {
      const sections = SHAPES[part].sections(BATTLE_BUILDS.medium), widest = Math.max(...sections.map((s) => s.x));
      const lower = JOINTS.find((j) => j.upper === part)!;
      assert.ok(sectionAt(sections, lower.at()).x < widest * 0.8, part);
    }
  });
});

// In between toy-like and athletic (Bill's pick): the head a little big, the arms and legs long, measured in head
// heights, with the usual landmarks of a human body.
describe("the person's proportions", () => {
  const headPx = 2 * HEAD.y * scaleOf("head"), hip = px("hips"), tall = px("head") + (HEAD.middlePx + HEAD.y) * scaleOf("head");

  test("about five heads tall: the head a little big, not a toy's", () => {
    assert.ok(tall / headPx >= 4.5 && tall / headPx <= 5.5, `${(tall / headPx).toFixed(2)} heads tall`);
    assert.ok(tall * M_PER_PX <= SPRITE_SIZE, "within the sprite's height");
  });

  test("legs over two heads long, the knee about halfway down", () => {
    assert.ok(hip / headPx >= 2 && hip / headPx <= 2.6, `legs ${(hip / headPx).toFixed(2)} heads`);
    const knee = (hip - px("shin.R")) / hip;
    assert.ok(knee >= 0.4 && knee <= 0.55, `knee ${knee.toFixed(2)} of the way down`);
    const ratio = bone("shin.R") / bone("foot.R");
    assert.ok(ratio >= 0.9 && ratio <= 1.25, `thigh to shin ${ratio.toFixed(2)}`);
  });

  test("hanging, the elbow is at the waist and the hand about halfway down the thigh", () => {
    assert.ok(Math.abs(px("forearm.R") - px("spine")) <= 2.5, "elbow at the waist");
    const midThigh = (hip + px("shin.R")) / 2;
    assert.ok(Math.abs(px("hand.R") - midThigh) <= 0.15 * bone("shin.R"), "hand about halfway down the thigh");
    const ratio = bone("forearm.R") / bone("hand.R");
    assert.ok(ratio >= 0.85 && ratio <= 1.15, `upper arm to forearm ${ratio.toFixed(2)}`);
  });

  test("shoulders wider than the head", () => {
    assert.ok(restAt("upper_arm.R", "skinny").x / M_PER_PX > HEAD.x * scaleOf("head"));
  });

  test("feet a believable length, flat on the ground", () => {
    const sections = SHAPES.foot.sections(BATTLE_BUILDS.medium);
    const length = sections.at(-1)!.y - sections[0]!.y;
    assert.ok(length / tall >= 0.12 && length / tall <= 0.17, `foot ${(length / tall).toFixed(2)} of the height`);
    const ankle = px("foot.R");
    for (const s of sections) assert.ok(Math.abs(s.dz! + s.z - ankle) < 1e-9, "sole on the ground");
  });
});

describe("the person's stance", () => {
  const leg = (side: "R" | "L") => {
    const j = CLIPS.idle.joints, at = (name: keyof typeof j, axis: "x" | "y" | "z") =>
      (j[name] as Partial<Record<"x" | "y" | "z", readonly number[]>> | undefined)?.[axis]?.[0] ?? 0;
    const thigh = { x: at(`thigh.${side}`, "x"), y: at(`thigh.${side}`, "y"), z: at(`thigh.${side}`, "z") };
    const shin = { x: at(`shin.${side}`, "x"), y: 0, z: 0 };
    return { thigh, shin, foot: at(`foot.${side}`, "x"),
      aheadM: -(bone("shin.R") * Math.sin(thigh.x) + bone("foot.R") * Math.sin(thigh.x + shin.x)) * M_PER_PX };
  };

  test("standing guard: knees soft, both feet down and flat, the off hand's foot ahead of the sword hand's", () => {
    const right = leg("R"), left = leg("L");
    // The body sinks by the less-bent leg's rise: alike, neither foot floats.
    assert.ok(Math.abs(legDrop(right.thigh, right.shin) - legDrop(left.thigh, left.shin)) < 0.001, "feet both down");
    for (const l of [right, left]) {
      assert.ok(l.shin.x > 0.25, "knee bent");
      assert.ok(Math.abs(l.thigh.x + l.shin.x + l.foot) < 0.01, "foot flat");
    }
    assert.ok(left.aheadM - right.aheadM > 0.08, "feet apart, the off hand's ahead");
    assert.ok(right.thigh.z > 0 && left.thigh.z < 0, "feet apart side to side");
  });
});
