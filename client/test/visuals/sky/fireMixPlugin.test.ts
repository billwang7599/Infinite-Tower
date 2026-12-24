import assert from "node:assert/strict";
import { test } from "node:test";
import { lightFragment } from "@babylonjs/core/Shaders/ShadersInclude/lightFragment.js";
import { defaultPixelShader } from "@babylonjs/core/Shaders/default.fragment.js";
import { NullEngine, Scene, StandardMaterial } from "@babylonjs/core";
import { FIRE_FRAGMENT, FIRE_HOOKS } from "../../../src/visuals/sky/fireMixPlugin.js";
import { ToonPlugin } from "../../../src/visuals/toon/plugin.js";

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

/** `code` with only its TOON tests worked out, TOON set. */
function withToon(code: string): string {
  const open: ("in" | "out" | "other")[] = [], out: string[] = [];
  for (const line of code.split("\n")) {
    const word = line.trim();
    if (word === "#ifdef TOON") open.push("in");
    else if (word === "#ifndef TOON") open.push("out");
    else if (word.startsWith("#if")) { open.push("other"); out.push(line); }
    else if (word === "#else" && open.at(-1) !== "other") open.push(open.pop() === "in" ? "out" : "in");
    else if (word === "#endif" && open.at(-1) !== "other") open.pop();
    else {
      if (word === "#endif") open.pop();
      if (!open.includes("out")) out.push(line);
    }
  }
  return out.join("\n");
}

// The fire's step once took its copy of the light before the toon step had redrawn it, so every fighter was drawn with
// no bands, no rim and the light's whole hue: a gold Kobold at noon, a blue wolf at night.
test("a toon material is drawn from the light its toon step made, not from a copy taken before it", () => {
  const scene = new Scene(new NullEngine()), toon = new ToonPlugin(new StandardMaterial("fur", scene));
  let code = defaultPixelShader.shader;
  // As Babylon puts plugins' code in: by priority, the fire's (120) before the toon's (200).
  for (const parts of [FIRE_FRAGMENT, toon.getCustomCode("fragment")!] as Record<string, string>[]) {
    for (const [at, put] of Object.entries(parts)) if (at.startsWith("!")) code = code.replace(new RegExp(at.slice(1), "g"), put);
  }
  const drawn = withToon(code), relit = [...drawn.matchAll(/diffuseBase \*= toonScale;/g)];
  assert.equal(relit.length, 3, "one for each way Babylon sums the light");
  for (const { index } of relit) {
    const after = drawn.slice(index, drawn.indexOf(";", drawn.indexOf("vec3 finalDiffuse=", index)));
    assert.match(after, /vec3 finalDiffuse=\s*clamp\([^;]*diffuseBase/);
  }
  assert.doesNotMatch(drawn, /fireSkyLight/, "nothing keeps the light from before the toon step");
  scene.dispose();
});
