import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Matrix, Vector3, type Mesh, type StandardMaterial } from "@babylonjs/core";
import { hiddenShare, leftOf, seenAt, TALK_FADE, TalkFade } from "../../../src/visuals/overworld/talkFade.js";
import { someone } from "../../fixtures/walkers.js";

const SIZE = 1.6, LEAN = 0.3, DT = 1 / 60, ME = { x: 0, z: 0 };
/** Seen from the south, a little above, as a talk is. */
const view = Matrix.LookAtLH(new Vector3(0, 5, -7), new Vector3(0, 0.8, 0), Vector3.Up());
const hidden = (them: { x: number; z: number }) =>
  hiddenShare(seenAt(view, ME, SIZE, 0, LEAN), seenAt(view, them, SIZE, 0, LEAN));

describe("how much of them you hide", () => {
  test("much of someone right behind you; none of someone beside you or nearer the camera", () => {
    assert.ok(hidden({ x: 0, z: 1 }) > 0.4, `${hidden({ x: 0, z: 1 })}`);
    assert.equal(hidden({ x: 1.3, z: 0 }), 0);
    assert.equal(hidden({ x: 0, z: -1 }), 0);
  });

  test("less, the further aside they stand", () => {
    const shares = [0, 0.3, 0.6, 0.9].map((x) => hidden({ x, z: 1 }));
    for (let i = 1; i < shares.length; i++) assert.ok(shares[i]! < shares[i - 1]!, shares.join());
  });
});

describe("the fade", () => {
  const run = (fade: TalkFade, share: number | null, seconds: number) => {
    const at: number[] = [];
    for (let t = 0; t < seconds; t += DT) at.push(fade.step(share, DT));
    return at;
  };

  test("goes smoothly to faded and back to exactly whole when the talk ends", () => {
    const fade = new TalkFade(), into = run(fade, 0.6, 0.5), back = run(fade, null, 0.5);
    assert.equal(into.at(-1), 1);
    assert.equal(back.at(-1), 0);
    assert.equal(leftOf(0, TALK_FADE.shown), 1);
    for (const at of [[0, ...into], [1, ...back]]) {
      for (let i = 1; i < at.length; i++) assert.ok(Math.abs(at[i]! - at[i - 1]!) < 0.1);
    }
  });

  test("stays whole with little or nothing hidden", () => {
    assert.ok(run(new TalkFade(), 0, 0.5).every((v) => v === 0));
    assert.ok(run(new TalkFade(), TALK_FADE.fromShare - 0.01, 0.5).every((v) => v === 0));
  });

  test("doesn't flicker with the share wavering about the edge", () => {
    const fade = new TalkFade();
    run(fade, TALK_FADE.fromShare + 0.01, 0.5);
    for (let i = 0; i < 60; i++) assert.equal(fade.step(TALK_FADE.fromShare + (i % 2 ? 0.01 : -0.01), DT), 1);
  });
});

describe("your figure", () => {
  const frames = (who: ReturnType<typeof someone>, n: number) => { for (let i = 0; i < n; i++) who.frame(); };
  const blended = (mesh: Mesh) => mesh.material!.needAlphaBlendingForMesh(mesh);
  const talker = (them: { x: number; z: number }) => {
    const who = someone("player");
    who.view.camera.setTarget(new Vector3(0, 0.8, 0));
    who.view.state.talkingTo = them;
    return who;
  };

  test("is seen through while it hides who it talks to, and drawn as ever after", () => {
    const who = talker({ x: 0, z: 1 });
    frames(who, 40);
    assert.ok(Math.abs(who.mesh.visibility - TALK_FADE.shown) < 1e-9);
    assert.ok(blended(who.mesh));
    who.view.state.talkingTo = null;
    frames(who, 40);
    assert.equal(who.mesh.visibility, 1);
    assert.ok(!blended(who.mesh));
    assert.equal(who.mesh.alphaIndex, Number.MAX_VALUE);
  });

  test("stays whole beside them", () => {
    const who = talker({ x: 1.3, z: 0 });
    frames(who, 40);
    assert.equal(who.mesh.visibility, 1);
    assert.ok(!blended(who.mesh));
  });

  test("shares its pictures with others, who stay whole, and picks no other shader", () => {
    const who = talker({ x: 0, z: 1 }), other = who.mesh.clone("other");
    frames(who, 40);
    const material = other.material = who.mesh.material;
    assert.ok(!blended(other));
    (material as StandardMaterial).diffuseTexture = null; // never ready, with no screen
    material!.isReadyForSubMesh(who.mesh, who.mesh.subMeshes[0]!);
    assert.equal((who.mesh.subMeshes[0]!.materialDefines as unknown as { ALPHABLEND: boolean }).ALPHABLEND, false);
    assert.ok(blended(who.mesh));
  });

  test("another's isn't faded by your talk", () => {
    const who = someone("peer");
    who.view.state.talkingTo = { x: 0, z: 1 };
    frames(who, 40);
    assert.equal(who.mesh.visibility, 1);
  });
});
