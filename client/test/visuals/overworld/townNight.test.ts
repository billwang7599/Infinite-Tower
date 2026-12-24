import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { DAY_LENGTH_MS } from "@infinite-tower/shared";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { townNightOf } from "../../../src/visuals/overworld/townNight.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";

const times = Array.from({ length: 2001 }, (_, i) => i / 2000);
const nightAt = (t: number, look = MOODS.hearth) => {
  const { body } = lightsAt(look, t);
  return townNightOf({ sun: body.sun, intensity: body.intensity });
};

describe("the town's paint by moonlight", () => {
  test("is left alone by day and muted at midnight", () => {
    assert.equal(nightAt(0.5), 0);
    assert.ok(nightAt(0) > 0.9, `midnight ${nightAt(0)}`);
  });

  test("never jumps: it eases in and out with the moon, by at most a twentieth a second, in every look", () => {
    const stepSeconds = DAY_LENGTH_MS / 1000 / (times.length - 1);
    for (const look of Object.values(MOODS)) {
      for (let i = 1; i < times.length; i++) {
        const perSecond = Math.abs(nightAt(times[i]!, look) - nightAt(times[i - 1]!, look)) / stepSeconds;
        assert.ok(perSecond < 0.05, `jumps ${perSecond.toFixed(3)}/s at ${times[i]}`);
      }
    }
  });
});
