import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, test } from "node:test";
import { handsAt, type HandsAt } from "../../../fixtures/bladePath.js";

const SAVED = new URL("../../../fixtures/blade-path.json", import.meta.url);
/** Metres for a place, and about 0.6° for a way. */
const CLOSE = 0.01;

describe("the 3D player's body never moves what the fight reads", () => {
  test("every hand, blade and shield is where it was, the way it was, in every guard, block, swing and move", () => {
    const now = handsAt();
    if (process.env.SAVE_BLADE_PATH) writeFileSync(SAVED, JSON.stringify(now));
    const was = JSON.parse(readFileSync(SAVED, "utf8")) as HandsAt[];
    assert.deepEqual(now.map((h) => h.what), was.map((h) => h.what));
    let worst = 0, worstAt = "";
    now.forEach((h, i) => h.at.forEach((v, k) => {
      const off = Math.abs(v - was[i]!.at[k]!);
      if (off > worst) [worst, worstAt] = [off, `${h.what} [${k}]`];
    }));
    assert.ok(worst <= CLOSE, `${worstAt} is ${worst.toFixed(3)} off`);
  });
});
