import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Mesh, NullEngine, Scene } from "@babylonjs/core";
import { headDrawn, headSeenGoal, SELF_HEAD_FADE } from "../../../src/visuals/battle/selfFade.js";

// The close view: your head between the eye and a foe at sword's reach goes see-through while it covers the foe.

const EYE = { x: 1, y: 1.45, z: -3.9 }, HEAD = { x: 0, y: 1.2, z: -1.8 }, HEAD_R = 0.2;
const foeAt = (x: number) => ({ at: { x, y: 0, z: 0 }, heightM: 1.3, radiusM: 0.5 });

describe("your own head over the locked foe", () => {
  test("covering it, it's see-through; well clear of it, whole", () => {
    // The line from the eye through your head lands near x = -0.9 at the foe's distance.
    assert.equal(headSeenGoal(EYE, HEAD, HEAD_R, foeAt(-0.9)), SELF_HEAD_FADE.alpha);
    assert.equal(headSeenGoal(EYE, HEAD, HEAD_R, foeAt(2)), 1);
  });

  test("a foe behind you (the eye nearer it than your head is) never fades it", () => {
    const behind = { at: { x: 1, y: 0, z: -5 }, heightM: 1.3, radiusM: 0.5 };
    assert.equal(headSeenGoal(EYE, HEAD, HEAD_R, behind), 1);
  });

  test("as the foe steps across, the fade comes and goes smoothly, never a jump", () => {
    let last = headSeenGoal(EYE, HEAD, HEAD_R, foeAt(2)), most = 0;
    for (let x = 2; x >= -2; x -= 0.01) {
      const now = headSeenGoal(EYE, HEAD, HEAD_R, foeAt(x));
      most = Math.max(most, Math.abs(now - last));
      last = now;
    }
    assert.ok(most < 0.1, `${most.toFixed(3)} in a centimetre`);
  });
});

describe("what fades with your head", () => {
  test("each part with what hangs on it (its outline hull, made after the model), so no inner part is left whole", () => {
    const scene = new Scene(new NullEngine()), skull = new Mesh("skull", scene), hair = new Mesh("hair", scene);
    const hull = new Mesh("skull-outline", scene, skull), hairHull = new Mesh("hair-outline", scene, hair);
    assert.deepEqual(new Set(headDrawn([skull, hair])), new Set([skull, hull, hair, hairHull]));
    scene.dispose();
  });
});
