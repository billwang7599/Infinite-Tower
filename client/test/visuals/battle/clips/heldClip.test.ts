import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { Quaternion, Vector3 } from "@babylonjs/core";
import type { Entity, Vec3 } from "@infinite-tower/shared";
import { setMotionClips } from "../../../../src/visuals/battle/clips/clip.js";
import { HELD_CLIPS } from "../../../../src/visuals/battle/clips/held.js";
import {
  carry, dodgeAt, heldAt, holdTime, sampleHeld, spanTime, turnBy, type HeldClipId, type HeldSample,
} from "../../../../src/visuals/battle/clips/heldClip.js";
import { react, reactionAt } from "../../../../src/visuals/battle/clips/reactions.js";
import { koboldHeld } from "../../../../src/visuals/enemies/kobold-swordsman/held.js";
import type { KoboldPose } from "../../../../src/visuals/enemies/kobold-swordsman/pose.js";

const close = (a: number, b: number, what: string, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, `${what}: ${a} vs ${b}`);
const size = (s: HeldSample): number => Math.max(Math.hypot(s.at.x, s.at.y, s.at.z), Math.hypot(s.turn.x, s.turn.y,
  s.turn.z), ...Object.values(s.joints).map((r) => Math.hypot(r.x, r.y, r.z)));
const apart = (a: HeldSample, b: HeldSample): number => {
  const d = (p: Vec3, q: Vec3 | undefined) => Math.hypot(p.x - (q?.x ?? 0), p.y - (q?.y ?? 0), p.z - (q?.z ?? 0));
  const names = new Set([...Object.keys(a.joints), ...Object.keys(b.joints)]) as Set<keyof HeldSample["joints"]>;
  return Math.max(d(a.at, b.at), d(a.turn, b.turn),
    ...[...names].map((n) => d(a.joints[n] ?? { x: 0, y: 0, z: 0 }, b.joints[n])));
};
const IDS = Object.keys(HELD_CLIPS) as HeldClipId[];

