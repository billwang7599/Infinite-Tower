import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, type DirectionalLight, type HemisphericLight } from "@babylonjs/core";
import { moonAt } from "@infinite-tower/shared";
import { setDayClock } from "../../../src/visuals/sky/daylight.js";
import { createSky, type SkyLook } from "../../../src/visuals/sky/sky.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { ARENA_LOOKS, arenaSky } from "../../../src/visuals/arenas/index.js";
import { REGION_LOOKS } from "../../../src/visuals/regions/index.js";

/** The share of the sun's or moon's light its shadow lets through (sky.ts' bodyShadows.darkness). */
const ARENA_SHADE = 0.1;
const lum = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * The light on the ground, shade and all: the sky everywhere (the scene's ambient lands only on a material with an
 * ambient colour of its own, and the ground's is black), the sun or moon and its fill by how high
 * each is; a light lower than the midnight moon counts less again, as its long shadows cover more of a wood.
 */
function groundLightAt(look: SkyLook, fraction: number, shadedBelow = 0): number {
  const scene = new Scene(new NullEngine());
  const sky = createSky(scene);
  sky.look(look, []);
  setDayClock({ fraction, speed: 0 });
  sky.frame(0, { x: 0, y: 5, z: -5 });
  const skyLight = scene.getLightByName("sky-light") as HemisphericLight;
  const [body, fill] = ["sky-body", "sky-fill"].map((n) => scene.getLightByName(n) as DirectionalLight);
  const down = (l: DirectionalLight) => Math.max(0, -l.direction.y / l.direction.length());
  // `shadedBelow`: a light under that share of the midnight moon's height lights the ground only as its shade does.
  const lit = (l: DirectionalLight) => down(l) < shadedBelow * moonAt(0).y ? down(l) * ARENA_SHADE
    : down(l) * Math.min(1, down(l) / moonAt(0).y);
  const light = skyLight.intensity * lum(skyLight.diffuse)
    + body!.intensity * lum(body!.diffuse) * lit(body!) + fill!.intensity * lum(fill!.diffuse) * down(fill!);
  setDayClock({ speed: 1 });
  scene.dispose();
  return light;
}

describe("twilight", () => {
  // The Mistwood at dusk went darker than at midnight (59–71% of the screen near-black, against 32–42%): the sun had
  // gone and the moon was still low. Night may be a mood's darkest time, but the evening never dips below it.
  test("no mood's evening or early morning is darker than its midnight", () => {
    for (const name of MOOD_NAMES) {
      const midnight = groundLightAt(MOODS[name], 0);
      for (let i = 1; i < 200; i++) {
        const f = i / 200, light = groundLightAt(MOODS[name], f);
        assert.ok(light >= midnight - 1e-6, `${name} at ${f}: ${light.toFixed(3)} under midnight's ${midnight.toFixed(3)}`);
      }
    }
  });

  // An arena's floor at dusk and dawn was still darker than at midnight (the mire's ground 20.8 against 24.1, 72–75%
  // near-black against 49%): the lift was worked out with the ambient counted as landing, and the floor takes none.
  // And once the moon is low (late evening, 0.85), the arena's ring of stumps and trees shades the whole floor from it.
  test("no arena's evening or early morning is darker than its midnight, under any region's moon", () => {
    for (const look of Object.keys(ARENA_LOOKS) as (keyof typeof ARENA_LOOKS)[]) {
      for (const theme of Object.keys(REGION_LOOKS) as (keyof typeof REGION_LOOKS)[]) {
        const sky = arenaSky(look, theme), midnight = groundLightAt(sky, 0);
        for (let i = 1; i < 200; i++) {
          const f = i / 200, light = groundLightAt(sky, f, 0.5);
          assert.ok(light >= midnight - 1e-6,
            `${look} (${theme}) at ${f}: ${light.toFixed(3)} under midnight's ${midnight.toFixed(3)}`);
        }
      }
    }
  });

  test("a mood's night stays its own: the lift only brings the evening up to midnight, never past it", () => {
    const night = groundLightAt(MOODS.gloam, 0), dusk = groundLightAt(MOODS.gloam, 0.85);
    assert.ok(dusk <= groundLightAt(MOODS.gloam, 0.5), "the dusk under the day");
    assert.ok(dusk < night * 1.15, `dusk ${dusk.toFixed(3)} near midnight's ${night.toFixed(3)}`);
  });
});
