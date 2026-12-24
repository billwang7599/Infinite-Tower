import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { wrapAngle } from "@infinite-tower/shared";
import { isArenaPlant } from "../../../../src/visuals/arenas/plants.js";
import { clearingLayout, SMITHY_ANGLE } from "../../../../src/visuals/arenas/forest-clearing/layout.js";
import { MODELS } from "../../../../src/visuals/models/catalog.js";
import { isTree } from "../../../../src/visuals/trees/treeCatalog.js";

const RADIUS = 16;
const layout = clearingLayout(RADIUS);
const angleOf = ({ x, z }: { x: number; z: number }) => Math.atan2(x, z);

describe("the forest clearing's props", () => {
  test("all stand outside the arena's wall, where no fighter can reach them", () => {
    for (const { name, spot } of layout) assert.ok(Math.hypot(spot.x, spot.z) >= RADIUS + 0.5, `${name} inside`);
  });

  test("its ring is what's left of standing stones: uneven groups of unlike sizes round the clearing, never a fence", () => {
    const ring = layout.filter((p) => p.name.startsWith("arena-menhir"));
    assert.ok(ring.length >= 10 && ring.length <= 18, `${ring.length} stones`);
    const sizes = ring.map((p) => p.spot.scale), turns = ring.map((p) => angleOf(p.spot)).sort((a, b) => a - b);
    assert.ok(Math.max(...sizes) >= 2 * Math.min(...sizes), "all of a size");
    const gaps = turns.map((a, i) => (i ? a - turns[i - 1]! : a - turns[turns.length - 1]! + 2 * Math.PI));
    assert.ok(Math.max(...gaps) >= 4 * Math.min(...gaps), "evenly spaced");
    assert.ok(Math.max(...gaps) < 1.3, "a side with none");
    assert.ok(new Set(ring.map((p) => p.name)).size >= 2, "one stone over and over");
    for (const p of ring) assert.ok(Math.hypot(p.spot.x, p.spot.z) < RADIUS + 2.2);
  });

  // The stones' models float a metre over their own ground; the tall grass hid it.
  test("each stone stands in the ground, not over it", () => {
    const footOf = (name: string) => {
      const file = readFileSync(new URL(`../../../../public/models/${name}.glb`, import.meta.url));
      const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as
        { meshes: { primitives: { attributes: { POSITION: number } }[] }[]; accessors: { min: number[] }[] };
      return Math.min(...json.meshes.flatMap((m) => m.primitives.map((p) => json.accessors[p.attributes.POSITION]!.min[1]!)));
    };
    for (const p of layout.filter((q) => q.name.startsWith("arena-menhir"))) {
      const foot = (p.spot.y ?? 0) + footOf(p.name) * p.spot.scale;
      assert.ok(foot < -0.05 && foot > -0.4, `${p.name}'s foot at ${foot.toFixed(2)} m`);
    }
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

  test("only models, trees and plants there are, and the same every time", () => {
    for (const p of layout) assert.ok((MODELS as readonly string[]).includes(p.name) || isTree(p.name) || isArenaPlant(p.name), p.name);
    assert.deepEqual(clearingLayout(RADIUS), layout);
  });
});
