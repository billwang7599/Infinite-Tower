import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { CHAIN, FIXED_DT, SWING_DIRS, type SwingData, type SwingDir } from "@infinite-tower/shared";
import {
  clipFor, phaseTime, sampleClip, setMotionClips, swingClipPose, swingKnots, type SwingClip,
} from "../../../../src/visuals/battle/clips/clip.js";
import { motionClipsIn } from "../../../../src/visuals/battle/clips/flag.js";
import { SWING_CLIPS } from "../../../../src/visuals/battle/clips/swings.js";
import { cutStart, wayCut } from "../../../../src/visuals/battle/weapons.js";
import { swingAt } from "../../../fixtures/swings.js";

const PHASES = [0, 0.4, 0.7, 0.8, 0.9];
const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const length = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);

describe("phaseTime: a swing's time on the clip's reference swing", () => {
  const shapes = [
    [0, 0.4, 0.7, 0.8, 0.9], [0, 0.25, 0.45, 0.55, 0.6], [0, 0.6, 1.1, 1.25, 1.6], [0, 0.4, 0.5, 0.9, 0.95],
  ];

  test("every phase boundary lands on the reference's: the wind-up ends at the drive, the hit at the live window", () => {
    for (const knots of shapes) knots.forEach((t, i) => close(phaseTime(knots, PHASES, t), PHASES[i]!));
  });

  test("the reference swing itself plays as authored", () => {
    for (let t = 0; t <= 0.9; t += 0.013) close(phaseTime(PHASES, PHASES, t), t);
  });

  test("never runs backwards and holds before and after", () => {
    for (const knots of shapes) {
      let last = -Infinity;
      for (let t = -0.1; t < knots[4]! + 0.1; t += 0.001) {
        const tau = phaseTime(knots, PHASES, t);
        assert.ok(tau >= last - 1e-12, `backwards at ${t}`);
        last = tau;
      }
      close(phaseTime(knots, PHASES, -1), 0);
      close(phaseTime(knots, PHASES, 99), 0.9);
    }
  });

  test("its speed doesn't jump at a boundary when the phases stretch by different amounts (no pop)", () => {
    const knots = [0, 0.25, 0.45, 0.55, 0.6], h = 1e-6;
    for (const at of knots.slice(1, 4)) {
      const before = (phaseTime(knots, PHASES, at) - phaseTime(knots, PHASES, at - h)) / h;
      const after = (phaseTime(knots, PHASES, at + h) - phaseTime(knots, PHASES, at)) / h;
      assert.ok(Math.abs(before - after) < 1e-3 * Math.max(1, before), `${before} vs ${after} at ${at}`);
    }
  });
});

describe("swingKnots", () => {
  test("are the swing's steps in seconds, always rising", () => {
    const swing = swingAt("light", "trbl", 0);
    assert.deepEqual(swingKnots(swing),
      [0, swing.driveAt, swing.liveAt, swing.liveUntil, swing.endAt].map((s) => s * FIXED_DT));
    const flat = swingKnots({ ...swing, driveAt: 0, liveUntil: swing.liveAt });
    for (let i = 1; i < flat.length; i++) assert.ok(flat[i]! > flat[i - 1]!);
  });
});

const CLIP: SwingClip = {
  phases: [0, 0.01, 0.02, 0.03, 1 / 30], fps: 60,
  hand: [0, 0, 0, 1, 0, 0, 1, 1, 0], blade: [0, 1, 0, 1, 0, 0, 0, 0, 1], joints: { hips: [0, 0, 0, 0, 0.2, 0, 0, 0.4, 0] },
};

describe("sampleClip", () => {
  test("is the sample on a sample, and between them goes between", () => {
    const at0 = sampleClip(CLIP, 0), mid = sampleClip(CLIP, 0.5 / 60);
    assert.deepEqual(at0.hand, { x: 0, y: 0, z: 0 });
    close(mid.hand.x, 0.5);
    close(mid.joints.hips!.y, 0.1);
    close(sampleClip(CLIP, 2 / 60).hand.y, 1);
  });

  test("the blade stays a unit way between samples", () => {
    for (let t = 0; t <= 2 / 60; t += 0.001) close(length(sampleClip(CLIP, t).blade), 1, 1e-9);
  });
});

