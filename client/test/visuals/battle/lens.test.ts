import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, TransformNode, type AbstractMesh } from "@babylonjs/core";
import { PLAYER_LOOK, type Vec3 } from "@infinite-tower/shared";
import { lensFade, toTrunk, trunkOf } from "../../../src/visuals/battle/lens.js";
import { toBox, trunkShown } from "../../../src/visuals/battle/occlusion.js";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import { STARTER_WEAR } from "../../../src/visuals/battle/person/body.js";
import { drawnPoints, MODELLED } from "../../fixtures/modelledBody.js";
import { buildLurker } from "../../../src/visuals/enemies/bog-lurker/model.js";
import { buildGoblin } from "../../../src/visuals/enemies/goblin-warlock/model.js";
import { buildWolf } from "../../../src/visuals/enemies/grey-wolf/model.js";
import { buildKobold, SWORDSMAN_BUILD } from "../../../src/visuals/enemies/kobold-swordsman/model.js";
import { WEAPON_LOOKS } from "../../../src/visuals/battle/weapons.js";
import { buildWarden } from "../../../src/visuals/enemies/quarry-warden/model.js";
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
  ["modelled player", (scene, node) => ({ head: buildPerson({ scene, sky } as never, 1, node, personBuild(PLAYER_LOOK), STARTER_WEAR, MODELLED).joints.head })],
  ["player", (scene, node) => ({ head: buildPerson({ scene, sky } as never, 1, node, personBuild(PLAYER_LOOK)).joints.head })],
];

const boxOf = (m: AbstractMesh) => m.getBoundingInfo().boundingBox;

const nearestPoint = (m: AbstractMesh, eye: Vec3) => Math.min(...drawnPoints(m).map((p) => Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)));

/** The model, and an eye just in front of its face: `gapM` straight ahead of the tip of its head. */
function atTheLens(build: (scene: Scene, node: TransformNode) => Built, gapM: number) {
  const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
  const { head } = build(scene, node);
  const all = node.getChildMeshes().filter((m) => m.isEnabled());
  for (const m of all) m.computeWorldMatrix(true);
  const heads = head.getChildMeshes().filter((m) => m.isEnabled());
  // The head's frontmost real point (a snout's tip), not its box's: the eye `gapM` straight ahead of it.
  let tip = { x: 0, y: 0, z: -Infinity };
  for (const m of heads) {
    const pos = m.getVerticesData("position")!, w = m.getWorldMatrix().m;
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [pos[i]!, pos[i + 1]!, pos[i + 2]!];
      const at = { x: x * w[0]! + y * w[4]! + z * w[8]! + w[12]!, y: x * w[1]! + y * w[5]! + z * w[9]! + w[13]!,
        z: x * w[2]! + y * w[6]! + z * w[10]! + w[14]! };
      if (at.z > tip.z) tip = at;
    }
  }
  const eye: Vec3 = { x: tip.x, y: tip.y, z: tip.z + gapM };
  return { scene, node, all, heads, eye };
}

