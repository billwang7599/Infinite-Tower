import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, TransformNode, type AbstractMesh } from "@babylonjs/core";
import { PLAYER_LOOK, type Vec3 } from "@infinite-tower/shared";
import { lensFade } from "../../../src/visuals/battle/lens.js";
import { toBox } from "../../../src/visuals/battle/occlusion.js";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import { buildLurker } from "../../../src/visuals/enemies/bog-lurker/model.js";
import { buildGoblin } from "../../../src/visuals/enemies/goblin-warlock/model.js";
import { buildWolf } from "../../../src/visuals/enemies/grey-wolf/model.js";
import { buildKobold, SWORDSMAN_BUILD } from "../../../src/visuals/enemies/kobold-swordsman/model.js";
import { WEAPON_LOOKS } from "../../../src/visuals/battle/weapons.js";
import { buildBoar } from "../../../src/visuals/enemies/wild-boar/model.js";

type Built = { head: TransformNode };
const sky = { castShadows: () => {} };
const def = { radius: 0.5 } as never;

const MODELS: [string, (scene: Scene, node: TransformNode) => Built][] = [
  ["boar", (scene, node) => buildBoar({ scene, sky, materials: {} } as never, 1, node, def, 0)],
  ["wolf", (scene, node) => buildWolf({ scene, sky } as never, 1, node, def, 0)],
  ["Kobold", (scene, node) => buildKobold({ scene, sky } as never, 1, node, def, 0, WEAPON_LOOKS["kobold-blade"], 0.8,
    SWORDSMAN_BUILD)],
  ["Bog Lurker", (scene, node) => buildLurker({ scene, sky } as never, 1, node, def, 0)],
  ["goblin", (scene, node) => buildGoblin({ scene, sky } as never, 1, node, def, 0)],
  ["player", (scene, node) => ({ head: buildPerson({ scene, sky } as never, 1, node, personBuild(PLAYER_LOOK)).joints.head })],
];

const boxOf = (m: AbstractMesh) => m.getBoundingInfo().boundingBox;

/** The model, and an eye just in front of its face: as far ahead as its head reaches, at the head's middle height. */
function atTheLens(build: (scene: Scene, node: TransformNode) => Built, gapM: number) {
  const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
  const { head } = build(scene, node);
  const all = node.getChildMeshes().filter((m) => m.isEnabled());
  for (const m of all) m.computeWorldMatrix(true);
  const heads = head.getChildMeshes().filter((m) => m.isEnabled());
  const front = Math.max(...heads.map((m) => boxOf(m).maximumWorld.z));
  const ys = heads.map((m) => boxOf(m).centerWorld.y);
  const eye: Vec3 = { x: 0, y: (Math.min(...ys) + Math.max(...ys)) / 2, z: front + gapM };
  return { scene, node, all, heads, eye };
}

describe("in first person, every part of a head at the lens fades with it: the eyes, ears and jaw too", () => {
  for (const [name, build] of MODELS) {
    test(`a ${name}'s face at the lens: its whole head goes, no eye or ear left solid; its legs stay whole`, () => {
      const { scene, node, all, heads, eye } = atTheLens(build, 0.05);
      const shown = lensFade(node, eye);
      const ofHead = heads.map((m) => [m.name, shown.get(m) ?? 1] as const);
      const least = Math.min(...ofHead.map(([, s]) => s));
      assert.ok(least < 0.05, `the part nearest the eye is gone (${least})`);
      for (const [part, s] of ofHead) assert.equal(s, least, `${name}'s ${part} fades with its head`);
      const eyes = ofHead.filter(([part]) => /eye|slit|ear/.test(part));
      if (name !== "player") assert.ok(eyes.length > 0, "it has eyes to check");
      // A part well away from the face (a leg, a tail, the far end of the body) is untouched.
      const far = all.filter((m) => !heads.includes(m) && toBox(eye, boxOf(m).minimumWorld, boxOf(m).maximumWorld) > 0.8);
      assert.ok(far.length > 0, "a part well away from the face");
      for (const m of far) assert.equal(shown.get(m) ?? 1, 1, `${name}'s ${m.name} away from the lens`);
      scene.dispose();
    });
  }

  test("a head clear of the lens is whole, every part", () => {
    for (const [name, build] of MODELS) {
      const { scene, node, heads, eye } = atTheLens(build, 0.6);
      const shown = lensFade(node, eye);
      for (const m of heads) assert.equal(shown.get(m) ?? 1, 1, `${name}'s ${m.name}`);
      scene.dispose();
    }
  });

  test("as a head comes in, it fades smoothly: no jump", () => {
    for (const [name, build] of MODELS) {
      let last = 1;
      for (let gap = 0.6; gap >= 0; gap -= 0.005) {
        const { scene, node, heads, eye } = atTheLens(build, gap);
        const shown = lensFade(node, eye), now = Math.min(...heads.map((m) => shown.get(m) ?? 1));
        assert.ok(Math.abs(now - last) < 0.06, `${name}: a jump of ${Math.abs(now - last)} at ${gap.toFixed(3)} m`);
        last = now;
        scene.dispose();
      }
    }
  });
});
