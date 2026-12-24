import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Enemy, type Vec3 } from "@infinite-tower/shared";
import { DEATH_FRAMING, fallenSeen, hiddenShare, perchEye, standingSpots, type Standing } from "../../../src/modes/battle/deathFraming.js";
import { alongBody, lyingMiddle, lyingOf, lyingSpots, type Lying } from "../../../src/modes/battle/fallenBody.js";
import { arena, BOAR, GIANT, KOBOLD, lookOf, ME, onFrame, RADIUS_M, SHIELDED, type Kind, type Scene } from "./wallview.harness.js";

// You die: the view used to stay low at your shoulder's height with the killer (a boar over your body, a Kobold's
// greatsword across the screen) between the eye and you for the whole wait. It eases up and back to a steady view of
// your body that nobody blocks, whichever side the killer is on, with the killer in it.

const DEG = Math.PI / 180;
const WOLF = { center: 0.55, height: 1.1, radius: 0.55, armed: false, bladeUpM: 1.1 };
const LURKER = { id: "bog-lurker", center: 0.9, height: 1.8, radius: 0.9, armed: false, bladeUpM: 1.8 } as const;
const KINDS: [string, Kind][] = [["Kobold", KOBOLD], ["boar", BOAR], ["wolf", WOLF as never], ["lurker", LURKER as never], ["Warden", GIANT]];

const lyingIn = (s: Scene): Lying => lyingOf(s.fight.world, s.self, { x: s.me.x, y: s.me.y - ME.center, z: s.me.z });
const killerOf = (s: Scene): Standing => {
  const yaw = s.fight.world.first(Enemy)![1].yaw;
  return { at: { x: s.foe.x, y: s.foe.y - s.kind.center, z: s.foe.z }, yaw, radiusM: s.kind.radius, heightM: s.kind.height,
    beast: s.kind.height <= 2 * s.kind.radius,
    lowHead: s.kind.id === "bog-lurker" };
};

/** Dying `wallM` in from the wall, the foe `foeM` off at `sideRad` from straight in; `rush`: it then runs on past you. */
function die(kind: Kind, wallM: number, foeM: number, sideRad: number, { fps = 60, rushM = 0, calm = false, hands = SHIELDED } = {}) {
  const s = arena(kind, hands), dt = 1 / fps;
  s.place(0.4, wallM, foeM, sideRad);
  s.calm(calm);
  for (let i = 0; i < 3 * fps; i++) s.frame(dt);
  s.health.hp = 0;
  const jumps = { eyeM: 0, look: 0, fov: 0 }, from = { ...s.foe }, way = s.fight.world.first(Enemy)![1].yaw;
  let last = { eye: { ...s.view.eye }, look: lookOf(s.view), fov: s.view.fovRad };
  for (let i = 0; i < 3.5 * fps; i++) {
    const on = Math.min(1, i / (0.6 * fps)) * rushM;
    Object.assign(s.foe, { x: from.x + Math.sin(way) * on, z: from.z + Math.cos(way) * on });
    s.frame(dt);
    const now = { eye: { ...s.view.eye }, look: lookOf(s.view), fov: s.view.fovRad };
    const dot = now.look.x * last.look.x + now.look.y * last.look.y + now.look.z * last.look.z;
    jumps.eyeM = Math.max(jumps.eyeM, Math.hypot(now.eye.x - last.eye.x, now.eye.y - last.eye.y, now.eye.z - last.eye.z));
    jumps.look = Math.max(jumps.look, Math.acos(Math.min(1, dot)));
    jumps.fov = Math.max(jumps.fov, Math.abs(now.fov - last.fov));
    last = now;
  }
  return { s, jumps };
}

const inside = (s: Scene, p: Vec3, edge = 0.97) => {
  const f = onFrame(s.view, p);
  return f !== null && Math.abs(f.across) <= edge && Math.abs(f.up) <= edge;
};

/** The least of the body hidden from anywhere round it, at the view's higher height and distance. */
function leastHidden(body: Lying, killer: Standing): number {
  let least = 1;
  for (let way = 0; way < 360; way += 10) {
    const eye = perchEye(lyingMiddle(body), { way: way * DEG, distM: DEATH_FRAMING.distancesM[1], upM: DEATH_FRAMING.highM });
    if (Math.hypot(eye.x, eye.z) < RADIUS_M - 0.4) least = Math.min(least, hiddenShare(eye, body, [killer]));
  }
  return least;
}

