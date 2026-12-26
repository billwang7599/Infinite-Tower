import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { TileKind } from "@infinite-tower/shared";
import type { GroundSpot } from "../../../../src/visuals/regions/smooth/grounds.js";
import { laidAt, PLAZA } from "../../../../src/visuals/regions/smooth/plaza.js";

// A plaza 30 tiles square of paving, cobbles beyond it, a 6 × 6 fountain in its middle (tiles 12..17).
const kindAt = (x: number, z: number): TileKind =>
  x < 0 || z < 0 || x >= 30 || z >= 30 ? "cobbles" : x >= 12 && x < 18 && z >= 12 && z < 18 ? "fountain" : "paving";
const spot = (x: number, z: number): GroundSpot => ({ tx: Math.floor(x), tz: Math.floor(z), kindAt, theme: "kingdom" });
const at = (x: number, z: number) => laidAt(x, -z, spot(x, z));

describe("Highmere's paving, laid as a floor", () => {
  test("a kerb runs along its edge with the street, and not a tile further in", () => {
    assert.equal(at(5.5, 0.1).part, "kerb");
    assert.equal(at(0.1, 5.5).part, "kerb");
    assert.equal(at(29.9, 5.5).part, "kerb");
    assert.notEqual(at(5.5, 1.5).part, "kerb");
  });

  test("round a fountain, rings of stone out to a band, then a worn walk, then the open courses", () => {
    assert.equal(at(15 + PLAZA.ringFrom + 0.5, 15).part, "ring");
    assert.equal(at(15, 15 - PLAZA.ringTo - PLAZA.band / 2).part, "band");
    const walk = at(15 + PLAZA.ringTo + PLAZA.band + PLAZA.walk * 0.55, 15);
    assert.ok(walk.part === "open" && walk.wear > 0.5, JSON.stringify(walk));
    const far = at(15 + 9.5, 15 + 9.5);
    assert.ok(far.part === "open" && far.wear === 0, JSON.stringify(far));
  });
});
