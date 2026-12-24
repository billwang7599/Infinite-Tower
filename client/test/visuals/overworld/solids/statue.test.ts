import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { STATUE, statueShape } from "../../../../src/visuals/overworld/solids/statue.js";

const shape = statueShape();
const points = Array.from({ length: shape.pos.length / 3 }, (_, k) => shape.pos.slice(k * 3, k * 3 + 3) as [number, number, number]);

/** How wide (x) and deep (z) the figure is between two heights. */
function spanAt(y0: number, y1: number): { w: number; d: number } {
  const at = points.filter(([, y]) => y >= y0 && y <= y1);
  const xs = at.map(([x]) => x), zs = at.map(([, , z]) => z);
  return { w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs) };
}

describe("the market statue", () => {
  test("stays inside the box it hides the walker by", () => {
    const half = STATUE.widthTiles / 2;
    for (const [x, y, z] of points) {
      assert.ok(Math.abs(x) <= half && Math.abs(z) <= half, `(${x}, ${z}) sticks out of its plinth`);
      assert.ok(y >= 0 && y <= STATUE.heightTiles, `${y} is above its box`);
    }
  });

  test("is shaded smooth: every normal is a unit vector", () => {
    for (let k = 0; k < shape.nrm.length; k += 3) {
      assert.ok(Math.abs(Math.hypot(shape.nrm[k]!, shape.nrm[k + 1]!, shape.nrm[k + 2]!) - 1) < 1e-3);
    }
  });

  test("reads as a figure: a head clearly narrower than square shoulders, the robe widest at its hem", () => {
    const head = spanAt(2.55, 2.75), shoulders = spanAt(2.05, 2.2), hem = spanAt(0.15, 0.3);
    assert.ok(head.w < shoulders.w * 0.6, `head ${head.w} against shoulders ${shoulders.w}`);
    assert.ok(head.w > 0.3, `head ${head.w} too small to read`);
    assert.ok(hem.w > shoulders.w * 0.95, `hem ${hem.w} against shoulders ${shoulders.w}`);
  });

  test("its head has a front and a back: a nose out past the brow, hair falling behind to the shoulders", () => {
    const zs = (y0: number, y1: number) => points.filter(([x, y]) => Math.abs(x) < 0.06 && y > y0 && y < y1).map(([, , z]) => z);
    const nose = Math.min(...zs(2.53, 2.62)), brow = Math.min(...zs(2.7, 2.76)), nape = Math.max(...zs(2.2, 2.35));
    assert.ok(nose < brow - 0.02, `nose ${nose} against brow ${brow}`);
    assert.ok(nape > 0.2, `hair at the nape reaches ${nape}`);
  });
});
