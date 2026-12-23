import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { lensFade } from "../../../src/visuals/battle/lens.js";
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
  return { node, meshes };
}

describe("a foe's weapon at the lens", () => {
  test("is never drawn half faded: a long blade dithered across the view is a grey haze over the screen", () => {
    const { node, meshes } = heldBlade();
    // The eye beside the blade at every gap through the fade band and either side of it.
    for (let gapM = 0; gapM <= 0.6; gapM += 0.02) {
      const shown = lensFade(node, { x: gapM + 0.05, y: 0, z: 0.4 });
      for (const m of meshes) {
        const s = shown.get(m) ?? 1;
        assert.ok(s === 0 || s === 1, `${m.name} shown at ${s.toFixed(2)} with the eye ${gapM.toFixed(2)} m off`);
      }
    }
  });

  test("the Kobold Swordsman's own sword too: never half faded by the eye", async () => {
    const { buildKobold, SWORDSMAN_BUILD } = await import("../../../src/visuals/enemies/kobold-swordsman/model.js");
    const { WEAPON_LOOKS } = await import("../../../src/visuals/battle/weapons.js");
    const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
    buildKobold({ scene, sky: { castShadows: () => {} } } as never, 1, node, { radius: 0.5 } as never, 0,
      WEAPON_LOOKS["kobold-blade"], 0.8, SWORDSMAN_BUILD);
    const blade = node.getChildMeshes().find((m) => m.name === "blade")!;
    blade.computeWorldMatrix(true);
    const c = blade.getBoundingInfo().boundingBox.centerWorld;
    for (let gapM = 0; gapM <= 0.6; gapM += 0.02) {
      const s = lensFade(node, { x: c.x + gapM + 0.03, y: c.y, z: c.z }).get(blade) ?? 1;
      assert.ok(s === 0 || s === 1, `blade shown at ${s.toFixed(2)} with the eye ${gapM.toFixed(2)} m off`);
    }
  });

  test("goes as one, so no hilt floats where its blade went, and is whole once clear of the band", () => {
    const { node, meshes } = heldBlade();
    const near = lensFade(node, { x: 0.15, y: 0, z: 0.4 });
    assert.ok(meshes.every((m) => near.get(m) === 0), "every part of the weapon gone with its blade by the eye");
    const far = lensFade(node, { x: LENS_FADE.clearM + 0.2, y: 0, z: 0.4 });
    assert.ok(meshes.every((m) => (far.get(m) ?? 1) === 1), "whole at fighting distance");
  });
});
