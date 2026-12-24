import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import { createPileSacks, pileShown } from "../../../src/visuals/battle/pile.js";
import { makeToon } from "../../../src/visuals/toon/fighters.js";
import { ToonPlugin } from "../../../src/visuals/toon/plugin.js";
import { cardLensShown } from "../../../src/visuals/battle/fx/cards.js";

describe("a loot pile in a fight is a small sack that never covers your view", () => {
  const sack = { x: 0, y: 0, z: 0 };

  test("standing on it, it's gone; a step away it's whole", () => {
    assert.equal(pileShown({ x: 0, y: 0, z: 0 }, sack), 0);
    assert.equal(pileShown({ x: 0.15, y: 0, z: 0.1 }, sack), 0);
    assert.equal(pileShown({ x: 1, y: 0, z: 0 }, sack), 1, "a step away, looking down at it");
    assert.equal(pileShown(null, sack), 1, "no player of yours: whole");
  });

  test("it fades smoothly as you walk onto it", () => {
    let last = 1;
    for (let d = 1; d >= 0; d -= 0.05) {
      const s = pileShown({ x: d, y: 0, z: 0 }, sack);
      assert.ok(s <= last + 1e-9, `at ${d.toFixed(2)} m: ${s} after ${last}`);
      last = s;
    }
  });

  test("piles come and go without leaving meshes or materials behind, several at once", () => {
    const scene = new Scene(new NullEngine());
    const sacks = createPileSacks(scene, { toon: null, castShadows: () => {}, glint: null });
    const meshes0 = scene.meshes.length;
    sacks.sync([{ id: 1, x: 0, y: 0, z: 0 }], null);
    const perSack = scene.meshes.length - meshes0;
    assert.ok(perSack > 0);
    sacks.sync([{ id: 1, x: 0, y: 0, z: 0 }, { id: 2, x: 3, y: 0, z: 1 }, { id: 3, x: -2, y: 0, z: 4 }], null);
    assert.equal(scene.meshes.length - meshes0, 3 * perSack);
    const materials = scene.materials.length;
    for (let i = 0; i < 5; i++) {
      sacks.sync([], null);
      sacks.sync([{ id: 10 + i, x: 0, y: 0, z: 0 }, { id: 20 + i, x: 1, y: 0, z: 1 }], null);
    }
    assert.equal(scene.materials.length, materials, "materials are shared, not made per pile");
    sacks.sync([], null);
    assert.equal(scene.meshes.length, meshes0);
    sacks.dispose();
    assert.ok(scene.materials.length < materials, "disposing the set frees its materials");
  });
});

test("a pile is lit as the fighters are, so it isn't bleached by the sun or the moon", () => {
  const scene = new Scene(new NullEngine());
  createPileSacks(scene, { toon: makeToon(scene, () => 1), castShadows: () => {}, glint: null })
    .sync([{ id: 1, x: 0, y: 0, z: 0 }], null);
  for (const name of ["pile-canvas", "pile-cord", "pile-bone"]) {
    const toon = scene.getMaterialByName(name)!.pluginManager!.getPlugin<ToonPlugin>(ToonPlugin.NAME);
    assert.equal(toon?.fighter, true, name);
  }
});

describe("no effect card washes over the view, even with the eye right by it", () => {
  test("a card at the lens is gone, one a step off is whole", () => {
    assert.equal(cardLensShown(0.02, 0.3), 0);
    assert.equal(cardLensShown(1.5, 0.3), 1);
  });

  test("the chant's hand light (0.5 m ahead, 0.42 m below the eye) and a hit spark at arm's length still show", () => {
    assert.equal(cardLensShown(Math.hypot(0.5, 0.42), 0.08), 1);
    assert.ok(cardLensShown(0.9, 0.35) > 0.99);
  });

  test("a big card counts by its edge: a puff a metre wide half a metre off is faded", () => {
    assert.ok(cardLensShown(0.5, 1) < cardLensShown(0.5, 0.1));
  });
});
