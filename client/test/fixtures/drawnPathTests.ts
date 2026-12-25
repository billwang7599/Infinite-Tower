import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, test } from "node:test";
import { allMoves, apart, pathOf, type HeldIn, type Paths } from "./drawnPath.js";

/** Half a millimetre, and about 0.03° for an edge's way. */
const CLOSE_M = 0.0005, CLOSE_WAY = 0.0005;

/**
 * However the body behind it moves, everything held goes where it went before the body was given its weight
 * (6781c5e1; SAVE_DRAWN_PATH=1 writes the paths anew, only for a blade meant to move).
 */
export function drawnPathTests(helds: readonly HeldIn[]): void {
  for (const held of helds) {
    describe(`the drawn blade's path, held ${held}`, () => {
      const file = new URL(`./drawn-path/${held}.json.gz`, import.meta.url), moves = allMoves(held);
      if (process.env.SAVE_DRAWN_PATH) {
        writeFileSync(file, gzipSync(JSON.stringify(Object.fromEntries(moves.map((m) => [m.what, pathOf(m)])))));
      }
      const saved = JSON.parse(gunzipSync(readFileSync(file)).toString()) as Paths;
      test("every attack either hand, block, dodge, stagger and walk: each hand, tip and edge where it was", () => {
        for (const move of moves) {
          const now = pathOf(move), was = saved[move.what]!;
          assert.equal(now.length, was.length, move.what);
          const { atM, way, frame } = apart(now, was);
          assert.ok(atM <= CLOSE_M && way <= CLOSE_WAY, `${move.what}: ${(atM * 100).toFixed(2)} cm, ${way} at ${frame}`);
        }
      });
    });
  }
}
