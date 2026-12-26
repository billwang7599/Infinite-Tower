import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Scene } from "@babylonjs/core/scene.js";
import { tileAt, type WorldMap } from "@infinite-tower/shared";
import { WATER_DEPTH_TILES, waterMap } from "../../../src/modes/overworld/water.js";
import { drownedTint, TINT_TO, type RGB } from "../../../src/visuals/water/bedTint.js";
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

const LAND: RGB = [0.85, 0.8, 0.65], BED: RGB = [0.3, 0.4, 0.38];
const paintOf = (x: number, z: number): RGB => (wet(x + 0.5, z + 0.5) ? BED : LAND);

function build(paint?: typeof paintOf) {
  const scene = new Scene(new NullEngine());
  const run = chunkWater(
    scene, MAP, waterMap(MAP), CHUNK, null as unknown as Material, new TransformNode("root", scene), paint,
  );
  let step = run.next();
  while (!step.done) step = run.next();
  const g = step.value.ground;
  return {
    pos: g.getVerticesData(VertexBuffer.PositionKind)!, uv: g.getVerticesData(VertexBuffer.UVKind)!,
    idx: g.getIndices()!, col: g.getVerticesData(VertexBuffer.ColorKind)!,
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

  test("where a deck meets land that sinks to the water, its wall closes the step: nothing shows through", () => {
    // The deck's two ends, on the lines z = 11 and z = 8; each quarter of a tile along them.
    const gaps: string[] = [];
    let steps = 0;
    for (const z of [11, 8]) for (let q = 0; q < 4; q++) {
      const x = 11 + (q + 0.5) / 4;
      const onLine = (v: number) => Math.abs(pos[v * 3 + 2]! - z) < 1e-6;
      const lowest = (upright: boolean) => {
        let low = 0;
        for (let k = 0; k < idx.length; k += 3) {
          const vs = tri(k), on = vs.filter(onLine), xs = on.map((v) => pos[v * 3]!);
          if ((on.length === 3) !== upright || on.length < 2 || Math.min(...xs) > x || Math.max(...xs) < x) continue;
          low = Math.min(low, ...on.map((v) => pos[v * 3 + 1]!));
        }
        return low;
      };
      const land = lowest(false);
      if (land > -0.01) continue;
      steps++;
      if (lowest(true) > land + 1e-6) gaps.push(`(${x}, ${z}) open down to ${land.toFixed(2)}`);
    }
    assert.ok(steps > 0, "the land by the deck's ends sinks somewhere");
    assert.deepEqual(gaps, []);
  });
});

describe("sunk land takes the bed's colour", () => {
  test("dry, a point keeps its paint; sunk past the edge, it reads as the bed", () => {
    assert.deepEqual(drownedTint(LAND, BED, 0), [1, 1, 1]);
    const t = drownedTint(LAND, BED, TINT_TO);
    t.forEach((m, c) => assert.ok(Math.abs(LAND[c]! * m - BED[c]!) < 1e-9));
  });

  test("the colour changes smoothly with depth", () => {
    for (let d = 0; d < 0.3; d += 0.005) {
      const a = drownedTint(LAND, BED, d), b = drownedTint(LAND, BED, d + 0.005);
      a.forEach((m, c) => assert.ok(Math.abs(LAND[c]! * (m - b[c]!)) < 0.05, `step at ${d.toFixed(3)}`));
    }
  });

  test("under the water, no colour step where the land's paint meets the bed's", () => {
    const { pos, uv, idx, col } = build(paintOf);
    const seen = new Map<string, number[][]>();
    for (let k = 0; k < idx.length; k += 3) {
      const vs = [idx[k]!, idx[k + 1]!, idx[k + 2]!];
      // A bridge's wall is meant to be dark at its foot.
      if (new Set(vs.map((v) => pos[v * 3]!)).size === 1 || new Set(vs.map((v) => pos[v * 3 + 2]!)).size === 1) continue;
      const cu = vs.reduce((s, v) => s + uv[v * 2]!, 0) / 3 * CHUNK.w, cv = vs.reduce((s, v) => s + uv[v * 2 + 1]!, 0) / 3 * CHUNK.h;
      const paint = paintOf(Math.floor(cu), Math.floor(cv));
      for (const v of vs) {
        if (pos[v * 3 + 1]! >= surfaceY) continue;
        const key = `${pos[v * 3]!.toFixed(3)},${pos[v * 3 + 2]!.toFixed(3)}`;
        const list = seen.get(key) ?? [];
        list.push(paint.map((p, c) => p * col[v * 4 + c]!));
        seen.set(key, list);
      }
    }
    let worst = 0, where = "";
    for (const [key, list] of seen) for (const a of list) for (const b of list) {
      const d = Math.max(...a.map((x, c) => Math.abs(x - b[c]!)));
      if (d > worst) { worst = d; where = key; }
    }
    assert.ok(worst < 0.04, `colour step ${worst.toFixed(3)} at ${where}`);
  });
});

describe("the sunk ground's light", () => {
  test("a bank is lit as flat land, as the ground shader lights it: without it (Low, Medium) a far bank facing the moon caught a pale band; walls keep their own", () => {
    const scene = new Scene(new NullEngine());
    const run = chunkWater(scene, MAP, waterMap(MAP), CHUNK, null as unknown as Material, new TransformNode("root", scene));
    let step = run.next();
    while (!step.done) step = run.next();
    const n = step.value.ground.getVerticesData(VertexBuffer.NormalKind)!;
    let sloped = 0, walls = 0;
    for (let v = 0; v < n.length / 3; v++) {
      const y = n[v * 3 + 1]!;
      if (y < 0.5) walls++;
      else if (y < 0.9999) sloped++;
    }
    assert.ok(walls > 0, "the bridge's walls are still there");
    assert.equal(sloped, 0);
  });
});
