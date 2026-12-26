import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { Color3, NullEngine, Scene, type DirectionalLight, type HemisphericLight } from "@babylonjs/core";
import { moonLightAt as moonAt } from "../../../src/visuals/sky/bodies.js";
import { directLightAt, setDayClock } from "../../../src/visuals/sky/daylight.js";
import { createSky, type SkyLook } from "../../../src/visuals/sky/sky.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { ARENA_LOOKS, arenaSky } from "../../../src/visuals/arenas/index.js";
import { REGION_LOOKS } from "../../../src/visuals/regions/index.js";

/** The share of the sun's or moon's light its shadow lets through (sky.ts' bodyShadows.darkness). */
const ARENA_SHADE = 0.1;
interface Rgb { r: number; g: number; b: number }
const lum = (c: Rgb) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * The light on the ground, shade and all: the sky everywhere (the scene's ambient lands only on a material with an
 * ambient colour of its own, and the ground's is black), the sun or moon and its fill by how high
 * each is; a light lower than the midnight moon counts less again, as its long shadows cover more of a wood.
 */
function groundRgbAt(look: SkyLook, fraction: number, shadedBelow = 0): Rgb {
  const { scene, sky } = shared ??= sharedSky();
  sky.look(look, []);
  setDayClock({ fraction, speed: 0 });
  sky.frame(0, { x: 0, y: 5, z: -5 });
  const skyLight = scene.getLightByName("sky-light") as HemisphericLight;
  const [body, fill] = ["sky-body", "sky-fill"].map((n) => scene.getLightByName(n) as DirectionalLight);
  const down = (l: DirectionalLight) => Math.max(0, -l.direction.y / l.direction.length());
  // `shadedBelow`: a moon under that share of the midnight moon's height lights the ground only as its shade does. A
  // low sun is still counted by its height: its long shadows are drawn, and on screen the floor at dusk and dawn, lit
  // and shaded together, stays brighter than midnight (look-shots/n2-dusk).
  const moonLit = directLightAt(fraction).body === "moon";
  const lit = (l: DirectionalLight) => moonLit && down(l) < shadedBelow * moonAt(0).y ? down(l) * ARENA_SHADE
    : down(l) * Math.min(1, down(l) / moonAt(0).y);
  const channel = (c: "r" | "g" | "b") => skyLight.intensity * skyLight.diffuse[c]
    + body!.intensity * body!.diffuse[c] * lit(body!) + fill!.intensity * fill!.diffuse[c] * down(fill!);
  const light = { r: channel("r"), g: channel("g"), b: channel("b") };
  setDayClock({ speed: 1 });
  return light;
}

/**
 * One sky for every case (building one per reading made this file the suite's slowest). Each reading sets the look and
 * the clock, and every light read here is set afresh from those by `frame`, so no case depends on another's.
 */
let shared: { scene: Scene; sky: ReturnType<typeof createSky> } | null = null;
function sharedSky() {
  const scene = new Scene(new NullEngine());
  return { scene, sky: createSky(scene) };
}
after(() => shared?.scene.dispose());

const groundLightAt = (look: SkyLook, fraction: number) => lum(groundRgbAt(look, fraction));

/**
 * How bright a floor of colour `floor` under `light` is drawn: lit as Babylon's StandardMaterial lights a texture (in
 * gamma space), turned linear, exposed, then through the toe of Khronos PBR Neutral (grade.ts' tone mapper), which
 * takes from every channel an offset set by the smallest. In the dark that toe takes nearly all of a grey light's
 * colour, but less of the moon's saturated blue, so the same light reads darker at dusk than at midnight.
 */
function seenOn(floor: Rgb, light: Rgb, exposure: number): number {
  const linear = (c: "r" | "g" | "b") => (floor[c] * light[c]) ** 2.2 * exposure;
  const c = { r: linear("r"), g: linear("g"), b: linear("b") };
  const least = Math.min(c.r, c.g, c.b), offset = least < 0.08 ? least - 6.25 * least * least : 0.04;
  return lum({ r: Math.max(0, c.r - offset), g: Math.max(0, c.g - offset), b: Math.max(0, c.b - offset) });
}

// Where lifting the sky light up to midnight's would draw the shade too near the lit floor under the material's clamp,
// so no shadow showed (the ruins and the quarry at 0.1 and 0.85), the shadows win: the lift stops at that cap.
const SHADE_SHOWS = 0.78;
const clampedLum = (c: Color3) => lum(c.clampToRef(0, 1, new Color3()));
function atShadowCap(look: SkyLook, fraction: number): boolean {
  const l = lightsAt(look, fraction), up = (v: { y: number }, sign: number) => Math.max(0, sign * v.y);
  const shade = l.skyLight.diffuse.scale(l.skyLight.intensity + l.fill.intensity * up(l.fill.direction, -1));
  const lit = shade.add(l.body.diffuse.scale(l.body.intensity * up(l.body.toLight, 1)));
  return clampedLum(shade) >= (SHADE_SHOWS - 0.005) * clampedLum(lit);
}

describe("twilight", () => {
  // The Mistwood at dusk went darker than at midnight (59–71% of the screen near-black, against 32–42%): the sun had
  // gone and the moon was still low. Night may be a mood's darkest time, but the evening never dips below it.
  test("no mood's evening or early morning is darker than its midnight", () => {
    for (const name of MOOD_NAMES) {
      const midnight = groundLightAt(MOODS[name], 0);
      for (let i = 1; i < 200; i++) {
        const f = i / 200, light = groundLightAt(MOODS[name], f);
        assert.ok(light >= midnight - 1e-6 || atShadowCap(MOODS[name], f), `${name} at ${f}: ${light.toFixed(3)} under midnight's ${midnight.toFixed(3)}`);
      }
    }
  });

  // An arena's floor at dusk and dawn was still darker than at midnight (the mire's ground 20.8 against 24.1, 72–75%
  // near-black against 49%): the lift was worked out with the ambient counted as landing, and the floor takes none.
  // Once the moon is low (late evening, 0.85), the arena's ring shades the whole floor from it; a low sun's shadows
  // are drawn, so it counts by its height. And the stone ruins'
  // flagstones stayed darker even with the light made up (21.4 against 24.2): the tone mapper's toe eats the dusk's
  // grey light more than the moon's blue, so the floor is weighed as it's drawn.
  test("no arena's floor is drawn darker in the evening or early morning than at midnight, under any region's moon", () => {
    for (const look of Object.keys(ARENA_LOOKS) as (keyof typeof ARENA_LOOKS)[]) {
      const floor = ARENA_LOOKS[look].floor;
      for (const theme of Object.keys(REGION_LOOKS) as (keyof typeof REGION_LOOKS)[]) {
        // A frame's corners (the vignette) and the floor's darker patches sit deeper in the toe: half the light.
        for (const share of [1, 0.5]) {
          const sky = arenaSky(look, theme), exposure = sky.grade.exposure * share;
          const midnight = seenOn(floor, groundRgbAt(sky, 0), exposure);
          for (let i = 1; i < 200; i++) {
            const f = i / 200, seen = seenOn(floor, groundRgbAt(sky, f, 0.5), exposure);
            assert.ok(seen >= midnight * (1 - 1e-6) || atShadowCap(sky, f), `${look} (${theme}) at ${f}, ${share} of the light: `
              + `${seen.toExponential(3)} under midnight's ${midnight.toExponential(3)}`);
          }
        }
      }
    }
  });

  test("an arena's floor leaves its midnight and its noon as they were", () => {
    for (const look of Object.keys(ARENA_LOOKS) as (keyof typeof ARENA_LOOKS)[]) {
      const sky = arenaSky(look, "mistwood"), plain = { ...sky, floor: undefined };
      for (const f of [0, 0.5]) {
        const [a, b] = [lightsAt(sky, f), lightsAt(plain, f)];
        assert.equal(a.skyLight.intensity, b.skyLight.intensity, `${look} at ${f}`);
        assert.ok(a.ambient.equals(b.ambient), `${look} at ${f}`);
      }
    }
  });

  // Near sunset the low sun was counted as if lost in shade like a low moon, so Grass Field's bright moon lifted the
  // sky light (which casts no shadow) to 1.43× and washed the sun's shadows out to a faint olive.
  test("Grass Field's forest clearing keeps its sun's shadows near sunset: the sky light isn't lifted", () => {
    const sky = arenaSky("forest-clearing", "grass-field"), plain = arenaSky("forest-clearing", "mistwood");
    const lifted = lightsAt(sky, 0.735).skyLight.intensity, unlifted = lightsAt(plain, 0.735).skyLight.intensity;
    assert.ok(lifted <= unlifted * 1.01, `${lifted.toFixed(3)} against ${unlifted.toFixed(3)} unlifted`);
  });

  test("a mood's night stays its own: the lift only brings the evening up to midnight, never past it", () => {
    const night = groundLightAt(MOODS.gloam, 0), dusk = groundLightAt(MOODS.gloam, 0.85);
    assert.ok(dusk <= groundLightAt(MOODS.gloam, 0.5), "the dusk under the day");
    assert.ok(dusk < night * 1.15, `dusk ${dusk.toFixed(3)} near midnight's ${night.toFixed(3)}`);
  });
});
