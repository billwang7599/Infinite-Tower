import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { CAMERA_SWING } from "../../../src/modes/battle/camera.js";
import { crosshairAim } from "../../../src/modes/battle/aim.js";
import {
  arena, BOAR, FRAME_TIME, GIANT, KOBOLD, lookOf, ME, onFrame, RADIUS_M, toBody, toHead, type Kind, type Scene,
} from "./wallview.harness.js";
import { record, UNCHANGED } from "./wallview.scenes.js";

// Aiming (a drawn bow, a chant) with your back to the arena's wall, the view stays third person: the eye steps out
// beside you along the wall, as it does when you're not aiming, and looks at the locked foe down the crosshair, with
// you on screen beside it. It never comes into your head, and never out past the wall further than the view behind you.

const DEG = Math.PI / 180;
const SPOTS = 8;
/** The eye never nearer your eyes, nor the outside of your body, than these (m). */
const HEAD_CLEAR_M = 0.9, BODY_CLEAR_M = 0.3;
/** The foes and how far in front of you, pinned: within these the whole of you, the crosshair and the foe all fit. */
const PINNED_FOES: [Kind, number[]][] = [[KOBOLD, [0.9, 1.3, 2, 3, 5]], [BOAR, [1.5, 3, 5]], [GIANT, [4, 6]]];
/** Further off than these, you may stand at the frame's edge, but the crosshair and the foe still sit as above. */
const FAR_FOES: [Kind, number[]][] = [[KOBOLD, [8, 12]], [BOAR, [9]], [GIANT, [8, 13]]];

const floorOf = (s: Scene) => s.foe.y - s.kind.center;
const yours = (s: Scene) => {
  const floor = s.me.y - ME.center;
  return [{ ...s.me, y: floor + ME.height + 0.1 }, { ...s.me, y: floor + 1.1 }, { ...s.me, y: floor + 0.7 }];
};

/** Pinned at spot `k`, the foe `foeM` in front, settled locked on, then aimed with the mouse left still. */
function aimed(kind: Kind, k: number, foeM: number, frames = 90) {
  const s = arena(kind);
  s.place((k / SPOTS) * 2 * Math.PI + 0.1, 0.36, foeM);
  for (let i = 0; i < 240; i++) s.frame();
  s.aim(true);
  for (let i = 0; i < frames; i++) s.frame();
  return s;
}

function checkAimed(s: Scene, what: string, youInFrame: boolean): void {
  const eye = s.view.eye;
  assert.ok(toHead(eye, s.me) >= 1.2, `${what}: the eye in your head (${toHead(eye, s.me).toFixed(2)} m)`);
  assert.ok(Math.hypot(eye.x, eye.z) <= RADIUS_M - 0.15 + 1e-9, `${what}: the eye out past the wall`);
  // The crosshair (the frame's middle) on the foe's body, and clear of yours.
  const chest = onFrame(s.view, { ...s.foe, y: floorOf(s) + s.kind.height * 0.6 })!;
  assert.ok(Math.abs(chest.across) < 0.08 && Math.abs(chest.up) < 0.25, `${what}: crosshair off the foe (${chest.across.toFixed(2)}, ${chest.up.toFixed(2)})`);
  for (let y = 0.1; y <= ME.height + 0.15; y += 0.1) {
    const p = onFrame(s.view, { ...s.me, y: s.me.y - ME.center + y });
    if (p) assert.ok(Math.abs(p.across) > 0.12 || Math.abs(p.up) > 0.2, `${what}: you cover the crosshair (${y.toFixed(1)} m up)`);
  }
  // The foe readable: its feet... no, its chest, head and raised weapon on screen.
  for (const y of [s.kind.height * 0.6, s.kind.height, s.kind.bladeUpM]) {
    const p = onFrame(s.view, { ...s.foe, y: floorOf(s) + y });
    assert.ok(p && Math.abs(p.across) < 1 && Math.abs(p.up) < 1, `${what}: the foe ${y.toFixed(2)} m up off screen ${JSON.stringify(p)}`);
  }
  if (!youInFrame) return;
  for (const p of yours(s)) {
    const f = onFrame(s.view, p);
    assert.ok(f && Math.abs(f.across) < 0.97 && Math.abs(f.up) < 0.97, `${what}: you off screen at ${(p.y - s.me.y + ME.center).toFixed(1)} m ${JSON.stringify(f)}`);
  }
}

