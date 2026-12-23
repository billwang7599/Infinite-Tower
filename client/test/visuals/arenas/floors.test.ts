import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { bog, clearing, JOINT_SOFT_M, patchy, plaza, rimmed, slabs, type FloorColor } from "../../../src/visuals/arenas/floors.js";
import { RAMPS, tone } from "../../../src/visuals/arenas/ramps.js";

const RADIUS = 16;
const luma = ([r, g, b]: [number, number, number]) => 0.299 * r + 0.587 * g + 0.114 * b;
const samples = (floor: FloorColor, within: number) => {
  const out: number[] = [];
  for (let x = -within; x <= within; x += 0.173) {
    for (let z = -within; z <= within; z += 0.191) if (Math.hypot(x, z) < within) out.push(luma(floor(x, z)));
  }
  return out.sort((a, b) => a - b);
};

describe("the arenas' floors", () => {
  test("are calm: away from the joints, light and dark differ by about 12% at most (the style sheet)", () => {
    for (const [name, floor] of Object.entries({ plaza: plaza(RADIUS), slabs: slabs(RADIUS), clearing: clearing(RADIUS),
      bog: bog(RADIUS) })) {
      const all = samples(floor, RADIUS - 2);
      // The joints are a few percent of the floor: the spread of the rest is the surface's own.
      const lo = all[Math.floor(all.length * 0.08)]!, hi = all[Math.floor(all.length * 0.98)]!;
      assert.ok((hi - lo) / hi <= 0.2, `${name}: ${((hi - lo) / hi * 100).toFixed(1)}%`);
    }
  });

  test("joints are the stone's own shade, never near black", () => {
    const shade = luma([...Color3.FromHexString(RAMPS.wildStone[2]).asArray()] as [number, number, number]);
    for (const floor of [plaza(RADIUS), slabs(RADIUS)]) {
      const darkest = samples(floor, RADIUS - 2)[0]!;
      assert.ok(darkest >= shade * 0.85, `${darkest} against the ramp's shade ${shade}`);
    }
  });

  test("joints are soft over several of the floor picture's texels, so slanted ones don't stair-step", () => {
    // stage.ts: a 1024-texel picture across the ring and 3 m past it.
    const texelM = (2 * (RADIUS + 3)) / 1024;
    assert.ok(JOINT_SOFT_M >= 2.5 * texelM, `a joint fades over ${(JOINT_SOFT_M / texelM).toFixed(1)} texels`);
    for (const [name, floor] of Object.entries({ plaza: plaza(RADIUS), slabs: slabs(RADIUS) })) {
      let worst = 0;
      for (let a = 0.1; a < 6.2; a += 0.37) {
        for (let r = 2; r < RADIUS - 2; r += texelM) {
          const at = (q: number) => luma(floor(Math.cos(a) * q, Math.sin(a) * q));
          worst = Math.max(worst, Math.abs(at(r + texelM) - at(r)));
        }
      }
      assert.ok(worst < 0.1, `${name}: a step of ${worst.toFixed(3)} between neighbouring texels`);
    }
  });

  test("melt into the ground past the ring, with no hard edge", () => {
    const ground = patchy("grass", 1.3, 1.3, 1), stone = tone("wildStone", 0.8).asArray() as [number, number, number];
    const floor = rimmed(RADIUS, () => stone, ground, 2), far = luma(ground(0, 0));
    for (let a = 0; a < 6.28; a += 0.3) {
      const at = (r: number) => luma(floor(Math.sin(a) * r, Math.cos(a) * r));
      assert.ok(Math.abs(at(RADIUS + 2.6) - far) < 1e-6, "ground by the floor's edge");
      for (let r = RADIUS - 1; r < RADIUS + 2.6; r += 0.05) {
        assert.ok(Math.abs(at(r + 0.05) - at(r)) < 0.012, `a step at ${r.toFixed(2)} m`);
      }
    }
  });

  test("every tone comes from a ramp", () => {
    assert.equal(tone("wildStone", 0).toHexString().toLowerCase(), RAMPS.wildStone[0]);
    assert.equal(tone("wildStone", 2).toHexString().toLowerCase(), RAMPS.wildStone[2]);
    assert.equal(tone("wildStone", 1.5).toHexString().toLowerCase(),
      Color3.Lerp(Color3.FromHexString(RAMPS.wildStone[1]), Color3.FromHexString(RAMPS.wildStone[2]), 0.5).toHexString().toLowerCase());
  });
});
