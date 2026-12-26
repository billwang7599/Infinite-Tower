import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ImageProcessingConfiguration, NullEngine, Scene } from "@babylonjs/core";
import { ARENA_LOOKS } from "../../../src/visuals/arenas/index.js";
import { applyGrade, blendGrade, copyGrade, TONE_MAPPING } from "../../../src/visuals/mood/grade.js";
import { ARENA_MOODS } from "../../../src/visuals/mood/arenaMoods.js";
import { blendLook, copyLook } from "../../../src/visuals/mood/look.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { setDayClock } from "../../../src/visuals/sky/daylight.js";
import { createSky } from "../../../src/visuals/sky/sky.js";
import { REGION_LOOKS } from "../../../src/visuals/regions/index.js";

const brightness = (name: keyof typeof MOODS) => {
  const { sun, skyLight } = MOODS[name];
  return sun.intensity * (sun.color.r + sun.color.g + sun.color.b) + skyLight.intensity;
};

describe("the moods", () => {
  test("the world is never one tone: there are bright moods and dark ones", () => {
    const bright = MOOD_NAMES.filter((n) => MOODS[n].grade.global.saturation > -15 && MOODS[n].fogDensity < 0.015);
    const dark = MOOD_NAMES.filter((n) => MOODS[n].grade.global.saturation <= -15 && MOODS[n].fogDensity > 0.03);
    assert.ok(bright.length >= 1 && dark.length >= 1, `bright ${bright}, dark ${dark}`);
    for (const b of bright) for (const d of dark) assert.ok(brightness(b) > brightness(d), `${b} over ${d}`);
  });

  test("a dark mood stays readable: its fill keeps up with a bright one's by day and at night, its edges unsmothered", () => {
    // The fill (ambient plus sky light) lights the side away from the sun, and everything at night: too little and
    // sprites, paths and foes sink into the ground (Mistwood at night did). Its nights stay darker than an open
    // region's (sky.test.ts), so the night floor sits lower than the day's.
    const sum = (c: { r: number; g: number; b: number }) => c.r + c.g + c.b;
    const fill = (name: keyof typeof MOODS, night: boolean) => {
      const { ambient, skyLight, moon } = MOODS[name];
      return (sum(ambient) + skyLight.intensity * sum(skyLight.color)) * (night ? moon.nightFill : 1);
    };
    const dark = MOOD_NAMES.filter((n) => MOODS[n].grade.global.saturation <= -15 && MOODS[n].fogDensity > 0.03);
    for (const d of dark) {
      assert.ok(fill(d, false) >= 0.65 * fill("meadow", false), `${d} by day`);
      assert.ok(fill(d, true) >= 0.4 * fill("meadow", true), `${d} at night`);
      assert.ok(MOODS[d].grade.vignette <= 2 && MOODS[d].grade.shadows.density <= 32, `${d}'s grade`);
    }
  });

  test("every mood lights warm over cool: the sun redder than blue, the sky's fill bluer than red", () => {
    for (const name of MOOD_NAMES) {
      const { sun, skyLight } = MOODS[name];
      assert.ok(sun.color.r > sun.color.b, name);
      assert.ok(skyLight.color.b > skyLight.color.r, name);
    }
  });

  test("every region uses a mood, and every arena one of its own, so tuning a fight's light never changes the overworld", () => {
    const moods = new Set(Object.values(MOODS));
    for (const look of Object.values(REGION_LOOKS)) assert.ok(moods.has(look.env));
    const arenas = new Set<unknown>(Object.values(ARENA_MOODS));
    for (const look of Object.values(ARENA_LOOKS)) assert.ok(arenas.has(look.env) && !moods.has(look.env));
  });
});

describe("an arena's night grade", () => {
  test("drains some colour, never lifts or dims the exposure (the evening's light is worked out from the day's)", () => {
    for (const [name, { grade, nightGrade }] of Object.entries(ARENA_MOODS)) {
      assert.equal(nightGrade.exposure, grade.exposure, name);
      assert.ok(nightGrade.global.saturation <= grade.global.saturation, name);
    }
  });

  test("is drawn at midnight, the day's at noon, and the overworld's looks have none", () => {
    const scene = new Scene(new NullEngine()), sky = createSky(scene), config = scene.imageProcessingConfiguration;
    const { ruins } = ARENA_MOODS, at = (fraction: number) => {
      setDayClock({ fraction, speed: 0 });
      sky.frame(0, { x: 0, y: 5, z: -5 });
      return config.colorCurves!.globalSaturation;
    };
    sky.look(ruins, []);
    assert.equal(at(0), ruins.nightGrade.global.saturation);
    assert.equal(at(0.5), ruins.grade.global.saturation);
    for (const name of MOOD_NAMES) assert.equal(MOODS[name].nightGrade, undefined, name);
    setDayClock({ speed: 1 });
    scene.dispose();
  });
});

