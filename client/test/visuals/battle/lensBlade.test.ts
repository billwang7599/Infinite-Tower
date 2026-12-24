import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MeshBuilder, NullEngine, Scene, StandardMaterial, TransformNode } from "@babylonjs/core";
import { lensFade } from "../../../src/visuals/battle/lens.js";
import { cutsAtLens, LENS_CUT_GLSL, lensCutIn, lensCutOf, lensEyeAt, nearLens } from "../../../src/visuals/battle/lensCut.js";
import { depthPassHas } from "../../../src/visuals/battle/pixel.js";
import { LENS_FADE } from "../../../src/visuals/battle/occlusion.js";
import { holdBlade } from "../../../src/visuals/battle/blade.js";

/** A Kobold's blade held out along +z from a hand at the origin, and its meshes. */
function heldBlade() {
  const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
  const ctx = { scene, sky: { castShadows: () => {} }, bows: new Map() } as never;
  const blade = holdBlade(ctx, 1 as never, node, "kobold-blade" as never, 0);
  // The weapon itself (grip, guard, blade); its cue glint is an effect of its own.
  const meshes = blade.root.getChildMeshes().filter((m) => ["grip", "guard", "blade"].includes(m.name));
  for (const m of meshes) m.computeWorldMatrix(true);
  return { scene, node, meshes };
}

async function swordsman() {
  const { buildKobold, SWORDSMAN_BUILD } = await import("../../../src/visuals/enemies/kobold-swordsman/model.js");
  const { WEAPON_LOOKS } = await import("../../../src/visuals/battle/weapons.js");
  const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
  buildKobold({ scene, sky: { castShadows: () => {} } } as never, 1, node, { radius: 0.5 } as never, 0,
    WEAPON_LOOKS["kobold-blade"], 0.8, SWORDSMAN_BUILD);
  return node;
}

// A foe pressed in beside you (backed to the wall, it circling round you) may swing its blade through where the eye is.
// Hidden whole, its wind-up is gone (the tell you read); faded, a long blade is a grey haze over the view.
describe("a foe's weapon at the lens", () => {
  test("is never faded or hidden as a whole: at every gap, through the band and either side of it", () => {
    const { node, meshes } = heldBlade();
    for (let gapM = 0; gapM <= 0.6; gapM += 0.02) {
      const shown = lensFade(node, { x: gapM + 0.05, y: 0, z: 0.4 });
      for (const m of meshes) assert.equal(shown.get(m) ?? 1, 1, `${m.name} with the eye ${gapM.toFixed(2)} m off`);
    }
  });

  test("the Kobold Swordsman's own sword too", async () => {
    const node = await swordsman(), blade = node.getChildMeshes().find((m) => m.name === "blade")!;
    blade.computeWorldMatrix(true);
    const c = blade.getBoundingInfo().boundingBox.centerWorld;
    for (let gapM = 0; gapM <= 0.6; gapM += 0.02) {
      assert.equal(lensFade(node, { x: c.x + gapM + 0.03, y: c.y, z: c.z }).get(blade) ?? 1, 1, `${gapM.toFixed(2)} m off`);
    }
  });

  test("is cut instead, only where it is nearer the eye than the band's clear edge: its parts are marked for it", async () => {
    const { meshes } = heldBlade();
    assert.ok(meshes.length === 3 && meshes.every(cutsAtLens), "grip, guard and blade");
    const node = await swordsman();
    assert.equal(node.getChildMeshes().filter(cutsAtLens).map((m) => m.name).sort().join(), "blade,grip,guard");
  });
});

describe("the lens cut", () => {
  test("is on in every view, out to the fade band's clear edge, and only on marked parts", () => {
    const { meshes, scene } = heldBlade(), arm = MeshBuilder.CreateBox("arm", { size: 0.1 }, scene);
    const eye = { x: 1, y: 1.6, z: 2 };
    lensEyeAt(eye);
    assert.deepEqual(lensCutOf(meshes[0]!), { eye, radiusM: LENS_FADE.clearM });
    assert.equal(lensCutOf(arm).radiusM, 0, "a body part keeps the mesh fade");
  });

  // The outline is drawn from the geometry buffer's depth, which has shaders of its own: a cut part drawn whole there
  // hung its dashed outline in the air where the blade was cut away.
  test("a weapon reaching into it is left out of the outline's depth, nothing else and no weapon clear of it", () => {
    const { meshes, scene } = heldBlade(), arm = MeshBuilder.CreateBox("arm", { size: 0.1 }, scene);
    arm.computeWorldMatrix(true);
    const blade = meshes.find((m) => m.name === "blade")!, box = blade.getBoundingInfo().boundingBox;
    const tip = { x: box.maximumWorld.x, y: box.maximumWorld.y, z: box.maximumWorld.z };
    lensEyeAt({ x: tip.x + 0.2, y: tip.y, z: tip.z });
    assert.ok(nearLens(blade) && !depthPassHas(blade), "the blade 0.2 m off is still in the depth");
    assert.ok(depthPassHas(arm) && !nearLens(arm), "an arm by the lens left the depth");
    lensEyeAt({ x: tip.x + 0.6, y: tip.y, z: tip.z });
    assert.ok(!nearLens(blade) && depthPassHas(blade), "the blade 0.6 m off left the depth");
  });

  test("goes on a material once, and the shader drops what's inside it", () => {
    const scene = new Scene(new NullEngine()), m = new StandardMaterial("steel", scene);
    lensCutIn(m);
    lensCutIn(m);
    const plugins = (m.pluginManager as unknown as { _plugins: { name: string }[] })._plugins;
    assert.equal(plugins.filter((p) => p.name === "LensCut").length, 1);
    assert.match(LENS_CUT_GLSL, /discard/);
  });
});
