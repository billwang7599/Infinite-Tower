import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, StandardMaterial, TransformNode, type AbstractMesh } from "@babylonjs/core";
import type { EnemyDef } from "@infinite-tower/shared";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { BOAR_MUZZLE, buildBoar } from "../../../src/visuals/enemies/wild-boar/model.js";
import { buildWolf, WOLF_MUZZLE } from "../../../src/visuals/enemies/grey-wolf/model.js";
import { easeRoom, roomNeeded, tipAhead, type Muzzle } from "../../../src/visuals/enemies/snoutRoom.js";

// Measured in the fight (server/core defs, a player of radius 0.35 standing or walking in): a Wild Boar (radius 0.85)
// presses in to 1.20 to 1.24 m centre to centre and most of its lunges land there; a Grey Wolf (0.55) to 0.90 m, its
// bites landing from 0.90 to 1.29 m. Its snout was drawn 1.83 m (boar) and 1.41 m (wolf) ahead of its middle.
const PLAYER_R = 0.35;
const BOAR = { radius: 0.85, contactM: [1.2, 1.24], strikeZOff: 0.25 };
const WOLF = { radius: 0.55, contactM: [0.9, 1.0, 1.15, 1.29], strikeZOff: 0.25 };

/** The furthest forward any part of a built model reaches, from its middle (m), its telegraph aside. */
function frontOf(build: (ctx: ArenaScene, parent: TransformNode, def: EnemyDef) => void, radius: number): number {
  const scene = new Scene(new NullEngine()), parent = new TransformNode("body", scene);
  const ctx = { scene, sky: { castShadows: (_m: AbstractMesh) => {} }, materials: { telegraph: new StandardMaterial("t", scene) } };
  build(ctx as unknown as ArenaScene, parent, { radius } as EnemyDef);
  let front = -Infinity;
  for (const m of scene.meshes) {
    if (m.name.includes("telegraph") || m.name.includes("star")) continue;
    m.computeWorldMatrix(true);
    front = Math.max(front, m.getBoundingInfo().boundingBox.maximumWorld.z);
  }
  return front;
}

const ahead = (m: Muzzle) => tipAhead(m, 0, 0, 0);

describe("a beast's snout stands back from a body right in front of it", () => {
  test("the muzzle's tip is the model's front, for the boar and the wolf", () => {
    const boar = frontOf((ctx, p, def) => buildBoar(ctx, 1, p, def, 0), BOAR.radius);
    const wolf = frontOf((ctx, p, def) => buildWolf(ctx, 1, p, def, 0), WOLF.radius);
    assert.ok(Math.abs(boar - ahead(BOAR_MUZZLE)) < 0.03, `boar front ${boar.toFixed(3)}`);
    assert.ok(Math.abs(wolf - ahead(WOLF_MUZZLE)) < 0.03, `wolf front ${wolf.toFixed(3)}`);
  });

  test("pressed in, the snout comes to the player's body, not through it; a strike there meets it", () => {
    for (const [m, beast] of [[BOAR_MUZZLE, BOAR], [WOLF_MUZZLE, WOLF]] as const) {
      for (const d of beast.contactM) {
        for (const zOff of [0, beast.strikeZOff]) {
          const tip = tipAhead(m, 0, 0, zOff), room = roomNeeded({ x: 0, z: 0 }, 0, tip, m.halfWidthM, [{ x: 0, z: d, radius: PLAYER_R }]);
          const gap = d - PLAYER_R - (tip - room);
          assert.ok(gap >= 0 && gap < 0.06, `at ${d} m, zOff ${zOff}: the snout ${gap.toFixed(3)} m short of the body`);
        }
      }
    }
  });

  test("off to the side, a body clear of the snout's width costs no room; one grazing it costs less than head on", () => {
    const tip = ahead(BOAR_MUZZLE), w = BOAR_MUZZLE.halfWidthM;
    const at = (x: number, z: number) => roomNeeded({ x: 0, z: 0 }, 0, tip, w, [{ x, z, radius: PLAYER_R }]);
    assert.equal(at(0.9, 0.85), 0);
    assert.equal(at(0, -1.2), 0, "behind");
    assert.equal(at(0, 3), 0, "out of reach");
    assert.ok(at(0.3, 1.2) > 0 && at(0.3, 1.2) < at(0, 1.24));
  });

  test("turned: room is along the beast's own facing", () => {
    const tip = ahead(WOLF_MUZZLE), yaw = Math.PI / 2;
    assert.ok(roomNeeded({ x: 0, z: 0 }, yaw, tip, 0.1, [{ x: 0.9, z: 0, radius: PLAYER_R }]) > 0.8);
    assert.equal(roomNeeded({ x: 0, z: 0 }, yaw, tip, 0.1, [{ x: 0, z: 0.9, radius: PLAYER_R }]), 0);
  });

  test("a nose tipped down reaches less far ahead", () => {
    assert.ok(tipAhead(BOAR_MUZZLE, 0.5, 0, 0) < ahead(BOAR_MUZZLE));
  });

  test("standing back is at once; coming forward again is eased", () => {
    assert.equal(easeRoom(0, 0.9, 1 / 60), 0.9);
    const back = easeRoom(0.9, 0, 1 / 60);
    assert.ok(back > 0.7 && back < 0.9, `${back}`);
    let r = 0.9;
    for (let i = 0; i < 60; i++) r = easeRoom(r, 0, 1 / 60);
    assert.ok(r < 0.01, `after a second ${r}`);
  });
});
