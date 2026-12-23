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

  test("a perfect block and a parry stand out without framing the foe; a plain block has no flash", () => {
    const reach = (k: ContactKind) => Math.max(...CONTACT_LOOKS[k].cards.filter((c) => !c.matte).map((c) => c.toM), 0);
    // A ring is drawn at 0.8 of its card's half-width: across, it ends within a chest's width (about 0.7 m).
    for (const k of ["perfect", "parry"] as const) {
      for (const ring of CONTACT_LOOKS[k].cards.filter((c) => c.shape === "ring")) {
        assert.ok(ring.toM * 0.8 * 2 <= 0.7, `${k} ring ${ring.toM}`);
        assert.ok(ring.lifeS <= 0.2, `${k} ring fades soon`);
      }
      assert.ok(CONTACT_LOOKS[k].cards.some((c) => c.shape === "ring"), `${k} keeps its ring`);
      assert.ok(CONTACT_LOOKS[k].sparks!.count > CONTACT_LOOKS.hit.sparks!.count);
    }
    assert.equal(CONTACT_LOOKS.parry.cards.filter((c) => c.shape === "ring").length, 2, "the parry's double ring");
    assert.equal(reach("block"), 0, "no flash on a plain block: it's a thud");
  });

  test("a hit on you is a small, short cut: smaller and briefer than any hit you land", () => {
    const hurt = CONTACT_LOOKS.hurt;
    const size = (l: ContactLook) => Math.max(...l.cards.map((c) => Math.max(c.fromM, c.toM)));
    for (const k of ["hit", "stabHit", "heavyHit"] as const) {
      assert.ok(size(hurt) < size(CONTACT_LOOKS[k]) / 2, k);
      assert.ok(lookLifeS(hurt) <= lookLifeS(CONTACT_LOOKS[k]), k);
    }
    assert.ok(hurt.cards.every((c) => !c.flat), "never on the floor");
  });

  test("a mashed cut beaten aside is a small grey deflect: weaker than, and unlike, a meet, a block's gold, a parry's ice or a clash", () => {
    const deflect = CONTACT_LOOKS.deflect;
    const glow = (look: ContactLook) => [...look.cards.filter((c) => !c.matte).map((c) => Math.max(...c.colour)), look.sparks ? Math.max(...look.sparks.colour) : 0];
    assert.ok(Math.max(...glow(deflect)) <= 1, "nothing in it blooms");
    for (const k of ["meet", "perfect", "parry", "clash"] as const) {
      const other = CONTACT_LOOKS[k];
      assert.ok(deflect.punchRad < other.punchRad && deflect.holdMs < other.holdMs, `less weight than ${k}`);
      assert.ok((deflect.sparks?.count ?? 0) < Math.max(other.sparks?.count ?? 0, 7), `fewer sparks than ${k}`);
      assert.ok(shapes(deflect) !== shapes(other) || far(lead(deflect).colour, lead(other).colour) > 0.3, `told from ${k}`);
    }
    assert.ok(lookLifeS(deflect) <= 0.3, "short");
  });

  test("a cut beaten aside still shows past the beast's hit landing at the same moment: a grey glance, not only specks", () => {
    const deflect = CONTACT_LOOKS.deflect;
    assert.ok(lead(deflect).fromM >= 0.25, "a glance big enough to see");
    assert.ok(Math.max(...lead(deflect).colour) <= 1, "and still dull");
    assert.ok(deflect.cards.reduce((n, c) => n + c.count, 0) >= 5, "more than a couple of specks");
  });

  test("dust is lumpy puffs, never a flat disc", () => {
    assert.ok(CONTACT_LOOKS.block.cards.every((c) => c.shape === "puff"));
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
