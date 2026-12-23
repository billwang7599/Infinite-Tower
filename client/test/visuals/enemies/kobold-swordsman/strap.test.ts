import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sweepRings } from "../../../../src/visuals/enemies/form.js";
import { SHIELDBEARER_BUILD } from "../../../../src/visuals/enemies/kobold-shieldbearer/animation.js";
import { strapBodies, SWORDSMAN_BUILD } from "../../../../src/visuals/enemies/kobold-swordsman/model.js";
import { insideBody, strapKnots } from "../../../../src/visuals/enemies/kobold-swordsman/strap.js";

describe("the Kobold's baldric", () => {
  for (const build of [SWORDSMAN_BUILD, SHIELDBEARER_BUILD]) {
    it(`lies on the body along its whole length, never sunk or floating (bulk ${build.bulk})`, () => {
      const bodies = strapBodies(build.bulk);
      const rings = sweepRings(strapKnots(bodies, build.bulk), { smooth: 4, sides: 10 });
      rings.forEach((ring, i) => {
        const pts = Array.from({ length: ring.length / 3 }, (_, k) => ({ x: ring[3 * k]!, y: ring[3 * k + 1]!, z: ring[3 * k + 2]! }));
        const outside = pts.filter((p) => !insideBody(bodies, p)).length;
        // Its outer face shows: most of each ring is outside the drawn body.
        assert.ok(outside >= pts.length * 0.6, `ring ${i} sunk: ${outside}/${pts.length} outside`);
        // And it touches: some of the ring is within 1.5 cm of the body, in some direction.
        const steps = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
        const touches = pts.some((p) => steps.some(([x, y, z]) =>
          insideBody(bodies, { x: p.x + x * 0.015, y: p.y + y * 0.015, z: p.z + z * 0.015 })));
        assert.ok(touches, `ring ${i} floats`);
      });
    });
  }
  it("runs from under the belt to over the off shoulder", () => {
    const k = strapKnots(strapBodies(1), 1);
    assert.ok(k[0]!.at.y <= 0, "starts at the belt");
    assert.ok(k[0]!.at.x > 0 && k.at(-1)!.at.x < 0, "sword hip to off shoulder");
    assert.ok(Math.max(...k.map((n) => n.at.y)) > 0.5, "goes over the shoulder");
    assert.ok(k.at(-1)!.at.z < 0.08, "ends down the back");
  });
});
