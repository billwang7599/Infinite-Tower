import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ringSurface } from "../../../src/visuals/toon/rings.js";

const ring = (y: number, r: number, sides: number) => Array.from({ length: sides }, (_, k) => {
  const a = (2 * Math.PI * k) / sides;
  return [r * Math.sin(a), y, r * Math.cos(a)];
}).flat();

describe("a ring surface", () => {
  const sides = 12, s = ringSurface([ring(0, 1, sides), ring(1, 1, sides), ring(2, 0.5, sides)], sides);
  const normal = (v: number) => [0, 1, 2].map((c) => s.normals[v * 3 + c]!);

  test("has no crease at its seam: the seam's two copies share one normal", () => {
    for (let i = 0; i < 3; i++) assert.deepEqual(normal(i * (sides + 1)), normal(i * (sides + 1) + sides));
  });

  test("keeps its side smooth where a cap meets it: the cap has points of its own, facing straight out of the end", () => {
    const sideNormal = normal(0);
    assert.ok(Math.abs(sideNormal[1]!) < 0.5, `the bottom ring's normal stays on the side: ${sideNormal}`);
    const capCentre = 3 * (sides + 1);
    assert.ok(normal(capCentre)[1]! < -0.99, "the bottom cap faces down");
  });

  test("closes to a point at a ring of no size, with no cap", () => {
    const pointed = ringSurface([ring(0, 1, sides), ring(1, 0, sides)], sides);
    assert.equal(pointed.positions.length / 3, 2 * (sides + 1) + (sides + 2));
    const tip = sides + 1;
    assert.ok(pointed.normals[tip * 3 + 1]! > 0.6, "the tip points along the shape");
  });
});
