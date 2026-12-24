import assert from "node:assert/strict";
import { test } from "node:test";
import { lightFragment } from "@babylonjs/core/Shaders/ShadersInclude/lightFragment.js";
import { defaultPixelShader } from "@babylonjs/core/Shaders/default.fragment.js";
import { FIRE_FRAGMENT, FIRE_HOOKS } from "../../../src/visuals/sky/fireMixPlugin.js";

const count = (code: string, rx: string) => [...code.matchAll(new RegExp(rx, "g"))].length;

test("the hooks are in Babylon's shaders: each light's colour and its sums, with or without uniform buffers", () => {
  const light = lightFragment.shader.replaceAll("{X}", "3");
  const plain = lightFragment.shader.replace(/light\{X\}\.(\w*)/g, "$1{X}").replaceAll("{X}", "3");
  for (const code of [light, plain]) {
    assert.equal(count(code, FIRE_HOOKS.light), 1);
    assert.equal(count(code, FIRE_HOOKS.add), 1);
    assert.equal(count(code, FIRE_HOOKS.addCustom), 1);
  }
  assert.equal(count(defaultPixelShader.shader, FIRE_HOOKS.drawn), 3);
});

test("a point light's index goes into its own test", () => {
  const code = lightFragment.shader.replaceAll("{X}", "5");
  const rx = new RegExp(FIRE_HOOKS.light), m = rx.exec(code)!;
  const out = FIRE_FRAGMENT[`!${FIRE_HOOKS.light}`]!.replace(/\$(\d+)/g, (_, i: string) => m[Number(i)]!);
  assert.match(out, /^vec4 diffuse5=light5\.vLightDiffuse;\n#if defined\(POINTLIGHT5\) && !defined\(TOON\)\n/);
});