describe("held clips", () => {
  afterEach(() => setMotionClips(true));

  test("every one starts from nothing, so it never jumps in; reactions end at nothing, so they never jump out", () => {
    for (const id of IDS) {
      const clip = HELD_CLIPS[id];
      assert.ok(size(sampleHeld(clip, 0)) < 1e-3, `${id} starts still`);
      if (["pushed", "perfect", "parry"].includes(id)) {
        assert.ok(size(sampleHeld(clip, clip.phases.at(-1)!)) < 1e-3, `${id} ends still`);
      }
    }
  });

  test("a hold's loop has no seam and moves gently (under 0.75 rad or m a second)", () => {
    for (const id of IDS.filter((i) => HELD_CLIPS[i].kind === "hold")) {
      const clip = HELD_CLIPS[id], [, settled, end] = clip.phases as [number, number, number];
      assert.ok(apart(sampleHeld(clip, settled), sampleHeld(clip, end)) < 1e-3, `${id}: the loop meets itself`);
      const step = 1 / clip.fps;
      for (let t = settled + 2 * step; t < 3 * end; t += step) {
        const now = sampleHeld(clip, holdTime(clip, t, settled));
        const before = sampleHeld(clip, holdTime(clip, t - step, settled));
        assert.ok(apart(now, before) < 0.75 * step, `${id} at ${t.toFixed(3)} s: ${apart(now, before)}`);
      }
    }
  });

  test("a hold's way in is stretched to the time it's given; a span to its share", () => {
    const block = HELD_CLIPS.block, settled = block.phases[1]!;
    close(holdTime(block, 0.1, 0.2), settled / 2, "halfway in");
    close(holdTime(block, 0.2, 0.2), settled, "settled when given");
    close(holdTime(block, 0.2 + (block.phases[2]! - settled), 0.2), settled, "round the loop");
    close(spanTime(HELD_CLIPS.stagger, 0.5), HELD_CLIPS.stagger.phases[1]! / 2, "a span's middle");
    close(spanTime(HELD_CLIPS.stagger, 2), HELD_CLIPS.stagger.phases[1]!, "held at its end past it");
  });

  test("off with ?motion=code: none plays and no reaction starts", () => {
    setMotionClips(false);
    assert.equal(heldAt("block", { t: 1 }), null);
    assert.equal(dodgeAt(0.5, { x: 0, z: 1 }), null);
    const scene = {};
    react(scene, 1 as Entity, "pushed", 0.3);
    setMotionClips(true);
    assert.equal(reactionAt(scene, 1 as Entity, 0.05), null);
  });

  test("a reaction plays over its own time, aged by its fighter's frames, then is forgotten", () => {
    const scene = {}, e = 3 as Entity;
    react(scene, e, "perfect", 0.22);
    const mid = reactionAt(scene, e, 0.04);
    assert.ok(mid && size(mid) > 0.01, "playing");
    assert.ok(apart(mid, heldAt("perfect", { share: 0.04 / 0.22 })!) < 1e-9, "at its share of its time");
    assert.equal(reactionAt(scene, 4 as Entity, 0.04), null, "only its own fighter");
    assert.equal(reactionAt(scene, e, 0.2), null, "over");
    assert.equal(reactionAt(scene, e, 0.01), null, "forgotten");
  });

  test("turns as Babylon's Euler does", () => {
    const r = { x: 0.3, y: -0.7, z: 0.45 }, v = { x: 0.2, y: 0.9, z: -0.4 };
    const q = Quaternion.RotationYawPitchRoll(r.y, r.x, r.z), want = new Vector3(v.x, v.y, v.z).applyRotationQuaternion(q);
    const got = turnBy(v, r);
    for (const a of ["x", "y", "z"] as const) close(got[a], want[a], a);
  });

  test("a carry moves what's held as one: the hands keep their distance, a blade its angle to the other", () => {
    const held = { hand: { x: 0.2, y: 1.1, z: 0.3 }, blade: { x: -1, y: 0.1, z: 0.2 }, edge: { x: 0, y: 0, z: 1 },
      offHand: { x: -0.1, y: 1.05, z: 0.32 }, off: { blade: { x: 0.5, y: 0.8, z: 0.3 }, edge: { x: 0, y: 0, z: 1 } } };
    const s = { at: { x: 0.01, y: -0.02, z: -0.05 }, turn: { x: -0.12, y: 0.1, z: 0.05 }, joints: {} };
    const moved = carry(held, s);
    const gap = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    close(gap(moved.hand, moved.offHand!), gap(held.hand, held.offHand), "hands apart as before");
    const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
    close(dot(moved.blade, moved.off!.blade), dot(held.blade, held.off.blade), "blades as crossed as before");
    close(moved.hand.z, held.hand.z - 0.05, "the sword hand moved by `at`");
    const shield = carry(held, s, 1, true);
    assert.deepEqual([shield.hand, shield.blade], [held.hand, held.blade], "a raised shield moves alone");
    close(shield.offHand!.z, held.offHand.z - 0.05, "the shield moved by `at`");
  });

  test("a dodge leans the way it goes, blending its ways; a side dodge to the left is the right one mirrored", () => {
    const right = dodgeAt(0.6, { x: 1, z: 0 })!, left = dodgeAt(0.6, { x: -1, z: 0 })!;
    close(left.joints.root!.z, -right.joints.root!.z, "rolled the other way");
    close(left.joints["thigh.L"]!.z, -right.joints["thigh.R"]!.z, "the other leg out");
    const half = dodgeAt(0.6, { x: Math.SQRT1_2, z: Math.SQRT1_2 })!, ahead = dodgeAt(0.6, { x: 0, z: 1 })!;
    close(half.joints.root!.x, (ahead.joints.root!.x + right.joints.root!.x) / 2, "half of each");
  });
});

describe("a Kobold's held clips", () => {
  const still = (): KoboldPose => ({
    blade: { x: 0, y: 1, z: 0 }, edge: { x: 0, y: 0, z: 1 }, bladeExact: false, hand: { x: 0.2, y: 0.9, z: 0.2 },
    offHand: { x: -0.3, y: 0.6, z: 0.2 }, off: null, twist: 0, hipTwist: 0, bend: 0, lean: -0.3, roll: 0.1,
    rollRate: 12, yOff: 0, stars: false,
  });
  const o = { t: 0, k: 0, guard: 0, shield: false, guardTime: 0, guardShiftTime: 0.2, onGrip: 0, reaction: null };

  test("staggered, its clip takes over the lean and roll made in code, over the stagger's own time", () => {
    const p = still();
    koboldHeld(p, { ...o, state: "staggered", k: 0.12 });
    const s = heldAt("stagger", { share: 0.12 })!;
    close(p.lean, s.joints.root!.x, "its lean");
    close(p.roll, s.joints.root!.z, "its roll");
  });

  test("its held block plays as far as the guard is up; on guard, nothing", () => {
    const up = still(), half = still(), down = still();
    koboldHeld(up, { ...o, state: "approach", guard: 1, guardTime: 0.1 });
    koboldHeld(half, { ...o, state: "approach", guard: 0.5, guardTime: 0.1 });
    koboldHeld(down, { ...o, state: "approach" });
    assert.deepEqual(down, still(), "untouched");
    close(half.lean - still().lean, (up.lean - still().lean) / 2, "half as far");
  });
});
