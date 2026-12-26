import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CHARGED_HEAVY } from "@infinite-tower/shared/fight";
import { dangerDepth, overlayDanger } from "../../../src/visuals/battle/danger.js";
import { swingAt } from "../../fixtures/swings.js";

const heavy = (step: number, charge = 0) => ({ ...swingAt("heavy", "tb", step), move: CHARGED_HEAVY, charge });

describe("a danger swing's look", () => {
  test("a foe's shows from its swing's start, whole by 0.2 s; a player's only once it charges", () => {
    assert.ok(dangerDepth(heavy(3), true) > 0);
    assert.equal(dangerDepth(heavy(12), true), 1);
    assert.equal(dangerDepth(heavy(12), false), 0, "a player's heavy not yet held past its draw");
    const s = heavy(0);
    assert.ok(dangerDepth({ ...s, step: s.driveAt - 1, charge: 6 }, false) > 0);
  });

  test("none for a plain swing, or once the blade is live", () => {
    assert.equal(dangerDepth(swingAt("heavy", "tb", 5), true), 0);
    const s = heavy(0);
    assert.equal(dangerDepth({ ...s, step: s.liveAt, charge: 20 }, true), 0);
  });

  test("it draws the blade further back, keeps the edge square to it, and reaches the free hand out", () => {
    const s = heavy(0), charging = { ...s, step: s.driveAt - 1, charge: 20 };
    const pose = { blade: { x: 0, y: 0.6, z: 0.8 }, edge: { x: 1, y: 0, z: 0 }, offHand: { x: -0.3, y: 0.6, z: 0 } };
    const was = { ...pose.blade };
    assert.equal(overlayDanger(pose, charging, false, 0.1, { x: -0.1, y: 1.2, z: 0.6 }), 1);
    assert.ok(pose.blade.z < was.z, "further back");
    const dot = pose.edge!.x * pose.blade.x + pose.edge!.y * pose.blade.y + pose.edge!.z * pose.blade.z;
    assert.ok(Math.abs(dot) < 1e-9);
    assert.deepEqual(pose.offHand, { x: -0.1, y: 1.2, z: 0.6 });
  });
});
