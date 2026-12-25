import assert from "node:assert/strict";
import { describe, mock, test } from "node:test";
import { Plane, Ray, Vector3, type Mesh } from "@babylonjs/core";
import type { Entity } from "@infinite-tower/shared";
import { Npc, OverworldActor, OverworldPos, type OverworldActorData } from "../../../src/modes/overworld/components.js";
import { orbitBack } from "../../../src/modes/orbit.js";
import { leanFor } from "../../../src/visuals/overworld/scene.js";
import { WALKERS } from "../../../src/visuals/overworld/walker.js";
import { FRAME_TIME, overworldView } from "../../fixtures/walkers.js";

mock.timers.enable({ apis: ["setTimeout"] });
const DEG = Math.PI / 180;
// Far from the map's middle, where places are held least exactly.
const SPOT = { x: 211.37, z: -188.61 };
/** The overworld camera's (scene.ts), and the smallest difference its depth buffer holds. */
const NEAR = 0.15, FAR = 700, DEPTH_STEP = 2 ** -24;
const depthAt = (tiles: number) => (FAR / (FAR - NEAR)) * (1 - NEAR / tiles);
const VIEWS = [-10, 0, 5, 16, 30, 55, 85].flatMap((down) => [0, 0.8, 2.4, -1.9].flatMap((yawRad) =>
  [3, 10, 28, 60].map((tiles) => ({ down: down * DEG, yawRad, tiles }))));

/** Someone at SPOT and a thing `nearerTiles` toward the camera; how much deeper the thing is, all over their picture. */
function deeper(kind: OverworldActorData["kind"], thing: "pile" | "trace", at: (typeof VIEWS)[number], nearerTiles: number): number[] {
  const { view, world, scene } = overworldView(), out = orbitBack(at.yawRad, at.down);
  const toEye = orbitBack(at.yawRad, 0);
  view.yawRad = at.yawRad;
  view.leanRad = leanFor(at.down);
  const eye = new Vector3(SPOT.x + out.x * at.tiles, 1.3 + out.y * at.tiles, SPOT.z + out.z * at.tiles);
  view.camera.position.copyFrom(eye);
  const draw = (who: OverworldActorData["kind"], nearer: number): Mesh => {
    const e: Entity = world.spawn(), was = new Set(scene.meshes);
    if (who === "player") view.state.player = e;
    const pos = world.add(e, OverworldPos, { x: SPOT.x + toEye.x * nearer, z: SPOT.z + toEye.z * nearer });
    if (who === "player") view.state.playerFrom = { ...pos };
    world.add(e, OverworldActor, { kind: who, vx: 0, vz: 0, heading: "south", alert: false });
    if (who === "npc") world.add(e, Npc, { id: "bram" });
    WALKERS[who].frame(WALKERS[who].spawn(view, world, e), world, e, FRAME_TIME);
    const mesh = scene.meshes.find((m) => m.name === "overworld-actor" && !was.has(m)) as Mesh;
    mesh.computeWorldMatrix(true);
    return mesh;
  };
  const person = draw(kind, 0), sack = draw(thing, nearerTiles);
  const plane = Plane.FromPositionAndNormal(sack.absolutePosition, sack.getDirection(Vector3.Forward()));
  const ahead = new Vector3(-out.x, -out.y, -out.z);
  return [-0.6, 0, 0.6].flatMap((x) => [0.05, 0.7, 1.3].map((y) => {
    const point = Vector3.TransformCoordinates(new Vector3(x, y, 0), person.getWorldMatrix());
    const way = point.subtract(eye).normalize(), tiles = new Ray(eye, way).intersectsPlane(plane)!;
    return (depthAt(tiles * way.dot(ahead)) - depthAt(Vector3.Distance(eye, point) * way.dot(ahead))) / DEPTH_STEP;
  }));
}

describe("someone standing right on a thing on the ground", () => {
  for (const kind of ["player", "npc", "wild-boar"] as const) for (const thing of ["pile", "trace"] as const) {
    test(`a ${kind} is drawn clear in front of a ${thing}, from every side`, () => {
      for (const at of VIEWS) for (const steps of deeper(kind, thing, at, 0)) {
        assert.ok(steps > 4, `${steps.toFixed(1)} depth steps from ${JSON.stringify(at)}`);
      }
    });
  }

  test("a sack a little nearer the camera is still in front, and one a little further still behind", () => {
    for (const at of VIEWS.filter(({ down }) => down <= 55 * DEG)) {
      assert.ok(deeper("player", "pile", at, 0.1).every((steps) => steps < 0), JSON.stringify(at));
      assert.ok(deeper("player", "pile", at, -0.1).every((steps) => steps > 0), JSON.stringify(at));
    }
  });
});