function checkSettled(s: Scene, what: string): void {
  const eye = s.view.eye, body = lyingIn(s), killer = killerOf(s);
  // One of the body's five spots may lie under the killer whichever way you look; more only where no side is better.
  const hidden = hiddenShare(eye, body, [killer]);
  assert.ok(hidden <= 0.21 || hidden <= leastHidden(body, killer) + 0.08, `${what}: your body is hidden (${hidden.toFixed(2)})`);
  assert.ok(hidden <= 0.45, `${what}: your body is mostly hidden (${hidden.toFixed(2)})`);
  for (const { at } of lyingSpots(body)) assert.ok(inside(s, at), `${what}: your body is off the frame`);
  const spots = standingSpots(killer, body.at), held = spots.filter((p) => inside(s, p, 1)).length;
  assert.ok(held >= spots.length * (s.kind === GIANT ? 0.5 : 0.7), `${what}: the killer is off the frame (${held} of ${spots.length})`);
  assert.ok(Math.hypot(eye.x, eye.z) <= RADIUS_M - 0.15 + 1e-6, `${what}: out past the wall`);
  const up = eye.y - body.at.y;
  assert.ok(up >= 1.7 && up <= 3.3, `${what}: ${up.toFixed(1)} m up`);
}

describe("fallen, the view settles on your body, clear of the killer, wherever it stands", () => {
  for (const [name, kind] of KINDS) {
    test(`a ${name}`, () => {
      const lost: string[] = [];
      let runs = 0;
      const offs = kind === GIANT ? [2.4, 3.5, 6] : [kind.radius + 0.35, 2, 4];
      for (const wallM of [0.36, 1.5, 4, 12]) for (const foeM of offs) for (const side of [-100, -70, -30, 0, 30, 70, 100]) {
        // Mostly the foe comes to a stop; or it runs on over you, the boar's charge, and stands past you.
        for (const rushM of [0, foeM + 1.5]) {
          const out = RADIUS_M - wallM, foeOut = Math.hypot(out - Math.cos(side * DEG) * (foeM - rushM), Math.sin(side * DEG) * (foeM - rushM));
          if (foeOut > RADIUS_M - kind.radius) continue;
          const what = `${wallM} m from the wall, ${foeM} m off at ${side}°, runs ${rushM} m`, { s } = die(kind, wallM, foeM, side * DEG, { rushM });
          runs++;
          try { checkSettled(s, what); } catch (e) { lost.push((e as Error).message); }
        }
      }
      assert.ok(runs > 60, `${runs} runs`);
      assert.equal(lost.length, 0, `${lost.length} of ${runs}:\n${lost.slice(0, 12).join("\n")}`);
    });
  }

  test("a beast that comes to stand right over your body goes see-through, unless a side shows the body anyway", () => {
    for (const [name, kind] of KINDS.filter(([, k]) => k !== KOBOLD && k !== GIANT)) {
      for (const wallM of [1.5, 8]) for (const side of [-60, 0, 45]) for (const pastM of [-0.8, -0.4, 0, 0.4, 0.8]) {
        const foeM = kind.radius + 0.4, { s } = die(kind, wallM, foeM, side * DEG, { rushM: foeM + pastM });
        const hidden = hiddenShare(s.view.eye, lyingIn(s), [killerOf(s)]), seen = fallenSeen(hidden);
        assert.ok(hidden <= 0.3 || seen <= 0.6, `${name} ${pastM} m past, ${side}°: ${hidden.toFixed(2)} hidden, drawn at ${seen.toFixed(2)}`);
        if (pastM === 0.4) assert.ok(hidden > 0.3, `${name} over the body counts as hiding it (${hidden.toFixed(2)})`);
      }
    }
    assert.equal(fallenSeen(0), 1);
  });

  test("the killer running on past the eye, out of the picture, is looked round for", () => {
    for (const [name, kind] of KINDS.filter(([, k]) => k !== KOBOLD && k !== GIANT)) for (const side of [-20, 0, 20]) for (const foeM of [1.4, 2.2]) {
      const { s } = die(kind, 9, foeM, side * DEG, { rushM: foeM + 7 });
      checkSettled(s, `${name} ${foeM} m off at ${side}°`);
    }
  });

  test("the whole of the body reads, whatever it held: more side on than along it, the blade in the picture", () => {
    const held = { "sword and shield": SHIELDED, "sword in both hands": { ...SHIELDED, leftHand: null }, "sword in the left": { rightHand: null, leftHand: "sword", active: "leftHand" },
      greatsword: { rightHand: "greatsword", leftHand: null, active: "rightHand" }, "two swords": { ...SHIELDED, leftHand: "sword" } } as const;
    for (const [what, hands] of Object.entries(held)) for (const [name, kind] of KINDS) for (const side of [-40, 0, 40]) {
      const { s } = die(kind, 9, kind.radius + 1.2, side * DEG, { hands }), body = lyingIn(s), middle = lyingMiddle(body);
      checkSettled(s, `${what}, ${name} at ${side}°`);
      const along = alongBody(body, Math.atan2(middle.x - s.view.eye.x, middle.z - s.view.eye.z));
      assert.ok(along < 0.75, `${what}, ${name} at ${side}°: seen along the body (${along.toFixed(2)})`);
    }
  });

  test("it eases there: no jump in the eye, the look or the width, at 60 or 30 fps", () => {
    for (const fps of [60, 30]) for (const [name, kind] of KINDS) for (const wallM of [0.36, 6]) for (const side of [-70, 0, 70]) {
      const foeM = kind === GIANT ? 3 : 1.6, per = 60 / fps;
      const { jumps } = die(kind, wallM, foeM, side * DEG, { fps, rushM: foeM + 1.5 });
      assert.ok(jumps.eyeM <= 0.2 * per && jumps.look <= 4 * per * DEG && jumps.fov <= 1 * per * DEG,
        `${name} ${wallM} m, ${side}°, ${fps} fps: eye ${jumps.eyeM.toFixed(2)} m, look ${(jumps.look / DEG).toFixed(1)}°, width ${(jumps.fov / DEG).toFixed(1)}°`);
    }
  });

  test("settled, it holds still", () => {
    const { s } = die(BOAR, 6, 1.6, 0.5);
    for (let i = 0; i < 120; i++) s.frame();
    const eye = { ...s.view.eye }, look = lookOf(s.view);
    for (let i = 0; i < 300; i++) s.frame();
    const now = lookOf(s.view);
    assert.ok(Math.hypot(eye.x - s.view.eye.x, eye.y - s.view.eye.y, eye.z - s.view.eye.z) < 1e-3);
    assert.ok(Math.hypot(look.x - now.x, look.y - now.y, look.z - now.z) < 1e-3);
  });

  test("with Reduce flashes and shake on it goes there more slowly, to the same view", () => {
    const quick = die(BOAR, 6, 1.6, 0, { rushM: 3 }), calm = die(BOAR, 6, 1.6, 0, { rushM: 3, calm: true });
    assert.ok(calm.jumps.eyeM < quick.jumps.eyeM);
    checkSettled(calm.s, "calm");
  });

  test("back from a lost connection already down, an ally fighting on, it settles on your body as any fall does", () => {
    for (const [name, kind] of KINDS) for (const wallM of [0.36, 6]) {
      const s = arena(kind);
      s.place(0.4, wallM, kind.radius + 1, 0.3);
      s.health.hp = 0;
      for (let i = 0; i < 240; i++) s.frame();
      checkSettled(s, `${name}, ${wallM} m from the wall`);
    }
  });

  test("alive again (the server saw you live), the shoulder view is back within half a second, without a jump", () => {
    const { s } = die(KOBOLD, 6, 1.5, 0), alive = arena(KOBOLD);
    alive.place(0.4, 6, 1.5, 0);
    for (let i = 0; i < 300; i++) alive.frame();
    s.health.hp = 10;
    let last = { ...s.view.eye }, most = 0;
    for (let i = 0; i < 30; i++) {
      s.frame();
      most = Math.max(most, Math.hypot(s.view.eye.x - last.x, s.view.eye.y - last.y, s.view.eye.z - last.z));
      last = { ...s.view.eye };
    }
    assert.ok(most < 0.4, `${most.toFixed(2)} m in a frame`);
    assert.ok(Math.hypot(last.x - alive.view.eye.x, last.y - alive.view.eye.y, last.z - alive.view.eye.z) < 0.05);
  });
});
