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
/** A part drawn at less than this is as good as gone. */
const GONE = 0.3;

/** How much of the picture (a grid of rays) shows the inside of a part the eye is in. */
function insideShare(eye: Vec3, look: Vec3, fovRad: number, parts: readonly AbstractMesh[]): number {
  const at = new Vector3(eye.x, eye.y, eye.z), fw = new Vector3(look.x, look.y, look.z);
  const right = Vector3.Cross(Vector3.Up(), fw).normalize(), up = Vector3.Cross(fw, right), t = Math.tan(fovRad / 2);
  let inside = 0, rays = 0;
  for (const across of [-0.8, -0.4, 0, 0.4, 0.8]) for (const high of [-0.6, 0, 0.6]) {
    const ray = new Ray(at, fw.add(right.scale((across * t * 16) / 9)).add(up.scale(high * t)).normalize(), 30);
    rays++;
    // Out of a closed part the ray crosses it once; past one it stands clear of, twice.
    if (parts.some((m) => m.intersects(ray, false, undefined, false).hit && crossings(m, ray) % 2 === 1)) inside++;
  }
  return inside / rays;
}

function crossings(mesh: AbstractMesh, ray: Ray): number {
  const into = mesh.getWorldMatrix().clone().invert(), local = Ray.Transform(ray, into);
  const pos = mesh.getVerticesData("position")!, idx = mesh.getIndices()!, p = (i: number) => Vector3.FromArray(pos, idx[i]! * 3);
  let n = 0;
  for (let i = 0; i < idx.length; i += 3) if (local.intersectsTriangle(p(i), p(i + 1), p(i + 2))) n++;
  return n;
}

function film(kind: Kind, build: (typeof FOES)[number][2], wallM: number, sideRad: number, way: "through" | "round") {
  const scene = new Scene(new NullEngine()), node = new TransformNode("foe", scene);
  build(scene, node, { radius: kind.radius } as never);
  const parts = node.getChildMeshes().filter((m) => m.isEnabled() && m.getIndices()?.length);
  const s = arena(kind), nearM = kind.radius + 0.45, enemy = s.fight.world.first(Enemy)![1];
  s.place(0, wallM, way === "round" ? nearM : 4, sideRad);
  for (let i = 0; i < 90; i++) s.frame();
  const from = { ...s.foe }, yaw = enemy.yaw;
  let inside = 0, dim = 1, frames = 0;
  for (let i = 0; i < 60; i++) {
    if (way === "through") Object.assign(s.foe, { x: from.x + Math.sin(yaw) * i * 0.15 + 0.4 * Math.cos(yaw), z: from.z + Math.cos(yaw) * i * 0.15 - 0.4 * Math.sin(yaw) });
    else s.place(0, wallM, nearM, sideRad + i * 6 * DEG);
    const out = Math.hypot(s.foe.x, s.foe.z), most = RADIUS_M - kind.radius;
    if (out > most) Object.assign(s.foe, { x: (s.foe.x * most) / out, z: (s.foe.z * most) / out });
    s.frame();
    if (i % 2) continue;
    frames++;
    node.position.set(s.foe.x, s.foe.y, s.foe.z);
    node.rotation.y = enemy.yaw;
    for (const m of node.getDescendants()) (m as TransformNode).computeWorldMatrix(true);
    const { eye } = s.view, there = trunkShown(toTrunk(eye, node)), near = lensFade(node, eye);
    if (there > GONE) inside = Math.max(inside, insideShare(eye, lookOf(s.view), s.view.fovRad, parts.filter((m) => there * (near.get(m) ?? 1) > GONE)));
    const beyond = (s.foe.x - s.me.x) * (s.me.x - eye.x) + (s.foe.z - s.me.z) * (s.me.z - eye.z);
    const apart = Math.hypot(s.foe.x - s.me.x, s.foe.z - s.me.z);
    if (beyond > 0 && apart >= nearM - 0.05) dim = Math.min(dim, there * lockedSeenGoal(eye, s.me, s.foe, kind.radius));
  }
  scene.dispose();
  return { inside, dim, frames };
}

describe("a foe passing through and round you: never drawn from the inside, never faded before you", () => {
  for (const [name, kind, build] of FOES) for (const way of ["through", "round"] as const) {
    test(`a ${name} ${way} you, in the open and at the wall`, () => {
      const bad: string[] = [];
      for (const wallM of [RADIUS_M - PINNED_M, 1.5, 9]) for (const side of way === "round" ? [0] : [-60, 0, 60]) {
        const { inside, dim } = film(kind, build, wallM, side * DEG, way);
        if (inside > 0) bad.push(`${wallM.toFixed(1)} m from the wall, ${side}°: ${(inside * 100).toFixed(0)}% of the picture from the inside`);
        if (dim < 0.95) bad.push(`${wallM.toFixed(1)} m from the wall, ${side}°: before you, drawn at ${dim.toFixed(2)}`);
      }
      assert.deepEqual(bad, []);
    });
  }
});
