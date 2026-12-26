import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Mesh, MeshBuilder, NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { StandardMaterial } from "@babylonjs/core";
import { drawnHeightM, headDrawn, headFadePart, headPartSeen, headSeenGoal, SELF_HEAD_FADE } from "../../../src/visuals/battle/selfFade.js";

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

describe("only within the foe's reach", () => {
  // The foe straight down the line from the eye through your head, `gapM` past your head (on the ground).
  const down = (gapM: number, reachM?: number) => {
    const dx = HEAD.x - EYE.x, dz = HEAD.z - EYE.z, flat = Math.hypot(dx, dz);
    const at = { x: HEAD.x + (dx / flat) * gapM, y: 0, z: HEAD.z + (dz / flat) * gapM };
    return { at, heightM: 1.3, radiusM: 0.5, ...(reachM === undefined ? {} : { reachM }) };
  };

  test("a foe hidden behind your head but far off (a fight's start, 3 m and more for a sword) leaves it whole", () => {
    for (const gapM of [3.4, 4, 6.1, 12]) assert.equal(headSeenGoal(EYE, HEAD, HEAD_R, down(gapM, 2.6)), 1, `${gapM} m`);
  });

  test("within its reach it fades as before", () => {
    for (const gapM of [1, 1.8, 2.4, 2.6]) assert.equal(headSeenGoal(EYE, HEAD, HEAD_R, down(gapM, 2.6)), SELF_HEAD_FADE.alpha, `${gapM} m`);
  });

  test("a longer reach fades from further off", () => {
    assert.ok(headSeenGoal(EYE, HEAD, HEAD_R, down(4, 5)) < 1);
  });

  test("stepping in and out, it comes and goes smoothly", () => {
    let last = headSeenGoal(EYE, HEAD, HEAD_R, down(8, 2.6)), most = 0;
    for (let g = 8; g >= 0.8; g -= 0.01) {
      const now = headSeenGoal(EYE, HEAD, HEAD_R, down(g, 2.6));
      most = Math.max(most, Math.abs(now - last));
      last = now;
    }
    assert.ok(most < 0.03, `${most.toFixed(3)} in a centimetre`);
  });
});

describe("the foe's height as drawn", () => {
  test("from the floor to the top of everything under its node, wherever it stands", () => {
    const scene = new Scene(new NullEngine()), node = new TransformNode("boar", scene);
    const body = MeshBuilder.CreateBox("body", { width: 0.8, height: 0.7, depth: 1.6 }, scene);
    body.parent = node;
    body.position.y = 0.55;
    node.position.set(4, 0.3, -2);
    assert.ok(Math.abs(drawnHeightM(node, 0.3)! - 0.9) < 1e-6);
    scene.dispose();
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

describe("the fade eases from neck to crown", () => {
  test("faded, the neck stays most whole, the hair goes furthest; whole, every part is whole", () => {
    const seen = SELF_HEAD_FADE.alpha;
    assert.ok(headPartSeen("neck", seen) > headPartSeen("face", seen));
    assert.ok(headPartSeen("face", seen) > headPartSeen("hair", seen));
    assert.equal(headPartSeen("face", seen), seen);
    for (const part of ["neck", "face", "hair"] as const) assert.equal(headPartSeen(part, 1), 1);
  });

  test("faded all the way, every part is still at least half drawn: your head seen through, never a missing head", () => {
    for (const part of ["neck", "face", "hair"] as const) assert.ok(headPartSeen(part, SELF_HEAD_FADE.alpha) >= 0.5, part);
  });

  test("as the head fades in, every part follows it, never a jump", () => {
    for (const part of ["neck", "face", "hair"] as const) {
      let last = headPartSeen(part, SELF_HEAD_FADE.alpha);
      for (let seen = SELF_HEAD_FADE.alpha; seen <= 1; seen += 0.01) {
        const now = headPartSeen(part, seen);
        assert.ok(now >= last - 1e-9 && now - last < 0.05, `${part} at ${seen.toFixed(2)}`);
        last = now;
      }
    }
  });

  test("the neck's parts (and what hangs on them) take the neck's band, the hair and its outline the hair's", () => {
    const scene = new Scene(new NullEngine()), neck = new Mesh("neck", scene), collar = new Mesh("collar", scene, neck);
    const hair = new Mesh("hair", scene), hairHull = new Mesh("hair-outline", scene, hair), face = new Mesh("face", scene);
    hair.material = new StandardMaterial("person-hair", scene);
    hairHull.material = new StandardMaterial("person-hair-outline", scene);
    face.material = new StandardMaterial("person-face", scene);
    assert.deepEqual([neck, collar, hair, hairHull, face].map((m) => headFadePart(m, [neck])), ["neck", "neck", "hair", "hair", "face"]);
    scene.dispose();
  });
});
