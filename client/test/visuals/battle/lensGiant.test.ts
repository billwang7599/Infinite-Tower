import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FreeCamera, NullEngine, Scene, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import type { Vec3 } from "@infinite-tower/shared";
import { lensFade, toOrientedBox } from "../../../src/visuals/battle/lens.js";
import { LENS_FADE } from "../../../src/visuals/battle/occlusion.js";
import { buildWarden, type WardenModel } from "../../../src/visuals/enemies/quarry-warden/model.js";
import { STAND, type WardenPose } from "../../../src/visuals/enemies/quarry-warden/pose.js";
import { applyPose } from "../../../src/visuals/enemies/quarry-warden/animation.js";

const sky = { castShadows: () => {} };

/** The Hammer's wind-up (pose.ts): the right fist raised high over its head, leaning back. */
const RAISED: WardenPose = { ...STAND, rightArm: -3.0, lean: -0.22, twist: -0.15, hipsY: 2.3 };
/** The Hammer landed: the fist down on the ground before it, its arm swung in, leaning far forward. */
const PLANTED: WardenPose = { ...STAND, rightArm: -1.0, rightIn: -0.4, lean: 0.7, twist: 0.12, hipsY: 1.55 };

function warden() {
  const scene = new Scene(new NullEngine());
  new FreeCamera("eye", new Vector3(0, 1.5, -6), scene);
  const node = new TransformNode("fighter", scene);
  node.position.set(0, 1.6, 0);
  const model = buildWarden({ scene, sky } as never, 1, node, { radius: 1.6 } as never, 0);
  return { scene, node, model };
}

/** Straight to the pose: a long step at its own rate lands on it. */
const pose = (model: WardenModel, p: WardenPose) => applyPose(model, { ...p, rate: 1000 }, [0, 0], 1);

const centerOf = (m: AbstractMesh): Vec3 => {
  m.computeWorldMatrix(true);
  const c = m.getBoundingInfo().boundingBox.centerWorld;
  return { x: c.x, y: c.y, z: c.z };
};
const named = (model: WardenModel, part: string) => model.root.getChildMeshes().find((m) => m.name.startsWith(`${part}-`))!;

describe("with the eye in your head, a giant's parts fade only where they really are at the lens", () => {
  test("the raised fist of a Hammer wind-up is whole with the eye at its feet, where a fighter stands", () => {
    const { node, model } = warden();
    pose(model, RAISED);
    const shown = lensFade(node, { x: 0, y: 1.29, z: 1.9 + 0.4 });
    for (const part of ["w-fist", "w-r-arm", "w-r-pauldron", "w-shoulders"]) {
      assert.equal(shown.get(named(model, part)) ?? 1, 1, `${part} is whole`);
    }
  });

  test("measured where its joints are this frame, not where the last drawn frame left them", () => {
    // Drawn with the fist planted on the eye; then, before the next draw, it's raised for the wind-up.
    const { scene, node, model } = warden();
    pose(model, PLANTED);
    const eye = centerOf(named(model, "w-fist"));
    scene.render();
    assert.ok((lensFade(node, eye).get(named(model, "w-fist")) ?? 1) < 0.05, "planted on the eye, the fist is gone");
    pose(model, RAISED);
    const shown = lensFade(node, eye);
    for (const part of ["w-fist", "w-r-arm"]) assert.equal(shown.get(named(model, part)) ?? 1, 1, `raised, ${part} is whole`);
  });

  test("a long arm swung across is measured by its own box: an eye clear of the arm, inside its world box, leaves it whole", () => {
    const { node, model } = warden();
    pose(model, PLANTED);
    const arm = named(model, "w-r-arm");
    arm.computeWorldMatrix(true);
    const box = arm.getBoundingInfo().boundingBox;
    // The world box's corner furthest from the arm itself.
    let eye: Vec3 = box.minimumWorld, clear = -1;
    for (const x of [box.minimumWorld.x, box.maximumWorld.x]) for (const y of [box.minimumWorld.y, box.maximumWorld.y]) {
      for (const z of [box.minimumWorld.z, box.maximumWorld.z]) {
        const d = toOrientedBox({ x, y, z }, box);
        if (d > clear) [eye, clear] = [{ x, y, z }, d];
      }
    }
    assert.ok(clear > LENS_FADE.clearM, `the corner is ${clear.toFixed(2)} m from the arm`);
    assert.equal(lensFade(node, eye).get(arm) ?? 1, 1);
  });

  test("a giant's fist that is at the lens still fades", () => {
    const { node, model } = warden();
    pose(model, PLANTED);
    const fist = named(model, "w-fist");
    assert.ok((lensFade(node, centerOf(fist)).get(fist) ?? 1) < 0.05);
  });
});
