import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MOOD_NAMES } from "../../../src/visuals/mood/moods.js";
import { CLOUD_LOOKS } from "../../../src/visuals/sky/cloudLook.js";
import { ARENA_SHADOW_MAX, cloudShadowStrength } from "../../../src/visuals/sky/shadowStrength.js";

describe("how dark a cloud's shadow is", () => {
  // The grade's contrast deepens a shade about 1.6× on screen (measured), so a tenth on screen is about 0.065 here.
  test("in an arena the darkest patch costs the floor no more than about a tenth of its light, in every mood", () => {
    for (const name of MOOD_NAMES) {
      const s = cloudShadowStrength({ shadow: CLOUD_LOOKS[name].shadow, sunStrength: 1, byDay: true, arena: true });
      assert.ok(s <= ARENA_SHADOW_MAX + 1e-9 && ARENA_SHADOW_MAX * 1.6 <= 0.12, `${name}: ${s}`);
      assert.ok(s > 0.04, `${name}'s shadows still show`);
    }
  });

  test("the overworld keeps its mood's full shadow", () => {
    assert.equal(cloudShadowStrength({ shadow: 0.4, sunStrength: 1, byDay: true, arena: false }), 0.4);
  });

  test("by night, shadows are fainter; with no sun, none", () => {
    const day = cloudShadowStrength({ shadow: 0.4, sunStrength: 1, byDay: true, arena: false });
    assert.ok(cloudShadowStrength({ shadow: 0.4, sunStrength: 1, byDay: false, arena: false }) < day / 2);
    assert.equal(cloudShadowStrength({ shadow: 0.4, sunStrength: 0, byDay: true, arena: true }), 0);
  });
});
