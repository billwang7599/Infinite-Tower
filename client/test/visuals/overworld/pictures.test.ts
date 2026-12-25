import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { SpriteView } from "../../../src/gfx/views.js";
import { PAINT_AHEAD_GAP_MS, Pictures } from "../../../src/visuals/overworld/pictures.js";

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
    assert.equal(pictures.of("side"), "side");
    assert.deepEqual(painted, ["side"]);
    t.mock.timers.tick(PAINT_AHEAD_GAP_MS);
    assert.deepEqual(painted, ["side", "front"]);
    for (let i = 0; i < 5; i++) t.mock.timers.tick(PAINT_AHEAD_GAP_MS);
    assert.deepEqual(painted, ["side", "front", "back"]);
    pictures.of("back");
    assert.equal(painted.length, 3);
  });

  test("a view without a picture shows the side", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { painted, pictures } = setUp(["side"]);
    assert.ok(!pictures.has("front") && pictures.has("side"));
    assert.equal(pictures.of("front"), "side");
    assert.deepEqual(painted, ["side"]);
    t.mock.timers.runAll();
  });
});
