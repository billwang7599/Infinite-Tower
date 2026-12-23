import { test } from "node:test";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import { keptInWorld } from "../src/visuals/battle/person/frame.js";
test("rot", () => {
  const turn = { x: 0.3, y: -0.7, z: 0.5 }, h = { x: 0.1, y: 0.9, z: 0.3 }, rise = 0.2;
  const q = Quaternion.RotationYawPitchRoll(turn.y, turn.x, turn.z);
  const m0 = Matrix.Compose(Vector3.One(), q, Vector3.Zero()), m1 = Matrix.Compose(Vector3.One(), q, new Vector3(0, rise, 0));
  const k = keptInWorld(h, rise, turn);
  console.log("R", Vector3.TransformCoordinates(new Vector3(h.x, h.y, h.z), m0).asArray(), Vector3.TransformCoordinates(new Vector3(k.x, k.y, k.z), m1).asArray());
});
