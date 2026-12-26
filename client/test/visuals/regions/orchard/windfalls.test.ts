import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { TileKind } from "@infinite-tower/shared";
import type { GroundSpot } from "../../../../src/visuals/regions/smooth/grounds.js";
import { ORCHARD_GROUNDS, windfalls } from "../../../../src/visuals/regions/orchard/smooth.js";

const spotOf = (u: number, v: number, kindAt: GroundSpot["kindAt"]): GroundSpot => ({ tx: Math.floor(u), tz: Math.floor(-v), kindAt, theme: "orchard" });
/** How much of a patch of ground is red as an apple. */
function redShare(kind: TileKind, kindAt: GroundSpot["kindAt"]): number {
  let red = 0, all = 0;
  for (let u = 0.02; u < 12; u += 0.04) {
    for (let v = 0.02; v < 12; v += 0.04) {
      const [r, g] = ORCHARD_GROUNDS[kind](u, v, spotOf(u, v, kindAt));
      if (r > g * 1.7) red++;
      all++;
    }
  }
  return red / all;
}

describe("the Orchard's windfalls", () => {
  test("lie thick under the trees and in their drifts, and only here and there in the open", () => {
    const open = redShare("grass", () => "grass"), under = redShare("grass", () => "tree"), drift = redShare("flowers", () => "flowers");
    assert.ok(under > open * 4 && drift > open * 4, `${under}, ${drift}, ${open}`);
    assert.ok(drift < 0.2, "never a red carpet");
  });
  test("never colour the blades that grow there, which ask for the ground's own colour off any map", () => {
    assert.equal(redShare("grass", () => null), 0);
  });
  test("no chance, no apples: the ground as it was", () => {
    assert.deepEqual(windfalls(3.3, 4.4, [0.2, 0.3, 0.1], 0), [0.2, 0.3, 0.1]);
  });
});
