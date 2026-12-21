import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { followStun, noStun, STUN_CUE, type Stun } from "../../../src/modes/battle/stun.js";
import { NullEngine, Scene, TransformNode, type AbstractMesh } from "@babylonjs/core";
import { DEFAULT_LOOK, PLAYER } from "@infinite-tower/shared";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { crownOf, STUN_HUD, starsOver, stunStars, vignetteAlpha } from "../../../src/visuals/battle/stunned.js";

const WIDTH_PX = 1600, HEIGHT_PX = 900;

function stunned(time: number, elapsed: number): Stun {
  const stun = noStun();
  followStun(stun, time, 0);
  followStun(stun, time - elapsed, elapsed);
  return stun;
}

describe("seeing stars", () => {
  test("only while stunned, and only where they can be seen", () => {
    assert.equal(stunStars(noStun(), "firstPerson", WIDTH_PX, HEIGHT_PX, 1).length, 0);
    assert.equal(stunStars(stunned(0.8, 0.2), null, WIDTH_PX, HEIGHT_PX, 1).length, 0);
    assert.ok(stunStars(stunned(0.8, 0.2), "firstPerson", WIDTH_PX, HEIGHT_PX, 1).length > 0);
  });

  test("fewer on a short stun than a long one", () => {
    assert.equal(stunStars(stunned(0.25, 0.1), "firstPerson", WIDTH_PX, HEIGHT_PX, 1).length, STUN_HUD.fewestStars);
    assert.equal(
      stunStars(stunned(STUN_CUE.fullStrengthTime, 0.2), "firstPerson", WIDTH_PX, HEIGHT_PX, 1).length, STUN_HUD.mostStars,
    );
  });

  test("circle in the top of the view, the near side's bigger and drawn over the far side's", () => {
    const stars = stunStars(stunned(0.8, 0.3), "firstPerson", WIDTH_PX, HEIGHT_PX, 1);
    for (const star of stars) assert.ok(star.y < HEIGHT_PX / 3, `${star.y}`);
    for (let i = 1; i < stars.length; i++) {
      assert.ok(stars[i]!.y >= stars[i - 1]!.y);
      assert.ok(stars[i]!.radiusPx >= stars[i - 1]!.radiusPx);
    }
    const later = stunStars(stunned(0.8, 0.4), "firstPerson", WIDTH_PX, HEIGHT_PX, 1);
    assert.notDeepEqual(later.map((s) => s.x), stars.map((s) => s.x));
  });

  test("fade out as the stun runs out", () => {
    const [mid] = stunStars(stunned(0.8, 0.3), "firstPerson", WIDTH_PX, HEIGHT_PX, 1);
    const [ending] = stunStars(stunned(0.8, 0.77), "firstPerson", WIDTH_PX, HEIGHT_PX, 1);
    assert.equal(mid!.alpha, 1);
    assert.ok(ending!.alpha > 0 && ending!.alpha < 0.5, `${ending!.alpha}`);
  });
});

describe("seeing stars over your head, from behind", () => {
  const head = { x: 1100, y: 300, pxPerM: 300 };

  test("they circle over your head's point on screen, sized by how near it is", () => {
    const stars = stunStars(stunned(0.8, 0.3), head, WIDTH_PX, HEIGHT_PX, 1);
    assert.ok(stars.length >= STUN_HUD.fewestStars);
    for (const star of stars) {
      assert.ok(Math.abs(star.x - head.x) <= STUN_HUD.headOrbitXM * head.pxPerM + 1e-9, `x ${star.x}`);
      assert.ok(Math.abs(star.y - head.y) <= STUN_HUD.headOrbitYM * head.pxPerM + 1e-9, `y ${star.y}`);
    }
    for (let i = 1; i < stars.length; i++) assert.ok(stars[i]!.y >= stars[i - 1]!.y, "near side drawn last");
    const far = stunStars(stunned(0.8, 0.3), { ...head, pxPerM: 150 }, WIDTH_PX, HEIGHT_PX, 1);
    assert.ok(far[0]!.radiusPx < stars[0]!.radiusPx);
  });

  test("none while not stunned", () => {
    assert.equal(stunStars(noStun(), head, WIDTH_PX, HEIGHT_PX, 1).length, 0);
  });
});

describe("the stun's vignette", () => {
  test("darker on a long stun, gone once it's over", () => {
    const short = vignetteAlpha(stunned(0.25, 0.1)), long = vignetteAlpha(stunned(1, 0.2));
    assert.ok(short > 0 && short < long, `${short} ${long}`);
    assert.equal(vignetteAlpha(stunned(0.8, 0.8)), 0);
  });
});

describe("where the stars circle, from behind", () => {
  const sky = { castShadows: (_m: AbstractMesh) => {} } as unknown as ArenaScene["sky"];

  test("just over a 3D person's head, wherever the head is, not over the body's middle", () => {
    const scene = new Scene(new NullEngine()), node = new TransformNode("player", scene);
    node.position.set(2, PLAYER.height / 2, -1);
    const model = buildPerson({ scene, sky }, 1, node, personBuild(DEFAULT_LOOK));
    const crown = crownOf(node)!;
    assert.ok(crown, "found the crown");
    assert.ok(crown.y > PLAYER.height * 0.85 && crown.y < PLAYER.height * 1.15, `crown at ${crown.y}`);
    const over = starsOver(crown, node.position, PLAYER.height / 2);
    assert.ok(over.y > crown.y && over.y - crown.y <= 0.12, `${over.y - crown.y} m over the crown`);
    // The head leans off the body's middle (a stagger, a dodge): the stars go with it.
    model.joints.spine.rotation.z = 0.5;
    const leant = crownOf(node)!;
    assert.ok(Math.abs(leant.x - node.position.x) > 0.15, `${leant.x}`);
    assert.ok(Math.abs(starsOver(leant, node.position, PLAYER.height / 2).x - leant.x) < 1e-9);
    scene.dispose();
  });

  test("with no 3D person (a sprite), over where the body's top would be", () => {
    const over = starsOver(null, { x: 1, y: 0.7, z: 2 }, 0.7);
    assert.deepEqual(over, { x: 1, y: 1.4 + STUN_HUD.aboveHeadM, z: 2 });
  });

  test("the ring is about a head wide, not a shoulder's", () => {
    assert.ok(STUN_HUD.headOrbitXM <= 0.2, `${STUN_HUD.headOrbitXM}`);
  });
});
