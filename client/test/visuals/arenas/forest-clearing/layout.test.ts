import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { wrapAngle } from "@infinite-tower/shared";
import { clearingLayout, SMITHY_ANGLE } from "../../../../src/visuals/arenas/forest-clearing/layout.js";
import { MODELS } from "../../../../src/visuals/models/catalog.js";

const RADIUS = 16;
const layout = clearingLayout(RADIUS);
const angleOf = ({ x, z }: { x: number; z: number }) => Math.atan2(x, z);

describe("the forest clearing's props", () => {
  test("all stand outside the arena's wall, where no fighter can reach them", () => {
    for (const { name, spot } of layout) assert.ok(Math.hypot(spot.x, spot.z) >= RADIUS + 0.5, `${name} inside`);
  });

  test("its ring is standing stones, round the whole clearing", () => {
    const ring = layout.filter((p) => p.name.startsWith("arena-menhir"));
    assert.ok(ring.length >= 20, `${ring.length} stones`);
    assert.ok(new Set(ring.map((p) => p.name)).size >= 2, "one stone over and over");
    for (const p of ring) assert.ok(Math.hypot(p.spot.x, p.spot.z) < RADIUS + 1.5);
  });

  test("the ring opens before the forge and anvil, so they're seen from inside it", () => {
    const ring = layout.filter((p) => p.name.startsWith("arena-menhir"));
    for (const piece of ["forge", "anvil"] as const) {
      const at = layout.find((p) => p.name === piece)!.spot;
      for (const p of ring) {
        assert.ok(Math.abs(wrapAngle(angleOf(p.spot) - angleOf(at))) > 0.12, `a stone hides the ${piece}`);
      }
    }
    assert.ok(Math.abs(wrapAngle(angleOf(layout.find((p) => p.name === "forge")!.spot) - SMITHY_ANGLE)) < 0.1);
  });

  test("only models there are, and the same every time", () => {
    for (const p of layout) assert.ok((MODELS as readonly string[]).includes(p.name), p.name);
    assert.deepEqual(clearingLayout(RADIUS), layout);
  });
});
