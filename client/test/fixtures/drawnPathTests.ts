import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, test } from "node:test";
import { allMoves, apart, elbowJump, pathOf, type HeldIn, type Move, type Paths } from "./drawnPath.js";

/** Half a millimetre, and about 0.03° for an edge's way. */
const CLOSE_M = 0.0005, CLOSE_WAY = 0.0005;

/** At 60 fps, an elbow swinging round quickly to clear the body. */
const MOST_OVER_M = 0.09;

/**
 * However the body behind it moves, everything held goes where it went before the body was given its weight
 * (6781c5e1; SAVE_DRAWN_PATH=1 writes the paths anew, only for a blade meant to move).
 */
export function drawnPathTests(helds: readonly HeldIn[]): void {
  for (const held of helds) drawnPathTest(`held ${held}`, held, allMoves(held));
}

export function drawnPathTest(what: string, name: string, moves: readonly Move[]): void {
  describe(`the drawn blade's path, ${what}`, () => {
    const file = new URL(`./drawn-path/${name}.json.gz`, import.meta.url);
    if (process.env.SAVE_DRAWN_PATH) {
      writeFileSync(file, gzipSync(JSON.stringify(Object.fromEntries(moves.map((m) => [m.what, pathOf(m)])))));
    }
    const saved = JSON.parse(gunzipSync(readFileSync(file)).toString()) as Paths;
    test("each hand, tip and edge where it was", () => {
      for (const move of moves) {
        const now = pathOf(move), was = saved[move.what]!;
        assert.equal(now.length, was.length, move.what);
        const { atM, way, frame } = apart(now, was);
        assert.ok(atM <= CLOSE_M && way <= CLOSE_WAY, `${move.what}: ${(atM * 100).toFixed(2)} cm, ${way} at ${frame}`);
      }
    });

    test("no elbow jumps: none goes much further in a frame than its hand or shoulder", () => {
      for (const move of moves) {
        const { overM, at } = elbowJump(move);
        assert.ok(overM < MOST_OVER_M, `${move.what}: ${(overM * 100).toFixed(1)} cm more in a frame, ${at}`);
      }
    });
  });
}
