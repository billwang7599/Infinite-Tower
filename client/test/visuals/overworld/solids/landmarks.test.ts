import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { inRect, isSolid, seededRandom } from "@infinite-tower/shared";
import { tileLooksOf } from "../../../../src/visuals/regions/index.js";
import { tileProps } from "../../../../src/visuals/regions/tiles.js";
import { WORLD } from "../../../../../server/src/core/world/index.js";
import { clearOfLandmarks, LANDMARKS, landmarksIn, landmarksOf } from "../../../../src/visuals/overworld/solids/landmarks.js";

const placed = landmarksIn(WORLD.layout);

describe("landmarks", () => {
  test("every one is placed, in a region that exists", () => {
    assert.equal(placed.length, Object.values(LANDMARKS).flat().length);
  });
  test("each stands on solid tiles only, so nobody walks through it", () => {
    for (const { block: { rect } } of placed) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        for (let z = rect.z; z < rect.z + rect.h; z++) assert.ok(isSolid(WORLD.layout, x + 0.5, z + 0.5), `open ground at ${x}, ${z}`);
      }
    }
  });
  test("its shape keeps to its tiles and its height, with a finite corner everywhere", () => {
    for (const { landmark: { shape, rect, heightTiles } } of placed) {
      const { pos } = shape(seededRandom(1));
      assert.ok(pos.length > 0 && pos.every(Number.isFinite));
      for (let k = 0; k < pos.length; k += 3) {
        assert.ok(Math.abs(pos[k]!) <= rect.w / 2 + 0.4 && Math.abs(pos[k + 2]!) <= rect.h / 2 + 0.4, "out past its tiles");
        assert.ok(pos[k + 1]! <= heightTiles + 0.5 && pos[k + 1]! >= -0.01, `corner at ${pos[k + 1]}`);
      }
    }
  });
  test("what its tiles carry gives way to it, boulders too", () => {
    const { x, z, w, h } = WORLD.layout.bounds, all = tileProps(WORLD.layout, { x, z, w, h }, tileLooksOf(WORLD.layout));
    const under = (props: readonly { x: number; z: number }[]) =>
      props.filter((p) => placed.some(({ block: { rect } }) => inRect(rect, p.x, p.z))).length;
    assert.ok(under(all) > 0, "nothing to clear");
    const kept = clearOfLandmarks(WORLD.layout, all);
    assert.equal(under(kept), 0);
    assert.equal(kept.length, all.length - under(all));
  });
  test("one chunk draws each", () => {
    for (const { block } of placed) {
      const x = Math.floor((block.rect.x + block.rect.w / 2) / 16) * 16, z = Math.floor((block.rect.z + block.rect.h / 2) / 16) * 16;
      const by = [-16, 0, 16].flatMap((dx) => [-16, 0, 16].map((dz) => landmarksOf(WORLD.layout, { x: x + dx, z: z + dz, w: 16, h: 16 })))
        .filter((found) => found.some((l) => inRect(l.block.rect, block.rect.x, block.rect.z)));
      assert.equal(by.length, 1);
    }
  });
});
