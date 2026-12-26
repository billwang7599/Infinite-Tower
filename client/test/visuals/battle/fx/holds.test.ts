import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CONTACT_LOOKS, type ContactKind } from "../../../../src/visuals/battle/fx/recipes.js";
import { heldSwing, HIT_STOP_EASE_MS, hitStopDone, swingHeld, type HitStop } from "../../../../src/visuals/battle/impact.js";

describe("hit-stop by weight", () => {
  test("each step up the ladder holds at least as long, a heavy far longer than a light, a kill longest", () => {
    const ladder: ContactKind[] = ["stabHit", "hit", "heavyHit", "guardBreak", "kill"];
    for (let i = 1; i < ladder.length; i++) {
      assert.ok(CONTACT_LOOKS[ladder[i]!].holdMs >= CONTACT_LOOKS[ladder[i - 1]!].holdMs, String(ladder[i]));
    }
    assert.ok(CONTACT_LOOKS.heavyHit.holdMs >= 1.8 * CONTACT_LOOKS.hit.holdMs);
    assert.ok(CONTACT_LOOKS.parry.holdMs > CONTACT_LOOKS.block.holdMs);
  });

  test("the held swing catches up gently: no drawn frame steps more than two and a half times the live swing (100 ms ease: 2.8)", () => {
    const stop: HitStop = { ageMs: 0, stopMs: CONTACT_LOOKS.heavyHit.holdMs };
    const swing = {} as never, at = (ms: number) => 10 + ms / (1000 / 60);
    stop.held = { swing, step: 10 };
    let last = 10, most = 0;
    for (let ms = 0; ms <= CONTACT_LOOKS.heavyHit.holdMs + HIT_STOP_EASE_MS; ms += 1000 / 60) {
      stop.ageMs = ms;
      const drawn = heldSwing(stop, { swing, step: at(ms) }, null)!.step;
      most = Math.max(most, drawn - last);
      last = drawn;
    }
    assert.ok(most <= 2.5, `jumped ${most} steps in a frame`);
  });

  test("never long enough to hide the next wind-up: every hold and its ease within a third of a second", () => {
    for (const look of Object.values(CONTACT_LOOKS)) assert.ok(look.holdMs + HIT_STOP_EASE_MS <= 300);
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

  test("a swing struck late in its arc has caught up by its last step, so it never hands over from behind the fight", () => {
    const endAt = 46, stop: HitStop = { ageMs: 0 }, swing = { endAt } as never, at = (ms: number) => 40 + ms / (1000 / 60);
    heldSwing(stop, { swing, step: 40 }, null);
    while (at(stop.ageMs) < endAt - 2) stop.ageMs += 1000 / 240;
    stop.ageMs += 1000 / 240;
    assert.equal(heldSwing(stop, { swing, step: at(stop.ageMs) }, null)!.step, at(stop.ageMs));
    assert.ok(hitStopDone(stop));
  });
});
