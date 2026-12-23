import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  CONTACT_LOOKS, hitKind, lookLifeS, punchOf, type ContactKind, type ContactLook, type Rgb,
} from "../../../../src/visuals/battle/fx/recipes.js";

const hue = (c: Rgb) => {
  const m = Math.max(...c);
  return c.map((v) => v / m);
};
const lead = (look: ContactLook) => look.cards[0]!;
const far = (a: Rgb, b: Rgb) => Math.hypot(...hue(a).map((v, i) => v - hue(b)[i]!));
const shapes = (look: ContactLook) => look.cards.map((c) => c.shape).sort().join(",");

describe("contact looks", () => {
  test("the good outcomes, the bad ones and the plain ones are each told apart by shape or colour", () => {
    const told: ContactKind[] = ["hit", "block", "perfect", "parry", "clash", "guardBreak", "poiseBreak", "kill"];
    for (const a of told) {
      for (const b of told) {
        if (a >= b) continue;
        const [la, lb] = [CONTACT_LOOKS[a], CONTACT_LOOKS[b]];
        assert.ok(shapes(la) !== shapes(lb) || far(lead(la).colour, lead(lb).colour) > 0.3, `${a} vs ${b}`);
      }
    }
    assert.ok(far(lead(CONTACT_LOOKS.perfect).colour, lead(CONTACT_LOOKS.parry).colour) > 0.5, "gold vs ice");
  });

  test("a perfect block and a parry are the biggest, a plain block the least", () => {
    const reach = (k: ContactKind) => Math.max(...CONTACT_LOOKS[k].cards.filter((c) => !c.matte).map((c) => c.toM), 0);
    assert.ok(reach("perfect") > reach("heavyHit") && reach("parry") > reach("heavyHit"));
    assert.equal(reach("block"), 0, "no flash on a plain block: it's a thud");
    assert.ok(CONTACT_LOOKS.perfect.sparks!.count > CONTACT_LOOKS.hit.sparks!.count);
  });

  test("nothing outlasts half a second, so none sits over the next wind-up", () => {
    for (const look of Object.values(CONTACT_LOOKS)) assert.ok(lookLifeS(look) <= 0.5);
  });

  test("the camera punches by weight, and calm cuts it", () => {
    assert.ok(punchOf("block", 1) < punchOf("hit", 1));
    assert.ok(punchOf("hit", 1) < punchOf("heavyHit", 1));
    assert.ok(punchOf("heavyHit", 1) < punchOf("kill", 1));
    assert.equal(punchOf("kill", 0.25), CONTACT_LOOKS.kill.punchRad * 0.25);
  });

  test("a swing's hit by how it's swung", () => {
    assert.equal(hitKind("light", "lr"), "hit");
    assert.equal(hitKind("heavy", "tb"), "heavyHit");
    assert.equal(hitKind("heavy", "stab"), "stabHit");
    assert.equal(hitKind(null, null), "hit");
  });
});
