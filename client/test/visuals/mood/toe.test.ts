import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { imageProcessingFunctions } from "@babylonjs/core/Shaders/ShadersInclude/imageProcessingFunctions.js";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import { KEPT_SHARE, neutralToe, oldNeutralToe } from "../../../src/visuals/mood/toe.js";

type RGB = [number, number, number];
const lum = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const scale = ([r, g, b]: RGB, k: number): RGB => [r * k, g * k, b * k];
/** The ruins floor in the midday sun as the tone mapper gets it (linear, exposed; measured from a frame drawn with
 * tone mapping held off). */
const FLOOR: RGB = [0.083, 0.048, 0.024];

describe("the tone mapper's toe", () => {
  test("Babylon's own toe turns a darkening warm floor yellow-brown: blue goes first (the rim round shadows)", () => {
    const ratios = [1, 0.8, 0.6, 0.4, 0.2].map((k) => { const [r, , b] = oldNeutralToe(scale(FLOOR, k)); return b / r; });
    for (let i = 1; i < ratios.length; i++) assert.ok(ratios[i]! < ratios[i - 1]!, `blue/red ${ratios.join(", ")}`);
    assert.ok(ratios[4]! < ratios[0]! * 0.5);
  });

  test("ours keeps the floor's hue as a shadow darkens it", () => {
    const lit = neutralToe(FLOOR), ratio = lit[2] / lit[0];
    for (const k of [0.8, 0.6, 0.4, 0.2]) {
      const [r, g, b] = neutralToe(scale(FLOOR, k));
      assert.ok(Math.abs(b / r - ratio) < 0.02 * ratio + 1e-9, `share ${1 - k}: ${b / r} vs ${ratio}`);
      assert.ok(Math.abs(g / r - lit[1] / lit[0]) < 0.02, `share ${1 - k}: green`);
    }
  });

  test("ours draws every colour exactly as bright as before, so the dark places stay as dark", () => {
    for (const c of [FLOOR, scale(FLOOR, 0.3), [0.01, 0.01, 0.01], [0.002, 0.03, 0.05], [0.2, 0.1, 0.05], [0.5, 0.5, 0.6]] as RGB[]) {
      assert.ok(Math.abs(lum(neutralToe(c)) - lum(oldNeutralToe(c))) < 1e-9, `${c}`);
    }
  });

  test("ours is Babylon's where the toe takes at most the kept share of the smallest channel", () => {
    for (const c of [FLOOR, [0.2, 0.1, 0.05], [0.07, 0.07, 0.07], [0.5, 0.4, 0.3]] as RGB[]) {
      const least = Math.min(...c);
      if (least - 6.25 * least * least > KEPT_SHARE * least && least < 0.08) continue;
      assert.deepEqual(neutralToe(c).map((v) => v.toFixed(9)), oldNeutralToe(c).map((v) => v.toFixed(9)));
    }
    assert.deepEqual(neutralToe([0.3, 0.3, 0.3]), oldNeutralToe([0.3, 0.3, 0.3]));
  });

  test("greys stay grey and black stays black", () => {
    const [r, g, b] = neutralToe([0.01, 0.01, 0.01]);
    assert.ok(Math.abs(r - g) < 1e-12 && Math.abs(g - b) < 1e-12);
    assert.deepEqual(neutralToe([0, 0, 0]), [0, 0, 0]);
  });

  test("is patched into Babylon's image processing shader", () => {
    const shader = ShaderStore.IncludesShadersStore[imageProcessingFunctions.name]!;
    assert.match(shader, /keptToe/);
    assert.ok(!shader.includes("0.04;color-=offset;"), "Babylon's toe left in");
  });
});
