import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isSolid } from "@infinite-tower/shared";
import { MODELS } from "../../../src/visuals/models/catalog.js";
import type { Prop, PropKind } from "../../../src/visuals/overworld/scenery.js";
import { MODEL_PROPS, modelProps, smithySpots } from "../../../src/visuals/overworld/sceneryModels.js";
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

  test("every model named is a real one", () => {
    for (const { models } of Object.values(MODEL_PROPS)) {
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