describe("aiming with your back to the wall stays third person", () => {
  test("pinned: out of your head, you on screen beside the crosshair, the crosshair on the foe, the foe readable", () => {
    for (const [kind, foes] of PINNED_FOES) {
      for (const foeM of foes) {
        for (let k = 0; k < SPOTS; k++) {
          checkAimed(aimed(kind, k, foeM), `${kind.height} m foe ${foeM} m off, spot ${k}`, true);
        }
      }
    }
  });

  test("the shot goes for the spot under the crosshair: the locked foe, not you or the floor", () => {
    for (const [kind, foes] of [...PINNED_FOES, ...FAR_FOES]) {
      for (const foeM of foes) {
        const s = aimed(kind, 5, foeM), foe = { e: 0 as never, body: { pos: s.foe, vel: { x: 0, y: 0, z: 0 }, centerHeight: kind.center, collider: 0 },
          fighter: { team: "enemy" as const, side: -1, radius: kind.radius, heightM: kind.height } };
        const aim = crosshairAim(s.view.eye, s.view.at, s.me, [foe], RADIUS_M);
        const what = `${kind.height} m foe ${foeM} m`;
        assert.ok(aim, `${what}: no aim`);
        assert.ok(Math.hypot(aim.at.x - s.foe.x, aim.at.z - s.foe.z) <= kind.radius + 1e-6, `${what}: the shot goes for ${JSON.stringify(aim.at)}, not the foe`);
      }
    }
  });

  test("a far foe: still out of your head, the crosshair on it and you clear of it", () => {
    for (const [kind, foes] of FAR_FOES) {
      for (const foeM of foes) {
        for (let k = 0; k < SPOTS; k += 3) checkAimed(aimed(kind, k, foeM), `${kind.height} m foe ${foeM} m off, spot ${k}`, false);
      }
    }
  });

  test("a foe across the arena: you can't fit, so the view doesn't widen, and the eye goes no further out than 4.5 m", () => {
    for (const k of [0, 3, 6]) {
      const s = aimed(KOBOLD, k, 20);
      assert.ok(Math.abs(s.view.fovRad - 60 * DEG) < 2 * DEG, `spot ${k}: ${(s.view.fovRad / DEG).toFixed(1)}° wide`);
      assert.ok(Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z) < 4.6, `spot ${k}: the eye out along the wall too far`);
    }
  });

  test("drawing and letting go: no jump, no turn past the cap, never in your head, then back to the view beside you", () => {
    for (const [kind, foeM] of [[KOBOLD, 1.1], [KOBOLD, 3], [BOAR, 2], [GIANT, 6]] as const) {
      const s = arena(kind);
      s.place(0.4, 0.36, foeM);
      for (let i = 0; i < 240; i++) s.frame();
      const before = { ...s.view.eye };
      let most = 0, mostTurn = 0;
      const step = () => {
        const eye = { ...s.view.eye }, was = lookOf(s.view);
        s.frame();
        const now = lookOf(s.view);
        most = Math.max(most, Math.hypot(s.view.eye.x - eye.x, s.view.eye.y - eye.y, s.view.eye.z - eye.z));
        mostTurn = Math.max(mostTurn, Math.acos(Math.min(1, was.x * now.x + was.y * now.y + was.z * now.z)));
        assert.ok(toHead(s.view.eye, s.me) >= 1.2, `${kind.height} m foe ${foeM} m: in your head while easing`);
      };
      s.aim(true);
      for (let i = 0; i < 90; i++) step();
      s.aim(false);
      for (let i = 0; i < 150; i++) step();
      const what = `${kind.height} m foe ${foeM} m`;
      assert.ok(most < 0.15, `${what}: the eye jumped ${most.toFixed(3)} m in a frame`);
      assert.ok(mostTurn <= CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME + 1e-6, `${what}: the look turned ${(mostTurn / DEG).toFixed(2)}° in a frame`);
      const back = Math.hypot(s.view.eye.x - before.x, s.view.eye.y - before.y, s.view.eye.z - before.z);
      assert.ok(back < 0.05, `${what}: let go, not back where it was (${back.toFixed(2)} m off)`);
    }
  });

  test("a foe stepping in and out while you aim doesn't make the view bob or slide back and forth", () => {
    const s = arena(KOBOLD), a = 1.1;
    s.place(a, 0.36, 1.5);
    for (let i = 0; i < 240; i++) s.frame();
    s.aim(true);
    let low = Infinity, high = -Infinity;
    const eyes: { x: number; z: number }[] = [];
    // A Kobold's footwork: in to 1 m and back out to 2 m, once a second, for four seconds.
    for (let i = 0; i < 300; i++) {
      s.place(a, 0.36, 1.5 - 0.5 * Math.cos((i / 60) * 2 * Math.PI));
      s.frame();
      if (i >= 60) {
        low = Math.min(low, s.view.eye.y);
        high = Math.max(high, s.view.eye.y);
        eyes.push({ x: s.view.eye.x, z: s.view.eye.z });
      }
    }
    assert.ok(high - low < 0.1, `the eye bobbed ${(high - low).toFixed(2)} m`);
    let slide = 0;
    for (const p of eyes) for (const q of eyes) slide = Math.max(slide, Math.hypot(p.x - q.x, p.z - q.z));
    assert.ok(slide < 0.4, `the eye slid ${slide.toFixed(2)} m back and forth`);
  });

  test("your own turns still aim: the mouse moves the crosshair off the foe and the view follows it", () => {
    const s = aimed(KOBOLD, 2, 2);
    const chest = () => onFrame(s.view, { ...s.foe, y: floorOf(s) + KOBOLD.height * 0.6 })!;
    const before = chest().across;
    s.view.yaw += 10 * DEG;
    s.frame();
    // Turned right, the foe slides left on the frame.
    assert.ok(chest().across < before - 0.1, `turning didn't move the crosshair: ${before.toFixed(2)} to ${chest().across.toFixed(2)}`);
    s.view.pitch += 6 * DEG;
    const was = lookOf(s.view).y;
    s.frame();
    assert.ok(lookOf(s.view).y < was - 0.05, "tilting down didn't tilt the view down");
  });
});