describe("the baked swings", () => {
  const all: [string, SwingClip][] = [
    ...(["light", "heavy"] as const).flatMap((attack) =>
      Object.entries(SWING_CLIPS[attack]).map(([way, clip]): [string, SwingClip] => [`${attack} ${way}`, clip])),
    ...(SWING_CLIPS.stab ? [["stab", SWING_CLIPS.stab] as [string, SwingClip]] : []),
  ];

  test("every slash, light and heavy, has a clip of its own, and so does the stab", () => {
    for (const attack of ["light", "heavy"] as const) {
      assert.deepEqual(Object.keys(SWING_CLIPS[attack]).sort(), [...SWING_DIRS].sort(), attack);
    }
    assert.ok(SWING_CLIPS.stab);
  });

  for (const [name, clip] of all) {
    test(`${name}: every sample is there`, () => {
      const n = Math.round(clip.phases[4]! * clip.fps) + 1;
      assert.equal(clip.hand.length, 3 * n);
      assert.equal(clip.blade.length, 3 * n);
      for (const values of Object.values(clip.joints)) assert.equal(values.length, 3 * n);
    });
  }

  for (const attack of ["light", "heavy"] as const) {
    for (const [way, clip] of Object.entries(SWING_CLIPS[attack])) {
      test(`${attack} ${way}: the tell is true: wound up back on its start's side, the blade crosses ahead live`, () => {
        const [, drive, live, until] = clip.phases as [number, number, number, number, number];
        const coiled = sampleClip(clip, drive).blade, hit = sampleClip(clip, (live + until) / 2).blade;
        const start = cutStart(wayCut(way as SwingDir, true)), l = Math.hypot(start.x, start.y);
        assert.ok((coiled.x * start.x + coiled.y * start.y) / l > 0.5 && coiled.z < 0, `coiled ${JSON.stringify(coiled)}`);
        assert.ok(hit.z > 0.8, `hit ${JSON.stringify(hit)}`);
      });
    }
  }

  test("the stab points ahead from its wind-up through its live window", () => {
    const clip = SWING_CLIPS.stab!, [, drive, live, until] = clip.phases as [number, number, number, number, number];
    for (const t of [drive, live, (live + until) / 2, until]) assert.ok(sampleClip(clip, t).blade.z > 0.8, `at ${t}`);
  });
});

describe("clipFor and swingClipPose", () => {
  afterEach(() => setMotionClips(true));
  const light = (way: SwingData["way"], step = 0) => swingAt("light", way, step);

  test("only with clips on (the default): each slash its attack's own, any stab the stab", () => {
    setMotionClips(false);
    assert.equal(clipFor(light("trbl"), 1), null);
    assert.equal(clipFor(light("stab"), 1), null);
    setMotionClips(true);
    assert.equal(clipFor(light("trbl"), 1), SWING_CLIPS.light.trbl);
    assert.equal(clipFor(swingAt("heavy", "trbl", 0), 1), SWING_CLIPS.heavy.trbl);
    assert.equal(clipFor(light("stab"), 1), SWING_CLIPS.stab);
    assert.equal(clipFor(swingAt("heavy", "stab", 0), -1), SWING_CLIPS.stab);
  });

  test("a left hand plays the right hand's mirror image: its way mirrored, x flipped", () => {
    setMotionClips(true);
    const right = light("trbl", 30), left = light("tlbr", 30);
    assert.equal(clipFor(left, -1), SWING_CLIPS.light.trbl);
    const r = swingClipPose(right, 1, 1)!, l = swingClipPose(left, 1, -1)!;
    close(l.hand.x, -r.hand.x);
    close(l.hand.y, r.hand.y);
    close(l.blade.x, -r.blade.x);
    close(l.joints["thigh.L"]!.x, r.joints["thigh.R"]!.x);
    close(l.joints.hips!.y, -r.joints.hips!.y);
  });

  test("a quicker chained swing still hits the live window with the blade ahead", () => {
    setMotionClips(true);
    const base = light("rl"), quick = { ...base, ...scaled(base, CHAIN.windupShare.reverse) };
    const mid = Math.round((quick.liveAt + quick.liveUntil) / 2);
    assert.ok(swingClipPose({ ...quick, step: mid }, 1, 1)!.blade.z > 0.8);
  });

  test("eases in from the guard over the swing's first moment", () => {
    setMotionClips(true);
    assert.equal(swingClipPose(light("trbl", 0), 1, 1)!.set, 0);
    assert.equal(swingClipPose(light("trbl", 20), 1, 1)!.set, 1);
  });
});

function scaled(s: SwingData, k: number): Pick<SwingData, "driveAt" | "liveAt" | "liveUntil" | "endAt"> {
  const liveAt = Math.round(s.liveAt * k), driveAt = Math.round(s.driveAt * k);
  return { driveAt, liveAt, liveUntil: liveAt + s.liveUntil - s.liveAt, endAt: liveAt + s.endAt - s.liveAt };
}

describe("motionClipsIn", () => {
  test("on by default; ?motion=code turns them off for the swings made in code", () => {
    assert.equal(motionClipsIn(""), true);
    assert.equal(motionClipsIn("?debug"), true);
    assert.equal(motionClipsIn("?motion=clip"), true);
    assert.equal(motionClipsIn("?motion=code"), false);
    assert.equal(motionClipsIn("?debug&motion=code"), false);
  });
});
