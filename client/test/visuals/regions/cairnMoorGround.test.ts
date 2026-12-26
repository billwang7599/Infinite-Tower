import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { GroundSpot } from "../../../src/visuals/regions/smooth/grounds.js";
import { MOOR_GROUNDS } from "../../../src/visuals/regions/moor/smooth.js";

const HERE: GroundSpot = { tx: 0, tz: 0, kindAt: () => "grass", theme: "moor" };

describe("the moor's ground", () => {
  const spots = Array.from({ length: 4000 }, (_, i) => MOOR_GROUNDS.grass((i % 80) * 0.7, Math.floor(i / 80) * 0.9, HERE));
  test("is never violet: no spot is bluer than it's green", () => {
    for (const [, g, b] of spots) assert.ok(b <= g + 0.01, `${g} ${b}`);
  });
  test("is grey-green heather with rose in broad drifts, both easy to find", () => {
    const rose = spots.filter(([r, g]) => r > g * 1.15).length / spots.length, green = spots.filter(([r, g]) => g > r).length / spots.length;
    assert.ok(rose > 0.15 && green > 0.15, `rose ${rose}, green ${green}`);
  });
});