describe("the eye is never in your head", () => {
  // Every spot round the ring, from pressed on the wall to well clear of it, any foe near or far, aiming, not aiming,
  // drawing, letting go and tapping it, standing or backing into the wall while you aim.
  test("a sweep of wall spots, foe distances and aim states", () => {
    const scripts: [string, (i: number) => boolean][] = [
      ["never", () => false], ["always", () => true], ["from the start", (i) => i >= 0], ["drawn late", (i) => i >= 120],
      ["let go", (i) => i < 120], ["tapped", (i) => i >= 120 && i < 132], ["twice", (i) => (i >= 60 && i < 100) || i >= 130],
    ];
    let frames = 0, nearestHead = Infinity, nearestBody = Infinity;
    for (const kind of [KOBOLD, BOAR, GIANT]) {
      for (const wallM of [0.36, 0.5, 0.8, 1.2, 2, 3, 4.5]) {
        for (const foeM of [0.8, 1.2, 2, 4, 8]) {
          for (let k = 0; k < SPOTS; k += 2) {
            for (const [[name, aiming], circleRad] of scripts.flatMap((x) => [[x, 0.4], [x, 1.3]] as const)) {
              const s = arena(kind), a = (k / SPOTS) * 2 * Math.PI + 0.2;
              for (let i = 0; i < 220; i++) {
                // Circling you, a little or right round along the wall (never out past it, nor into you).
                s.place(a, wallM, foeM, circleRad * Math.sin(i / 40));
                if (Math.hypot(s.foe.x, s.foe.z) > RADIUS_M - kind.radius) s.place(a, wallM, foeM, 0.4 * Math.sin(i / 40));
                s.aim(aiming(i));
                s.frame();
                frames++;
                nearestHead = Math.min(nearestHead, toHead(s.view.eye, s.me));
                nearestBody = Math.min(nearestBody, toBody(s.view.eye, s.me));
                // Out of your head with room to spare: your head is about 0.15 m round, the near clip 0.1 m.
                if (toHead(s.view.eye, s.me) < HEAD_CLEAR_M || toBody(s.view.eye, s.me) < BODY_CLEAR_M) {
                  assert.fail(`${kind.height} m foe ${foeM} m, ${wallM} m from the wall, spot ${k}, aim ${name}, circling ${circleRad}, frame ${i}: in your head`);
                }
              }
            }
          }
        }
      }
    }
    assert.ok(frames > 100_000, `${frames} frames, nearest your head ${nearestHead.toFixed(2)} m, your body ${nearestBody.toFixed(2)} m`);
  });

  test("backing into the wall at a run while aiming, and strafing along it", () => {
    for (const kind of [KOBOLD, BOAR, GIANT]) {
      for (const foeM of [1, 2.5, 6]) {
        const s = arena(kind);
        s.place(0.5, 5, foeM);
        // Locked on first, so the view faces the foe (the wall behind you) when the aim frees it.
        for (let i = 0; i < 120; i++) s.frame();
        s.aim(true);
        for (let i = 0; i < 360; i++) {
          // In from 5 m at 6 m/s, then along the wall at 4 m/s, the foe keeping its distance.
          const wallM = Math.max(0.36, 5 - (6 * i) / 60), along = i > 50 ? ((i - 50) * 4) / 60 / RADIUS_M : 0;
          s.place(0.5 + along, wallM, foeM);
          s.frame();
          assert.ok(toHead(s.view.eye, s.me) >= 1.2, `${kind.height} m foe ${foeM} m, frame ${i}: in your head`);
          assert.ok(Math.hypot(s.view.eye.x, s.view.eye.z) <= RADIUS_M - 0.15 + 1e-9, `frame ${i}: out past the wall`);
        }
      }
    }
  });
});

describe("what the wall aim leaves as it was", () => {
  const baseline = JSON.parse(readFileSync(new URL("./camera.wallview.baseline.json", import.meta.url), "utf8")) as Record<string, number[][]>;
  for (const scene of UNCHANGED) {
    test(scene.name, () => {
      const got = record(scene), want = baseline[scene.name]!;
      for (const [i, row] of got.entries()) {
        for (const [j, v] of row.entries()) assert.ok(Math.abs(v - want[i]![j]!) < 1e-6, `row ${i} value ${j}: ${v} vs ${want[i]![j]}`);
      }
    });
  }
});
