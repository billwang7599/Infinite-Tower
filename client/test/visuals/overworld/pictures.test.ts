import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { SpriteView } from "../../../src/gfx/views.js";
import { PAINT_AHEAD_GAP_MS, Pictures } from "../../../src/visuals/overworld/pictures.js";
import { paintAll } from "../../fixtures/painting.js";

function setUp(views: SpriteView[]) {
  const painted: string[] = [];
  const paint = Object.fromEntries(views.map((v) => [v, () => { painted.push(v); return v; }]));
  return { painted, pictures: new Pictures<string>(paint as unknown as { side: () => string }) };
}

describe("someone's pictures", () => {
  test("only the one shown is painted at once, the rest one at a time after, each once", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { painted, pictures } = setUp(["front", "side", "back"]);
    assert.deepEqual(painted, [], "nothing until they're seen");
    assert.equal(pictures.of("side", 1).picture, "side");
    assert.deepEqual(painted, ["side"]);
    t.mock.timers.tick(PAINT_AHEAD_GAP_MS);
    assert.deepEqual(painted, ["side", "front"]);
    for (let i = 0; i < 5; i++) t.mock.timers.tick(PAINT_AHEAD_GAP_MS);
    assert.deepEqual(painted, ["side", "front", "back"]);
    pictures.of("back", 0);
    assert.equal(painted.length, 3);
  });

  test("a view without a picture shows the side, and seen head on or from behind keeps the way it was turned", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { pictures } = setUp(["side"]);
    assert.deepEqual(pictures.of("front", 0), { picture: "side", mirror: 0 });
    assert.deepEqual(pictures.of("frontQuarter", -1), { picture: "side", mirror: -1 });
    paintAll(t);
  });

  test("turned left is the mirror image, but for a view with a left picture of its own", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const pictures = new Pictures({ side: () => "side", front: () => "front", backQuarter: () => "right" }, { backQuarter: () => "left" });
    assert.deepEqual(pictures.of("side", -1), { picture: "side", mirror: -1 });
    assert.deepEqual(pictures.of("front", 0), { picture: "front", mirror: 1 });
    assert.deepEqual(pictures.of("backQuarter", 1), { picture: "right", mirror: 1 });
    assert.deepEqual(pictures.of("backQuarter", -1), { picture: "left", mirror: 1 });
    paintAll(t);
  });

  test("one there's another to show instead of is painted after the frame that asks, before the rest, and only it", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { pictures: busy, painted: others } = setUp(["front", "side", "back"]), { pictures, painted } = setUp(["side", "back"]);
    busy.of("side", 1);
    assert.equal(pictures.ready("back", 0), null);
    assert.equal(pictures.ready("back", 0), null);
    assert.deepEqual(painted, []);
    t.mock.timers.tick(PAINT_AHEAD_GAP_MS);
    assert.deepEqual([painted, others], [["back"], ["side"]]);
    assert.deepEqual(pictures.ready("back", 0), { picture: "back", mirror: 1 });
    paintAll(t);
    assert.deepEqual(painted, ["back"]);
  });
});
