import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { finishOf, srgbFromLinear } from "../../../src/visuals/models/finish.js";

const near = (a: number, b: number, eps = 2e-3) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

describe("a loaded model's finishes", () => {
  test("glTF's linear colours come back as the sRGB hex the Blender script wrote", () => {
    // #4f7934 in linear, as Blender writes it.
    const lin = (c: number) => ((c / 255 + 0.055) / 1.055) ** 2.4;
    const back = srgbFromLinear({ r: lin(0x4f), g: lin(0x79), b: lin(0x34) });
    near(back.r, 0x4f / 255);
    near(back.g, 0x79 / 255);
    near(back.b, 0x34 / 255);
    near(srgbFromLinear({ r: 0, g: 0.002, b: 1 }).r, 0);
    near(srgbFromLinear({ r: 0, g: 0.002, b: 1 }).b, 1);
  });

  test("a part is lit by its base colour; a -glow part shines its own colour, unlit", () => {
    const bark = finishOf("oak-bark", { r: 0.1, g: 0.05, b: 0.02 }, { r: 0, g: 0, b: 0 });
    assert.equal(bark.glow, false);
    assert.ok(bark.diffuse.r > 0.1 && bark.emissive.r === 0);
    const ember = finishOf("forge-glow", { r: 1, g: 0.27, b: 0.05 }, { r: 1, g: 0.27, b: 0.05 });
    assert.equal(ember.glow, true);
    assert.deepEqual(ember.diffuse, { r: 0, g: 0, b: 0 });
    near(ember.emissive.r, 1);
    assert.ok(ember.emissive.g > 0.27, "the glow is sRGB, as it's drawn unlit");
  });
});
