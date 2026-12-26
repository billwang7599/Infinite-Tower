import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Ray, Scene, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import { Enemy, type Vec3 } from "@infinite-tower/shared";
import { lensFade, toTrunk } from "../../../src/visuals/battle/lens.js";
import { lockedSeenGoal, trunkShown } from "../../../src/visuals/battle/occlusion.js";
import { buildLurker } from "../../../src/visuals/enemies/bog-lurker/model.js";
import { buildWolf } from "../../../src/visuals/enemies/grey-wolf/model.js";
import { buildWarden } from "../../../src/visuals/enemies/quarry-warden/model.js";
import { buildBoar } from "../../../src/visuals/enemies/wild-boar/model.js";
import { arena, BOAR, GIANT, lookOf, PINNED_M, RADIUS_M, type Kind } from "../../modes/battle/wallview.harness.js";

// The fight's own camera with the foes' own models: a foe charges through you and out past the camera, or circles you
// close, in the open and with your back to the wall. Its body is never drawn from the inside, and one before you (its
// wind-up) is never faded.

const DEG = Math.PI / 180;
const sky = { castShadows: () => {} };
const WOLF = { center: 0.55, height: 1.1, radius: 0.55, armed: false, bladeUpM: 1.1 } as never as Kind;
const LURKER = { center: 0.9, height: 1.8, radius: 0.9, armed: false, bladeUpM: 1.8 } as never as Kind;
const FOES: [string, Kind, (scene: Scene, node: TransformNode, def: never) => unknown][] = [
  ["boar", BOAR, (scene, node, def) => buildBoar({ scene, sky, materials: {} } as never, 1, node, def, 0)],
  ["wolf", WOLF, (scene, node, def) => buildWolf({ scene, sky } as never, 1, node, def, 0)],
  ["Bog Lurker", LURKER, (scene, node, def) => buildLurker({ scene, sky } as never, 1, node, def, 0)],
  ["Warden", GIANT, (scene, node, def) => buildWarden({ scene, sky } as never, 1, node, def, 0)],
];
/** A charge's way in (degrees off straight in), and how far aside of your middle it runs (m). */
const LANES = [-60, 0, 60].flatMap((side) => [-1, -0.5, 0, 0.5, 1].map((aside) => [side, aside] as const));

/** As much of the picture as may show a body that near: a corner of it passing. */
const AGAINST_MOST = 0.12;
/** Nearer the eye than this (m), a body is up against the lens: seen from the inside, or filling the picture. */
const AGAINST_M = 0.5;

/** How much of the picture (a grid of rays) shows a part up against the lens, each as solid as `shownOf` draws it. */
function lensShare(
  eye: Vec3, look: Vec3, fovRad: number, parts: readonly AbstractMesh[], shownOf: (m: AbstractMesh) => number,
): number {
  const at = new Vector3(eye.x, eye.y, eye.z), fw = new Vector3(look.x, look.y, look.z);
  const right = Vector3.Cross(Vector3.Up(), fw).normalize(), up = Vector3.Cross(fw, right), t = Math.tan(fovRad / 2);
  let near = 0, rays = 0;
  for (const across of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9]) for (const high of [-0.9, -0.5, 0, 0.5, 0.9]) {
    const ray = new Ray(at, fw.add(right.scale((across * t * 16) / 9)).add(up.scale(high * t)).normalize(), AGAINST_M);
    rays++;
    let through = 1;
    for (const m of parts) if (ray.intersectsMesh(m, false).hit) through *= 1 - shownOf(m);
    near += 1 - through;
  }
  return near / rays;
}

function film(
  kind: Kind, build: (typeof FOES)[number][2], wallM: number, sideRad: number, way: "through" | "round", asideM = 0,
) {
  const scene = new Scene(new NullEngine()), node = new TransformNode("foe", scene);
  build(scene, node, { radius: kind.radius } as never);
  const parts = node.getChildMeshes().filter((m) => m.isEnabled() && m.getIndices()?.length);
  const s = arena(kind), nearM = kind.radius + 0.45, enemy = s.fight.world.first(Enemy)![1];
  s.place(0, wallM, way === "round" ? nearM : 4, sideRad);
  for (let i = 0; i < 90; i++) s.frame();
  const from = { ...s.foe }, yaw = enemy.yaw;
  let against = 0, unfaded = 0, dim = 1;
  for (let i = 0; i < 60; i++) {
    if (way === "through") {
      const onM = i * 0.15, sin = Math.sin(yaw), cos = Math.cos(yaw);
      Object.assign(s.foe, { x: from.x + sin * onM + asideM * cos, z: from.z + cos * onM - asideM * sin });
    } else s.place(0, wallM, nearM, sideRad + i * 6 * DEG);
    const out = Math.hypot(s.foe.x, s.foe.z), most = RADIUS_M - kind.radius;
    if (out > most) Object.assign(s.foe, { x: (s.foe.x * most) / out, z: (s.foe.z * most) / out });
    s.frame();
    if (i % 2) continue;
    node.position.set(s.foe.x, s.foe.y, s.foe.z);
    node.rotation.y = enemy.yaw;
    for (const m of node.getDescendants()) (m as TransformNode).computeWorldMatrix(true);
    const { eye } = s.view;
    const there = trunkShown(toTrunk(eye, node)), near = lensFade(node, eye, kind === GIANT);
    const look = lookOf(s.view), { fovRad } = s.view;
    unfaded = Math.max(unfaded, lensShare(eye, look, fovRad, parts, () => 1));
    against = Math.max(against, lensShare(eye, look, fovRad, parts, (m) => there * (near.get(m) ?? 1)));
    const beyond = (s.foe.x - s.me.x) * (s.me.x - eye.x) + (s.foe.z - s.me.z) * (s.me.z - eye.z);
    const apart = Math.hypot(s.foe.x - s.me.x, s.foe.z - s.me.z);
    if (beyond > 0 && apart >= nearM - 0.05) dim = Math.min(dim, there * lockedSeenGoal(eye, s.me, s.foe, kind.radius));
  }
  scene.dispose();
  return { against, unfaded, dim };
}

describe("a foe passing through and round you: never drawn from the inside, never faded before you", () => {
  for (const [name, kind, build] of FOES) for (const way of ["through", "round"] as const) {
    test(`a ${name} ${way} you, in the open and at the wall`, () => {
      const bad: string[] = [];
      let unfaded = 0;
      for (const wallM of [RADIUS_M - PINNED_M, 1.5, 9]) for (const [side, asideM] of way === "round" ? [[0, 0]] as const : LANES) {
        const at = `${wallM.toFixed(1)} m from the wall, ${side}°, ${asideM} m aside`;
        const seen = film(kind, build, wallM, side * DEG, way, asideM), { against, dim } = seen;
        unfaded = Math.max(unfaded, seen.unfaded);
        if (against > AGAINST_MOST) bad.push(`${at}: ${(against * 100).toFixed(0)}% of the picture against the lens`);
        if (dim < 0.95) bad.push(`${at}: before you, drawn at ${dim.toFixed(2)}`);
      }
      assert.deepEqual(bad, []);
      // The sweep means something: with nothing faded, a boar's or a giant's charge does fill
      // the picture (the others pass under the eye).
      if (way === "through" && (kind === BOAR || kind === GIANT)) assert.ok(unfaded > 0.2, `unfaded, ${(unfaded * 100).toFixed(0)}% of it`);
    });
  }
});
