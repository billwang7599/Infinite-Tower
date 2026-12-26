import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import { CONTACT, contactLook, contactShadows } from "../../../src/visuals/battle/contact.js";

describe("contact shadow look", () => {
  test("on the ground it's sized to the body's footprint, and faint", () => {
    const small = contactLook(0.35, 0), big = contactLook(0.7, 0);
    assert.ok(small.diameterM > 2 * 0.35, "wider than the feet, so it reads under them");
    assert.ok(small.diameterM < 2 * 0.35 * 2, "never a big pool");
    assert.ok(Math.abs(big.diameterM / small.diameterM - 2) < 1e-9, "scales with the body");
    assert.equal(small.alpha, CONTACT.alpha);
    assert.ok(CONTACT.alpha <= 0.6, "faint, not a black hole");
  });

  test("fades out as the body leaves the ground, gone by the fade height", () => {
    const ground = contactLook(0.35, 0).alpha, low = contactLook(0.35, 0.1).alpha;
    const high = contactLook(0.35, CONTACT.fadeHeightM * 0.8).alpha;
    assert.ok(low < ground && high < low);
    assert.equal(contactLook(0.35, CONTACT.fadeHeightM).alpha, 0);
    assert.equal(contactLook(0.35, 3).alpha, 0);
  });

  test("spreads a little as it fades, like a softer shadow from further up", () => {
    assert.ok(contactLook(0.35, 0.2).diameterM > contactLook(0.35, 0).diameterM);
  });

  test("feet a hair below the floor (sinking, rounding) count as on it", () => {
    assert.deepEqual(contactLook(0.35, -0.05), contactLook(0.35, 0));
  });
});

describe("contact shadows in a scene", () => {
  const setup = () => {
    const scene = new Scene(new NullEngine());
    let on = true;
    const shadows = contactShadows(scene, () => on);
    return { scene, shadows, setOn: (v: boolean) => { on = v; } };
  };
  const instances = (scene: Scene) => scene.meshes.filter((m) => m.name.startsWith("contact-") && m !== undefined);

  test("a plain mesh per fighter, laid on the floor, darkened by its own material and never by instancing", () => {
    const { scene, shadows } = setup();
    shadows.place(1, { x: 1, y: 0, z: 2 }, 0.35, 0, 1);
    shadows.place(2, { x: -1, y: 0.5, z: 0 }, 0.6, 0.3, 0.5);
    const one = scene.getMeshByName("contact-1")!, two = scene.getMeshByName("contact-2")!;
    // A pass drawn without hardware instancing drops a per-instance colour: the patch then came out fully black.
    for (const m of [one, two]) {
      assert.equal(m.isAnInstance, false, "not an instance");
      assert.equal((m as { hasInstances?: boolean }).hasInstances ?? false, false);
    }
    assert.notEqual(one.material, two.material, "each fighter's darkness is its own");
    assert.ok(Math.abs(one.material!.alpha - CONTACT.alpha) < 1e-9);
    assert.ok(Math.abs(two.material!.alpha - contactLook(0.6, 0.3).alpha * 0.5) < 1e-9);
    assert.ok(one.material!.alpha <= CONTACT.alpha && two.material!.alpha <= CONTACT.alpha, "never darker than faint");
    assert.ok(one.isEnabled());
    assert.ok(Math.abs(one.position.x - 1) < 1e-9 && one.position.y > 0 && one.position.y < 0.05);
    assert.ok(Math.abs(one.scaling.x - contactLook(0.35, 0).diameterM) < 1e-9);
  });

  test("goes with its fighter, and hides off the tier or high up", () => {
    const { scene, shadows, setOn } = setup();
    shadows.place(1, { x: 0, y: 0, z: 0 }, 0.35, 0, 1);
    shadows.place(1, { x: 0, y: 0, z: 0 }, 0.35, 5, 1);
    assert.equal(scene.getMeshByName("contact-1")!.isEnabled(), false, "too high: hidden");
    shadows.place(1, { x: 0, y: 0, z: 0 }, 0.35, 0, 0);
    assert.equal(scene.getMeshByName("contact-1")!.isEnabled(), false, "body faded out: hidden");
    setOn(false);
    shadows.place(1, { x: 0, y: 0, z: 0 }, 0.35, 0, 1);
    assert.equal(scene.getMeshByName("contact-1")!.isEnabled(), false, "low tier: hidden");
    shadows.drop(1);
    assert.equal(scene.getMeshByName("contact-1"), null);
    assert.equal(instances(scene).length, 0);
    assert.equal(scene.materials.filter((m) => m.name === "contact-1").length, 0, "its material goes too");
  });
});
