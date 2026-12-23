import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CONTACT_LOOKS, type ContactKind } from "../../../../src/visuals/battle/fx/recipes.js";
import { HIT_STOP_EASE_MS, hitStopDone, swingHeld, type HitStop } from "../../../../src/visuals/battle/impact.js";

describe("hit-stop by weight", () => {
  test("each step up the ladder holds at least as long, a heavy far longer than a light, a kill longest", () => {
    const ladder: ContactKind[] = ["stabHit", "hit", "heavyHit", "guardBreak", "kill"];
    for (let i = 1; i < ladder.length; i++) {
      assert.ok(CONTACT_LOOKS[ladder[i]!].holdMs >= CONTACT_LOOKS[ladder[i - 1]!].holdMs, String(ladder[i]));
    }
    assert.ok(CONTACT_LOOKS.heavyHit.holdMs >= 1.8 * CONTACT_LOOKS.hit.holdMs);
    assert.ok(CONTACT_LOOKS.parry.holdMs > CONTACT_LOOKS.block.holdMs);
  });

  test("never long enough to hide the next wind-up: every hold and its ease under a quarter second", () => {
    for (const look of Object.values(CONTACT_LOOKS)) assert.ok(look.holdMs + HIT_STOP_EASE_MS <= 250);
  });

  test("a stop holds for its own length", () => {
    const stop: HitStop = { ageMs: 0, held: null, stopMs: 90 };
    stop.held = { swing: {} as never, step: 3 };
    stop.ageMs = 89;
    assert.equal(swingHeld(stop), true);
    stop.ageMs = 91;
    assert.equal(swingHeld(stop), false);
    assert.equal(hitStopDone({ ageMs: 90 + HIT_STOP_EASE_MS - 1, stopMs: 90 }), false);
    assert.equal(hitStopDone({ ageMs: 90 + HIT_STOP_EASE_MS, stopMs: 90 }), true);
  });
});
