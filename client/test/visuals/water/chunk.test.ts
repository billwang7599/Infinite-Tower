import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Scene } from "@babylonjs/core/scene.js";
import { tileAt, type WorldMap } from "@infinite-tower/shared";
import { WATER_DEPTH_TILES, waterMap } from "../../../src/modes/overworld/water.js";
import { chunkWater } from "../../../src/visuals/water/chunk.js";

// A staircase pool (convex and concave corners, a one-tile notch) with a bridge across its east arm.
const ROWS = [
  "................",
  "................",
  "..~~~~~.........",
  "..~~~~~~~~......",
  ".~~~~~~~~~~.....",
  ".~~~.~~~~~~=....",
  ".~~~~~~~~~~=~~~.",
  "..~~~~~~~~~=~~~.",
  "...~~~~~~~......",
  "....~~~~........",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
];
const MAP = { bounds: { x: 0, z: 0, w: 16, h: 16 }, tiles: ROWS } as unknown as WorldMap;
const CHUNK = { x: 0, z: 0, w: 16, h: 16 };
const wet = (x: number, z: number) => tileAt(MAP, x, z) === "water";
const surfaceY = -WATER_DEPTH_TILES.surface;

function build() {
  const scene = new Scene(new NullEngine());
  const run = chunkWater(scene, MAP, waterMap(MAP), CHUNK, null as unknown as Material, new TransformNode("root", scene));
  let step = run.next();
  while (!step.done) step = run.next();
  const g = step.value.ground;
  return {
    pos: g.getVerticesData(VertexBuffer.PositionKind)!, uv: g.getVerticesData(VertexBuffer.UVKind)!,
    idx: g.getIndices()!,
  };
}

describe("the sunk ground by water", () => {
  const { pos, uv, idx } = build();
  const tri = (k: number) => [idx[k]!, idx[k + 1]!, idx[k + 2]!];
  const uvOf = (v: number) => [uv[v * 2]! * CHUNK.w + CHUNK.x, uv[v * 2 + 1]! * CHUNK.h + CHUNK.z] as const;

  test("no triangle's paint spans more than about a tile, corners included", () => {
    for (let k = 0; k < idx.length; k += 3) {
      const vs = tri(k);
      const wide = vs.some((a) => vs.some((b) => Math.hypot(pos[a * 3]! - pos[b * 3]!, pos[a * 3 + 2]! - pos[b * 3 + 2]!) > 0.5));
      if (wide) continue; // dry land is drawn in long flat runs, and walls a tile long; the bank in quarter-tile cells
      for (const a of vs) for (const b of vs) {
        const [ua, va] = uvOf(a), [ub, vb] = uvOf(b);
        assert.ok(Math.hypot(ua - ub, va - vb) <= 1.05, `triangle at ${pos[a * 3]},${pos[a * 3 + 2]} spans ${Math.hypot(ua - ub, va - vb)}`);
      }
    }
  });

  test("ground above the water never shows the bed's paint: no dark fins at the corners", () => {
    const fins: string[] = [];
    for (let k = 0; k < idx.length; k += 3) {
      const vs = tri(k);
      for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5],
        [0.5, 0, 0.5], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]] as const) {
        const w = [a, b, c];
        const at = (f: (v: number) => number) => vs.reduce((s, v, i) => s + f(v) * w[i]!, 0);
        const y = at((v) => pos[v * 3 + 1]!);
        if (y < surfaceY) continue;
        const u = at((v) => uvOf(v)[0]), t = at((v) => uvOf(v)[1]);
        // Deep inside a water tile's paint, not on its edge's texels (a dry tile's flat edge may touch them).
        if ([[-1, -1], [-1, 1], [1, -1], [1, 1]].every(([du, dt]) => wet(u + du! * 0.03, t + dt! * 0.03))) fins.push(`(${at((v) => pos[v * 3]!).toFixed(2)}, ${at((v) => pos[v * 3 + 2]!).toFixed(2)}) paints (${u.toFixed(2)}, ${t.toFixed(2)})`);
      }
    }
    assert.deepEqual(fins.slice(0, 4), [], `${fins.length} dry-looking points paint the bed`);
  });

  test("a bridge's deck keeps its wall down to the bed", () => {
    let wall = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const vs = tri(k), xs = vs.map((v) => pos[v * 3]!), ys = vs.map((v) => pos[v * 3 + 1]!);
      if (xs.every((x) => Math.abs(x - 11) < 1e-6 || Math.abs(x - 12) < 1e-6) && new Set(xs).size === 1
        && Math.min(...ys) < -WATER_DEPTH_TILES.bank) wall++;
    }
    assert.ok(wall >= 4, `bridge walls: ${wall} triangles`);
  });
});
