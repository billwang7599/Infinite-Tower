import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { arena, BOAR, KOBOLD, lookOf, type Kind, type Scene } from "./wallview.harness.js";

// The steep cap (steepCap.ts) tilts the look up and widens the view at the arena's wall. Worked out afresh each frame
// from which of you and the foe were on the frame, it flicked: the width jumped 9° and the tilt 8.6° in one frame
// (the view's own framing turns no more than 5° a frame there). It must come on, give way and let go smoothly.

const DEG = Math.PI / 180;
const down = (s: Scene) => Math.asin(-lookOf(s.view).y);
const turned = (a: ReturnType<typeof lookOf>, b: ReturnType<typeof lookOf>) => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));

type Jumps = { tilt: number; look: number; fov: number };
/** The most the tilt, the look's way and the width change in one frame over `frames` steps of `step`. */
function jumps(s: Scene, step: (i: number) => void, frames: number, dt: number): Jumps {
  const most = { tilt: 0, look: 0, fov: 0 };
  let look = lookOf(s.view), fov = s.view.fovRad;
  for (let i = 0; i <= frames; i++) {
    step(i);
    s.frame(dt);
    const now = lookOf(s.view);
    most.tilt = Math.max(most.tilt, Math.abs(down(s) - Math.asin(-look.y)));
    most.look = Math.max(most.look, turned(look, now));
    most.fov = Math.max(most.fov, Math.abs(s.view.fovRad - fov));
    look = now;
    fov = s.view.fovRad;
  }
  return most;
}

/** You strafing 3 m along the wall past a standing foe, the foe stepping round you, as the measuring sweep does. */
function sweep(kind: Kind, foes: number[], mode: "strafe" | "swing", fps: number): Jumps {
  const most = { tilt: 0, look: 0, fov: 0 }, dt = 1 / fps, n = Math.round(fps * 2.5), ramp = fps * 1.5;
  for (const foeM of foes) for (const wallM of [0.36, 1]) for (let k = 0; k < 6; k++) for (const dir of [1, -1]) {
    const a = (k / 6) * 2 * Math.PI + 0.1, out = 16 - wallM, s = arena(kind);
    s.place(a, wallM, foeM, mode === "swing" ? -dir * 70 * DEG : 0);
    const foe = { ...s.foe };
    for (let i = 0; i < 4 * fps; i++) s.frame(dt);
    const got = jumps(s, (i) => {
      const t = Math.min(1, i / ramp);
      if (mode === "swing") s.place(a, wallM, foeM, (dir * t * 140 - dir * 70) * DEG);
      else {
        const b = a + (dir * t * 3) / out;
        Object.assign(s.me, { x: Math.sin(b) * out, z: Math.cos(b) * out });
        Object.assign(s.foe, foe);
      }
    }, n, dt);
    for (const key of ["tilt", "look", "fov"] as const) most[key] = Math.max(most[key], got[key]);
  }
  return most;
}

const say = (j: Jumps) => `tilt ${(j.tilt / DEG).toFixed(1)}°, look ${(j.look / DEG).toFixed(1)}°, width ${(j.fov / DEG).toFixed(1)}°`;

describe("the steep cap comes on and gives way smoothly", () => {
  for (const fps of [60, 30]) {
    const per = 60 / fps;
    test(`strafing along the wall past a Kobold or a boar (${fps} fps): no jump the framing doesn't make itself`, () => {
      for (const [kind, foes] of [[KOBOLD, [1, 1.5, 2, 3]], [BOAR, [2, 3]]] as [Kind, number[]][]) {
        const j = sweep(kind, foes, "strafe", fps);
        assert.ok(j.fov <= 1.5 * per * DEG && j.tilt <= 5.5 * per * DEG && j.look <= 6 * per * DEG, `${kind.height} m foe: ${say(j)}`);
      }
    });
    test(`a Kobold stepping round you at the wall (${fps} fps): the width never jumps`, () => {
      const j = sweep(KOBOLD, [1, 1.5, 2], "swing", fps);
      assert.ok(j.fov <= 1.5 * per * DEG, say(j));
    });
  }

  // The cap stands only unaimed (the crosshair's tilt wins aiming): switched on or off at once it snapped the width
  // 28° and the look 19° in a frame. It blends out and back in on the aim's clock. (Past the framing's own quick tilt as
  // the side swap starts, which the aim has no part in.)
  test("starting or ending an aim mid-swing by the wall: no snap", () => {
    const most = { tilt: 0, look: 0, fov: 0 };
    for (const foeM of [1, 1.5]) for (const k of [1, 2, 5]) for (const dir of [1, -1]) for (let j = 24; j <= 120; j += 6) {
      for (const ending of [false, true]) {
        const a = (k / 6) * 2 * Math.PI + 0.1, s = arena(KOBOLD);
        s.place(a, 0.36, foeM, -dir * 70 * DEG);
        for (let i = 0; i < 240; i++) s.frame();
        let i = 0;
        const step = () => {
          s.aim(ending ? i < j : i >= j);
          s.place(a, 0.36, foeM, (dir * Math.min(1, i / 90) * 140 - dir * 70) * DEG);
          i++;
        };
        for (; i < j - 1;) { step(); s.frame(); }
        const got = jumps(s, step, 18, 1 / 60);
        for (const key of ["tilt", "look", "fov"] as const) most[key] = Math.max(most[key], got[key]);
      }
    }
    assert.ok(most.fov <= 4 * DEG && most.look <= 12 * DEG, say(most));
  });
});
