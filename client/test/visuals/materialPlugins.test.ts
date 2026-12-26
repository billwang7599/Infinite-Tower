import assert from "node:assert/strict";
import { test } from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import type { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { Scene } from "@babylonjs/core/scene.js";
import "../../src/visuals/post/airFog.js";
import { bladeMaterial } from "../../src/visuals/overworld/bladeMaterial.js";
import { plantMaterial } from "../../src/visuals/overworld/plants/plantMaterial.js";
import { crownInPaint } from "../../src/visuals/overworld/crowns.js";
import { holeIn } from "../../src/visuals/overworld/holePlugin.js";
import { GROUND_LOOKS, groundIn } from "../../src/visuals/overworld/groundMaterial.js";
import { pixelSkinIn } from "../../src/visuals/overworld/pixelSkin.js";
import { swayIn } from "../../src/visuals/overworld/sway.js";
import { GRASS_FIELD_TILES } from "../../src/visuals/regions/grass-field/tiles.js";
import { REGION_LOOKS } from "../../src/visuals/regions/index.js";
import { cloudShadowState, shadeWithClouds } from "../../src/visuals/sky/cloudShadow.js";
import { ditherPlain } from "../../src/visuals/toon/ditherPass.js";
import { OutlinePlugin, ToonPlugin } from "../../src/visuals/toon/plugin.js";
import { EVERYWHERE } from "../../src/visuals/trees/detail.js";
import { treeMaterial } from "../../src/visuals/trees/treeMaterials.js";
import { treeIn } from "../../src/visuals/trees/treePlugin.js";
import { waterMaterial } from "../../src/visuals/water/water.js";

// Babylon puts a plugin's `vertex`/`fragment` declarations into the shader only when uniform buffers are off, which
// it does for Chrome on macOS alone. Everywhere else (Firefox, Safari, Chrome on Windows) they're dropped and only the
// `ubo` list is declared, so a uniform missing from it, or a sampler declared there, fails to compile the material.

function everyPlugin(): MaterialPluginBase[] {
  const scene = new Scene(new NullEngine());
  const lit = (name: string) => new StandardMaterial(name, scene);
  const materials = [lit("plain"), bladeMaterial(scene, GRASS_FIELD_TILES.grass.blades!), plantMaterial(scene),
    waterMaterial(scene, "water", REGION_LOOKS["grass-field"].water)];
  const skinned = lit("oak-leaves");
  pixelSkinIn(skinned);
  crownInPaint(skinned);
  const swaying = lit("tuft");
  swayIn(swaying, "tuft", 1);
  const ground = lit("ground");
  groundIn(ground, GROUND_LOOKS["grass-field"], 1 / 64);
  const toon = lit("toon");
  new ToonPlugin(toon);
  new OutlinePlugin(toon, () => ({ widthPx: 1, leastPx: 1 }));
  ditherPlain(toon);
  const built = lit("house");
  holeIn(built);
  for (const part of ["bark", "leaves", "far"] as const) {
    for (const use of ["land", "depth", "arena"] as const) materials.push(treeMaterial(scene, part, "test", () => EVERYWHERE, use));
  }
  materials.push(skinned, swaying, ground, toon, built);
  const state = cloudShadowState({ isReady: () => true } as unknown as Texture);
  for (const m of materials) shadeWithClouds(m, state);
  // Babylon's own (a "...Configuration") declare theirs in its shader files.
  return materials.flatMap((m) => (m.pluginManager as unknown as { _plugins: MaterialPluginBase[] })._plugins)
    .filter((p) => !p.getClassName().endsWith("Configuration"));
}

const declared = (code: string) => [...code.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n")
  .matchAll(/uniform\s+(\w+)\s+(\w+)\s*(?:\[[^\]]*\])?\s*;/g)].map(([, type, name]) => ({ type: type!, name: name! }));

test("every plugin uniform is in its uniform-buffer list, so it's declared with uniform buffers on", () => {
  const plugins = everyPlugin();
  assert.ok(plugins.length >= 10, `found ${plugins.length} plugins`);
  for (const plugin of plugins) {
    const u = plugin.getUniforms(ShaderLanguage.GLSL);
    const known = new Set([...(u.ubo ?? []).map((x) => x.name), ...(u.externalUniforms ?? [])]);
    for (const { type, name } of declared(`${u.vertex ?? ""}\n${u.fragment ?? ""}`)) {
      assert.ok(!type.startsWith("sampler"), `${plugin.getClassName()}: sampler ${name} in getUniforms is dropped`);
      assert.ok(known.has(name), `${plugin.getClassName()}: ${name} is missing from its ubo list`);
    }
  }
});

test("every plugin sampler is declared in its own shader code, which is kept with uniform buffers on", () => {
  for (const plugin of everyPlugin()) {
    const samplers: string[] = [];
    plugin.getSamplers(samplers);
    const code = ["vertex", "fragment"].flatMap((t) => Object.values(plugin.getCustomCode(t, ShaderLanguage.GLSL) ?? {}))
      .join("\n");
    const inCode = new Set(declared(code).map((d) => d.name));
    for (const name of samplers) assert.ok(inCode.has(name), `${plugin.getClassName()}: sampler ${name} undeclared`);
  }
});

test("no plugin declares a uniform-buffer member again in its own code, which would be a redefinition", () => {
  for (const plugin of everyPlugin()) {
    const inUbo = new Set((plugin.getUniforms(ShaderLanguage.GLSL).ubo ?? []).map((x) => x.name));
    const code = ["vertex", "fragment"].flatMap((t) => Object.values(plugin.getCustomCode(t, ShaderLanguage.GLSL) ?? {}))
      .join("\n");
    for (const { name } of declared(code)) assert.ok(!inUbo.has(name), `${plugin.getClassName()}: ${name} declared twice`);
  }
});

// Babylon keys a compiled shader by the material's defines, and a plugin only adds its own main define while it's the
// last one added to that material (each add resets the list). So a plugin needs a define of its own, or a material with
// it and one without can share a shader: the wrong code and, with uniform buffers on, a uniform block bigger than the
// material's buffer, a draw Firefox refuses (the overworld's ground went missing).
test("a material with one of our plugins never shares its shader with one without it", () => {
  const scene = new Scene(new NullEngine());
  const state = cloudShadowState({ isReady: () => true } as unknown as Texture);
  const box = MeshBuilder.CreateBox("box", {}, scene);
  const definesOf = (m: StandardMaterial) => {
    shadeWithClouds(m, state); // added last, as the sky does to a material made before it
    const subMesh = box.subMeshes[0]!;
    box.material = m;
    m.isReadyForSubMesh(box, subMesh);
    return subMesh.materialDefines!.toString();
  };
  const without = definesOf(new StandardMaterial("without", scene));
  const adds: [string, (m: StandardMaterial) => void][] = [
    ["Ground", (m) => groundIn(m, GROUND_LOOKS["grass-field"], 1 / 64)],
    ["PixelSkin", (m) => pixelSkinIn(m)],
    ["Crown", (m) => crownInPaint(m)],
    ...(["bark", "leaves", "far"] as const).map((part): [string, (m: StandardMaterial) => void] => [`Tree ${part}`, (m) => treeIn(m, part, () => EVERYWHERE)]),
    ["Sway", (m) => swayIn(m, "tuft", 1)],
    ["WalkerHole", (m) => holeIn(m)],
  ];
  for (const [name, add] of adds) {
    const m = new StandardMaterial("oak-leaves", scene); // a name with a pixel skin
    add(m);
    assert.notEqual(definesOf(m), without, `${name}: same defines as a material without it`);
  }
});
