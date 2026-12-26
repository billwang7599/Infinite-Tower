import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { dummyRig, fallFrom, tipRig } from "../../../../src/visuals/enemies/training-dummy/fall.js";

const DEG = Math.PI / 180;
const FALLEN_RAD = 1.45;
const AT = { x: 3, z: 6 };

/** A dummy at AT facing `yawRad`, with a head marker 1.7 m up its post; where the head is drawn, once tipped. */
function rigAt(yawRad: number) {
  const scene = new Scene(new NullEngine());
  const node = new TransformNode("dummy", scene);
  node.position.set(AT.x, 0.4, AT.z);
  const rig = dummyRig(scene, node, -0.4, yawRad);
  const head = new TransformNode("head", scene);
  head.parent = rig.root;
  head.position.set(0, 1.7, 0);
  const face = new TransformNode("face", scene);
  face.parent = rig.root;
  face.position.set(0, 0, 1);
  const drawn = (n: TransformNode) => {
    n.computeWorldMatrix(true);
    return n.getAbsolutePosition().clone();
  };
  const pose = () => {
    node.computeWorldMatrix(true);
    rig.pivot.computeWorldMatrix(true);
    rig.root.computeWorldMatrix(true);
    return { head: drawn(head), face: drawn(face) };
  };
  return { rig, pose };
}

const flat = (a: Vector3, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("a training dummy knocked down falls away from the camera", () => {
  test("standing, it faces its own way, whatever way it's set to fall", () => {
    const { rig, pose } = rigAt(40 * DEG);
    const before = pose().face;
    fallFrom(rig, { x: AT.x + 2, z: AT.z - 1 }, AT);
    tipRig(rig, 0);
    const after = pose().face;
    assert.ok(Vector3.Distance(before, after) < 1e-6, `${before} vs ${after}`);
  });

  for (const eyeDeg of [0, 90, 180, 250]) {
    test(`with the eye off at ${eyeDeg}° round it, its head lands further from the eye than its foot`, () => {
      const eye = { x: AT.x + 2.1 * Math.sin(eyeDeg * DEG), z: AT.z + 2.1 * Math.cos(eyeDeg * DEG) };
      for (const yawDeg of [0, 180, 75]) {
        const { rig, pose } = rigAt(yawDeg * DEG);
        fallFrom(rig, eye, AT);
        tipRig(rig, FALLEN_RAD);
        const { head } = pose();
        assert.ok(head.y < 0.4, `lying down (head at ${head.y.toFixed(2)} m)`);
        assert.ok(flat(head, eye) > flat(new Vector3(AT.x, 0, AT.z), eye) + 1.5,
          `facing ${yawDeg}°: head ${flat(head, eye).toFixed(2)} m from the eye`);
      }
    });
  }
});
