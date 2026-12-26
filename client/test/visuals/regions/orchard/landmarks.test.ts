import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { seededRandom } from "@infinite-tower/shared";
import { FALLOW_ORCHARD } from "../../../../../server/src/core/world/regions/fallow-orchard.js";
import { FALLOW_ORCHARD_LANDMARKS } from "../../../../src/visuals/regions/orchard/landmarks.js";
import { ruinedWall } from "../../../../src/visuals/regions/orchard/ruinedWall.js";

const { tiles } = FALLOW_ORCHARD, WIDE = tiles[0]!.length, HIGH = tiles.length;
const heightOf = (pos: readonly number[]) => Math.max(...pos.filter((_, k) => k % 3 === 1));

describe("the Orchard's landmarks", () => {
  test("every thing left lying is one of the Orchard's own, never the quarry's mine cart", () => {
    const covered = (x: number, z: number) =>
      FALLOW_ORCHARD_LANDMARKS.some(({ rect: r }) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.h);
    tiles.forEach((row, r) => [...row].forEach((char, c) => {
      if (char === "K") assert.ok(covered(c - WIDE / 2, HIGH / 2 - 1 - r), `row ${r}, column ${c}`);
    }));
  });
  test("no two stand on the same tile", () => {
    const seen = new Set<string>();
    for (const { rect: r } of FALLOW_ORCHARD_LANDMARKS) {
      for (let x = r.x; x < r.x + r.w; x++) {
        for (let z = r.z; z < r.z + r.h; z++) {
          assert.ok(!seen.has(`${x},${z}`), `${x},${z}`);
          seen.add(`${x},${z}`);
        }
      }
    }
  });
  test("the press house's gable stands well over the trees (under five tiles)", () => {
    assert.ok(Math.max(...FALLOW_ORCHARD_LANDMARKS.map((l) => heightOf(l.shape(seededRandom(1)).pos))) > 7);
  });
  test("each stays light: under 6,000 triangles, and all of them under 25,000", () => {
    const counts = FALLOW_ORCHARD_LANDMARKS.map((l) => l.shape(seededRandom(1)).idx.length / 3);
    assert.ok(Math.max(...counts) < 6000, `${counts}`);
    assert.ok(counts.reduce((a, b) => a + b, 0) < 25_000, `${counts}`);
  });
});

describe("ruinedWall", () => {
  /** The wall's front face, summed: what's stone and what's open. */
  const frontArea = (g: ReturnType<typeof ruinedWall>) => {
    let area = 0;
    for (let i = 0; i < g.idx.length; i += 3) {
      const [a, b, c] = [g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!];
      if (g.nrm[a * 3 + 2]! > -0.99) continue;
      const p = (k: number, d: number) => g.pos[k * 3 + d]!;
      area += Math.abs((p(b, 0) - p(a, 0)) * (p(c, 1) - p(a, 1)) - (p(c, 0) - p(a, 0)) * (p(b, 1) - p(a, 1))) / 2;
    }
    return area;
  };
  test("a window is a hole right through it", () => {
    const top = [[0, 3], [4, 3]] as const;
    assert.ok(Math.abs(frontArea(ruinedWall(top, [])) - 12) < 0.01);
    assert.ok(Math.abs(frontArea(ruinedWall(top, [{ x0: 1, x1: 2, y0: 1, y1: 2 }])) - 11) < 0.01);
  });
  test("its top follows the skyline, sheer breaks and slopes alike", () => {
    assert.ok(Math.abs(frontArea(ruinedWall([[0, 0.5], [2, 2.5], [2, 1], [3, 1]], [])) - 4) < 0.01);
  });
});
