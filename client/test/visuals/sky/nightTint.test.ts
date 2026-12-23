import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core";
import { copyLook } from "../../../src/visuals/mood/look.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";

// What lands on flat ground facing up: the sky light in full, and the moon by how high it stands.
const onFloor = (l: ReturnType<typeof lightsAt>) => {
  const h = Math.max(0, l.body.toLight.y);
  return l.skyLight.diffuse.scale(l.skyLight.intensity).add(l.body.diffuse.scale(l.body.intensity * h));
};

describe("a place's night sky light", () => {
  test("Highmere's pale stone is lit a slightly cool grey at midnight, not saturated blue (it read as royal blue)", () => {
    const light = onFloor(lightsAt(MOODS.hearth, 0));
    assert.ok(light.b > light.r, `still cool: ${light}`);
    assert.ok(light.b / light.r < 1.5, `blue over red ${(light.b / light.r).toFixed(2)}`);
  });

  test("the arenas' stone is lit a cool grey at midnight, not saturated blue (it read as royal blue)", () => {
    const light = onFloor(lightsAt(MOODS.dust, 0));
    assert.ok(light.b > light.r, `still cool: ${light}`);
    assert.ok(light.b / light.r < 1.6, `blue over red ${(light.b / light.r).toFixed(2)}`);
  });

  test("by day the night tint changes nothing", () => {
    for (const name of MOOD_NAMES) {
      const plain = copyLook(MOODS[name]);
      plain.moon.skyTint = new Color3(1, 1, 1);
      for (const f of [0.3, 0.5, 0.65]) {
        const [a, b] = [lightsAt(MOODS[name], f), lightsAt(plain, f)];
        assert.ok(a.skyLight.diffuse.equalsWithEpsilon(b.skyLight.diffuse, 1e-9), `${name} at ${f}`);
      }
    }
  });

  test("only the city and the arenas' pale stone have a tint of their own: the wilds keep the world's moonlit blue", () => {
    for (const name of MOOD_NAMES.filter((n) => n !== "hearth" && n !== "dust")) {
      assert.ok(MOODS[name].moon.skyTint.equals(new Color3(1, 1, 1)), name);
    }
  });
});
