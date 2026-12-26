import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DUMMY, dummyShape, TARGET } from "../../../../src/visuals/overworld/solids/dummy.js";

const shape = dummyShape();
const points = Array.from({ length: shape.pos.length / 3 }, (_, k) => shape.pos.slice(k * 3, k * 3 + 3) as [number, number, number]);
const widthAt = (y0: number, y1: number) => {
  const xs = points.filter(([, y]) => y >= y0 && y <= y1).map(([x]) => x);
  return Math.max(...xs) - Math.min(...xs);
};

describe("a training dummy", () => {
  test("stands about as tall and wide as the sprite it replaces", () => {
    for (const [x, y] of points) {
      assert.ok(Math.abs(x) <= DUMMY.widthTiles / 2 + 1e-6, `${x} is past its arms`);
      assert.ok(y <= DUMMY.heightTiles + 1e-6, `${y} is over its head`);
    }
  });

  test("reads as a figure: arms wider than its body, a head narrower than it, on a thin post", () => {
    const arms = widthAt(0.95, 1.05), body = widthAt(0.6, 0.72), head = widthAt(1.25, 1.5), post = widthAt(0.4, 0.49);
    assert.ok(arms > body * 1.8, `arms ${arms} against body ${body}`);
    assert.ok(head < body && head > 0.25, `head ${head} against body ${body}`);
    assert.ok(post < head / 2, `post ${post} against head ${head}`);
  });

  test("its targets show to a camera looking down at 50 degrees, from its front, its back and a little from its sides", () => {
    const pitch = (50 * Math.PI) / 180, lean = TARGET.leanRad;
    const faces = [-1, 1].map((side) => [0, Math.sin(lean), side * Math.cos(lean)] as const);
    const shownFrom = (turn: number) => {
      const eye = [Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), -Math.cos(turn) * Math.cos(pitch)] as const;
      return Math.max(...faces.map((n) => n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2]));
    };
    for (const turn of [0, Math.PI]) assert.ok(shownFrom(turn) > 0.85, `${turn}: ${shownFrom(turn)}`);
    for (const turn of [Math.PI / 2, -Math.PI / 2]) assert.ok(shownFrom(turn) > 0.35, `${turn}: ${shownFrom(turn)}`);
    // Each hangs clear of the body it's tied to: the shape's points round its face lie past the sack's.
    const front = Math.min(...points.filter(([x, y]) => Math.abs(x) < 0.05 && y > 0.7 && y < 0.8).map(([, , z]) => z));
    assert.ok(front < -0.3, `the front target's foot is at ${front}`);
  });
});