describe("a mood's grade", () => {
  test("goes on the scene's image processing, with the one tone mapper", () => {
    const scene = new Scene(new NullEngine());
    const config = scene.imageProcessingConfiguration;
    applyGrade(config, MOODS.gloam.grade);
    assert.equal(config.toneMappingEnabled, true);
    assert.equal(config.toneMappingType, TONE_MAPPING);
    assert.equal(TONE_MAPPING, ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL);
    assert.equal(config.exposure, MOODS.gloam.grade.exposure);
    assert.equal(config.contrast, MOODS.gloam.grade.contrast);
    assert.equal(config.colorCurvesEnabled, true);
    assert.equal(config.colorCurves!.globalSaturation, MOODS.gloam.grade.global.saturation);
    assert.equal(config.colorCurves!.shadowsHue, MOODS.gloam.grade.shadows.hue);
    assert.equal(config.vignetteWeight, MOODS.gloam.grade.vignette);
    scene.dispose();
  });

  test("drifting a little (as walking between moods blends it) doesn't make every material check itself again", () => {
    const scene = new Scene(new NullEngine());
    const config = scene.imageProcessingConfiguration;
    applyGrade(config, MOODS.gloam.grade);
    let notified = 0;
    config.onUpdateParameters.add(() => notified++);
    const g = copyGrade(MOODS.gloam.grade);
    for (let i = 0; i < 30; i++) {
      blendGrade(g, MOODS.meadow.grade, 0.05);
      applyGrade(config, g);
    }
    assert.equal(notified, 0);
    // The post process reads them every frame, so the new numbers are what's drawn.
    assert.equal(config.exposure, g.exposure);
    assert.equal(config.contrast, g.contrast);
    scene.dispose();
  });

  test("an exposure or contrast landing on exactly 1 (or leaving it) still tells the shaders, which switch on it", () => {
    const scene = new Scene(new NullEngine());
    const config = scene.imageProcessingConfiguration;
    applyGrade(config, { ...copyGrade(MOODS.gloam.grade), exposure: 1.2, contrast: 1.1 });
    let notified = 0;
    config.onUpdateParameters.add(() => notified++);
    applyGrade(config, { ...copyGrade(MOODS.gloam.grade), exposure: 1, contrast: 1.1 });
    assert.equal(notified, 1);
    applyGrade(config, { ...copyGrade(MOODS.gloam.grade), exposure: 1, contrast: 1 });
    assert.equal(notified, 2);
    applyGrade(config, { ...copyGrade(MOODS.gloam.grade), exposure: 0.9, contrast: 1 });
    assert.equal(notified, 3);
    assert.equal(config.exposure, 0.9);
    assert.equal(config.contrast, 1);
    scene.dispose();
  });

  test("blends toward another, hue the short way round, and arrives", () => {
    const a = copyGrade(MOODS.meadow.grade), b = copyGrade(MOODS.meadow.grade);
    a.shadows.hue = 350;
    b.shadows.hue = 10;
    blendGrade(a, b, 0.5);
    assert.ok(Math.abs(a.shadows.hue) < 1e-9 || Math.abs(a.shadows.hue - 360) < 1e-9, String(a.shadows.hue));
    const g = copyGrade(MOODS.meadow.grade);
    blendGrade(g, MOODS.gloam.grade, 1);
    assert.deepEqual(g, MOODS.gloam.grade);
  });

  test("copying a look copies its grade, so blending never edits the mood itself", () => {
    const before = copyGrade(MOODS.meadow.grade), look = copyLook(MOODS.meadow);
    blendLook(look, MOODS.gloam, 1);
    assert.deepEqual(look.grade, MOODS.gloam.grade);
    assert.deepEqual(MOODS.meadow.grade, before);
  });
});