describe("with the eye by a fighter, every part of a head at the lens fades with it: the eyes, ears and jaw too", () => {
  for (const [name, build] of MODELS) {
    test(`a ${name}'s face at the lens: its whole head goes, no eye or ear left solid; its legs stay whole`, () => {
      const { scene, node, all, heads, eye } = atTheLens(build, 0.05);
      const shown = lensFade(node, eye);
      const ofHead = heads.map((m) => [m.name, shown.get(m) ?? 1] as const);
      const least = Math.min(...ofHead.map(([, s]) => s));
      assert.ok(least < 0.05, `the part nearest the eye is gone (${least})`);
      for (const [part, s] of ofHead) assert.equal(s, least, `${name}'s ${part} fades with its head`);
      const eyes = ofHead.filter(([part]) => /eye|slit|ear/.test(part));
      if (!name.endsWith("player")) assert.ok(eyes.length > 0, "it has eyes to check");
      // A part well away from the face (a leg, a tail, the far end of the body) is untouched.
      const far = all.filter((m) => !heads.includes(m) && (m.skeleton ? nearestPoint(m, eye) : toBox(eye, boxOf(m).minimumWorld, boxOf(m).maximumWorld)) > 0.8);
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

describe("a locked Kobold pressed close by the eye keeps its head (the night 2 stump)", () => {
  /** A Kobold at the origin turned `yawDeg`, the eye `d` m ahead of it at its head node's height. */
  function kobold(yawDeg: number, d: number) {
    const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
    const { head } = MODELS[2]![1](scene, node);
    node.rotation.y = (yawDeg * Math.PI) / 180;
    for (const m of node.getChildMeshes()) m.computeWorldMatrix(true);
    const eye: Vec3 = { x: 0, y: head.getAbsolutePosition().y, z: d };
    const shown = lensFade(node, eye);
    const of = (m: AbstractMesh) => shown.get(m) ?? 1;
    const headShown = Math.min(...head.getChildMeshes().map(of));
    const neck = node.getChildMeshes().find((m) => m.name === "k-neck")!;
    return { scene, headShown, neckShown: of(neck) };
  }

  test("turned 30° at 0.9 m, its snout ~0.4 m from the eye: the head is drawn whole (a loose world box faded it to 0.2)", () => {
    const { scene, headShown } = kobold(30, 0.9);
    assert.ok(headShown > 0.95, `head shown ${headShown}`);
    scene.dispose();
  });

  test("whenever its head fades at the lens, its neck fades with it: never a stump", () => {
    for (const yaw of [0, 15, 30, 45, 90, 180]) {
      for (let d = 0.5; d <= 1.3; d += 0.05) {
        const { scene, headShown, neckShown } = kobold(yaw, d);
        assert.ok(neckShown <= headShown + 1e-9, `yaw ${yaw} d ${d.toFixed(2)}: neck ${neckShown} over head ${headShown}`);
        scene.dispose();
      }
    }
  });
});

describe("a Wild Boar pressed close by the eye still fades at the lens (night 2: it went solid over your hands)", () => {
  /** A boar at the origin turned `yawDeg`, the eye `d` m ahead of it and `eyeY` m up, above and behind its snout. */
  function boar(yawDeg: number, d: number, eyeY: number) {
    const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
    const { head } = MODELS[0]![1](scene, node);
    node.rotation.y = (yawDeg * Math.PI) / 180;
    for (const m of node.getChildMeshes()) m.computeWorldMatrix(true);
    const shown = lensFade(node, { x: 0, y: eyeY, z: d });
    const headShown = Math.min(...head.getChildMeshes().map((m) => shown.get(m as AbstractMesh) ?? 1));
    scene.dispose();
    return headShown;
  }

  test("pressed at 0.9 m with the eye over its broad head: the head is mostly see-through, as before night 2", () => {
    for (const yaw of [0, 30]) {
      const s = boar(yaw, 0.9, 1.25);
      assert.ok(s < 0.35, `yaw ${yaw}: head shown ${s}`);
    }
  });
});

describe("the eye in a fighter's body: all of it goes, so it's never drawn from the inside (the boar's charge)", () => {
  const TRUNKS: Record<string, string> = { boar: "b-body", wolf: "w-body", Kobold: "k-torso", "Bog Lurker": "l-body", Warden: "w-trunk-1" };
  const all: [string, (scene: Scene, node: TransformNode) => unknown][] = [...MODELS.filter(([n]) => n in TRUNKS),
    ["Warden", (scene, node) => buildWarden({ scene, sky } as never, 1, node, { radius: 1.6 } as never, 0)]];
  for (const [name, build] of all) {
    test(`a ${name}: gone with the eye in its trunk or among its legs, whole with the eye a metre clear of it`, () => {
      const scene = new Scene(new NullEngine()), node = new TransformNode("fighter", scene);
      build(scene, node);
      for (const m of node.getChildMeshes()) m.computeWorldMatrix(true);
      const trunk = trunkOf(node)!, box = trunk.getBoundingInfo().boundingBox, c = box.centerWorld;
      assert.equal(trunk.name, TRUNKS[name]);
      assert.equal(trunkShown(toTrunk({ x: c.x, y: c.y, z: c.z }, node)), 0, "in it");
      assert.equal(trunkShown(toTrunk({ x: c.x, y: c.y - 1.5, z: c.z }, node)), 0, "down among its legs");
      assert.equal(trunkShown(toTrunk({ x: c.x, y: c.y, z: box.maximumWorld.z + 1 }, node)), 1, "a metre before it");
      assert.equal(trunkShown(toTrunk({ x: box.minimumWorld.x - 1, y: c.y, z: c.z }, node)), 1, "a metre beside it");
      scene.dispose();
    });
  }
});
