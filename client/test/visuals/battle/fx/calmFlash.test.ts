import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { HIT_FLASH_TIME } from "@infinite-tower/shared/fight";
import { CALM, setFx } from "../../../../src/visuals/battle/fx/tier.js";
import { flashPerson, PERSON_FLASH } from "../../../../src/visuals/battle/person/flash.js";
import { flashMaterials, HIT_FLASH_COLOR } from "../../../../src/visuals/enemies/shape.js";

describe("the Reduce flashes and shake setting dims both hit flashes: yours and the enemies'", () => {
  const scene = new Scene(new NullEngine());
  after(() => { setFx({ calm: false }); scene.dispose(); });
  const enemyAtHit = () => {
    const m = new StandardMaterial("m", scene), base = [new Color3(0, 0, 0)];
    flashMaterials([m], base, HIT_FLASH_TIME);
    return m.emissiveColor.r;
  };
  const meshAtHit = () => {
    const mesh = { renderOverlay: false, overlayColor: null, overlayAlpha: 0 };
    flashPerson({ meshes: [mesh] } as never, HIT_FLASH_TIME);
    return mesh.overlayAlpha;
  };

  test("off: the enemies' flash is as it was; yours peaks at PERSON_FLASH.peakAlpha", () => {
    setFx({ calm: false });
    assert.ok(Math.abs(enemyAtHit() - HIT_FLASH_COLOR.r) < 1e-6);
    assert.ok(Math.abs(meshAtHit() - PERSON_FLASH.peakAlpha) < 1e-6);
  });

  test("on: both are scaled by the setting's flash share", () => {
    setFx({ calm: true });
    assert.ok(Math.abs(enemyAtHit() - HIT_FLASH_COLOR.r * CALM.flashShare) < 1e-6, `enemy ${enemyAtHit()}`);
    assert.ok(Math.abs(meshAtHit() - PERSON_FLASH.peakAlpha * CALM.flashShare) < 1e-6, `you ${meshAtHit()}`);
  });

  test("yours tints and never whites out: a warm colour well short of white, and most of the body's own left", () => {
    const { color, peakAlpha } = PERSON_FLASH;
    assert.ok(color.r > 3 * color.g && color.r > 3 * color.b, "warm");
    assert.ok(peakAlpha <= 0.5, `${peakAlpha}`);
  });
});
