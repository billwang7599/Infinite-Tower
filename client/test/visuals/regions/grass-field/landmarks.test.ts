import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GRASS_FIELD } from "../../../../../server/src/core/world/regions/grass-field.js";
import { GRASS_FIELD_LANDMARKS } from "../../../../src/visuals/regions/grass-field/landmarks.js";

const { tiles } = GRASS_FIELD, WIDE = tiles[0]!.length, HIGH = tiles.length;
const charAt = (x: number, z: number) => tiles[HIGH / 2 - 1 - z]![x + WIDE / 2]!;
const covered = (x: number, z: number) =>
  GRASS_FIELD_LANDMARKS.some(({ rect: r }) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.h);

describe("the Grass Field's landmarks", () => {
  test("its cart is a wooden one of its own, never the quarry's stone tub", () => {
    tiles.forEach((row, r) => [...row].forEach((char, c) => {
      if (char === "K") assert.ok(covered(c - WIDE / 2, HIGH / 2 - 1 - r), `row ${r}, column ${c}`);
    }));
  });
  test("they stand only on its cart and its rocks", () => {
    for (const { rect } of GRASS_FIELD_LANDMARKS) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        for (let z = rect.z; z < rect.z + rect.h; z++) assert.match(charAt(x, z), /[Ko]/, `${x}, ${z}`);
      }
    }
  });
});
