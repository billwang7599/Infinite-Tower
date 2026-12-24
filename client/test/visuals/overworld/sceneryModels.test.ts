import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isSolid } from "@infinite-tower/shared";
import { isPainted, MODELS } from "../../../src/visuals/models/catalog.js";
import type { Prop, PropKind } from "../../../src/visuals/overworld/scenery.js";
import {
  anyHidesWalker, hidingModels, MODEL_PROPS, modelBlock, modelProps, smithySpots, SMOOTH_MODEL_PROPS,
} from "../../../src/visuals/overworld/sceneryModels.js";
import { testMap } from "../../fixtures/map.js";

// x ∈ [-4, 4], z ∈ [-2, 2]: a tree on the tile at (-4, 1), a rock at (0, 1), flowers at (2, -2).
const map = testMap(["T...o...", "........", "........", "......*."]);
const solid = (x: number, z: number) => isSolid(map, x, z);
const prop = (kind: PropKind, x: number, z: number, scale = 0.6): Prop => ({ kind, x, y: 0, z, scale });
const all = () => true;

describe("overworld props drawn as models", () => {
  test("a tree or rock standing on its solid tile is drawn as one of its models, and no longer as a sprite", () => {
    const { sprites, models } = modelProps([prop("tree", -3.5, 1.5), prop("rock", 0.5, 1.4, 0.75)], all, solid);
    assert.deepEqual(sprites, []);
    const placed = [...models].flatMap(([name, spots]) => spots.map((s) => ({ name, s })));
    assert.equal(placed.length, 2);
    assert.ok(MODEL_PROPS.tree!.models.includes(placed.find((p) => p.s.x === -3.5)!.name));
    assert.ok(MODEL_PROPS.rock!.models.includes(placed.find((p) => p.s.x === 0.5)!.name));
  });

  test("a model is drawn only on a solid tile, so what you see blocking you is what blocks you", () => {
    const { sprites, models } = modelProps([prop("rubble", 2.5, -1.5)], all, solid);
    assert.equal(sprites.length, 1);
    assert.equal(models.size, 0);
  });

  test("grass, flowers and the rest stay sprites; so does a tree whose model didn't load", () => {
    const tuft = prop("tuft", 0.5, 0.5), tree = prop("tree", -3.5, 1.5);
    const { sprites } = modelProps([tuft, tree], () => false, solid);
    assert.deepEqual(sprites, [tuft, tree]);
  });

  test("the same tree is the same model, turned the same way, every time its chunk is built", () => {
    const one = modelProps([prop("pine", -3.5, 1.5)], all, solid), two = modelProps([prop("pine", -3.5, 1.5)], all, solid);
    assert.deepEqual([...one.models], [...two.models]);
  });

  test("its feet stay on its tile and it stands about as tall as the sprite did", () => {
    const { models } = modelProps([prop("tree", -3.5, 1.5)], all, solid);
    const spot = [...models.values()][0]![0]!;
    assert.ok(Math.floor(spot.x) === -4 && Math.floor(spot.z) === 1, "off its tile");
    assert.ok(spot.scale > 0.3 && spot.scale < 0.55, `${spot.scale}`);
  });

  test("the smooth look's trees are look A's round ones, painted, with one autumn crown in eight", () => {
    const trees = SMOOTH_MODEL_PROPS.tree!.models, pines = SMOOTH_MODEL_PROPS.pine!.models;
    for (const name of [...trees, ...pines]) assert.ok(name.startsWith("round-") && isPainted(name), name);
    assert.equal(trees.length, 8);
    assert.equal(trees.filter((n) => n.includes("autumn")).length, 1);
  });

  test("the smooth look's trees and rocks stand on the same tiles at the same size as the old look's", () => {
    for (const kind of ["tree", "pine", "deadTree", "rock", "rubble"] as const) {
      const { tilesPerM, nominal } = SMOOTH_MODEL_PROPS[kind]!;
      assert.deepEqual({ tilesPerM, nominal }, { tilesPerM: MODEL_PROPS[kind]!.tilesPerM, nominal: MODEL_PROPS[kind]!.nominal });
    }
  });

  test("the smooth look draws every tree, the dead ones too, as a painted model with no outline", () => {
    for (const kind of ["tree", "pine", "deadTree"] as const) {
      for (const name of SMOOTH_MODEL_PROPS[kind]!.models) assert.ok(isPainted(name), `${kind}: ${name}`);
    }
  });

  test("every model named is a real one", () => {
    for (const { models } of [...Object.values(MODEL_PROPS), ...Object.values(SMOOTH_MODEL_PROPS)]) {
      for (const name of models) assert.ok((MODELS as readonly string[]).includes(name), name);
    }
  });
});

describe("the smithy", () => {
  for (const rect of [{ x: 10, z: 4, w: 1, h: 3 }, { x: 10, z: 4, w: 3, h: 1 }]) {
    test(`a forge and an anvil, both on the forge's own tiles (${rect.w}×${rect.h})`, () => {
      const spots = smithySpots(rect);
      assert.deepEqual(spots.map((s) => s.name).sort(), ["anvil", "forge"]);
      for (const { spot } of spots) {
        assert.ok(spot.x > rect.x && spot.x < rect.x + rect.w && spot.z > rect.z && spot.z < rect.z + rect.h);
      }
    });
  }
});

describe("trees open the walker's hole", () => {
  // The camera up and to the south, the walker at the origin (as hidesWalker's tests have it).
  const eye = { x: 0, y: 16, z: 14 }, feet = { x: 0, y: 0, z: 1 };
  const size = { halfWidthM: 2, heightM: 6 };
  const tree = (x: number, z: number, scale = 0.42) => ({ x, y: 0, z, scale, yaw: 1 });

  test("only the tall props' models do: trees, pines and dead trees, never rocks or the smithy", () => {
    for (const table of [MODEL_PROPS, SMOOTH_MODEL_PROPS]) {
      const hiding = hidingModels(table);
      for (const kind of ["tree", "pine", "deadTree"] as const) for (const m of table[kind]!.models) assert.ok(hiding.has(m), m);
      for (const kind of ["rock", "rubble"] as const) for (const m of table[kind]!.models) assert.ok(!hiding.has(m), m);
      assert.ok(!hiding.has("forge") && !hiding.has("anvil"));
    }
  });

  test("a tree's block is its model's size at its spot's scale, round its trunk, from its foot up", () => {
    const block = modelBlock(tree(3, 4), size);
    assert.ok(Math.abs(block.rect.w - 2 * 2 * 0.42) < 1e-9 && Math.abs(block.rect.h - block.rect.w) < 1e-9);
    assert.ok(Math.abs(block.rect.x + block.rect.w / 2 - 3) < 1e-9 && Math.abs(block.rect.z + block.rect.h / 2 - 4) < 1e-9);
    assert.ok(Math.abs(block.topY - 6 * 0.42) < 1e-9);
  });

  test("a tree between the camera and the walker hides them; one behind or well beside them doesn't", () => {
    const blocks = (...at: [number, number][]) => at.map(([x, z]) => modelBlock(tree(x, z), size));
    assert.equal(anyHidesWalker(blocks([0, 2.5]), eye, feet), true);
    assert.equal(anyHidesWalker(blocks([0, -2], [6, 3]), eye, feet), false);
    assert.equal(anyHidesWalker(blocks([0, -2], [6, 3], [0.4, 2.2]), eye, feet), true);
    assert.equal(anyHidesWalker([], eye, feet), false);
  });
});
