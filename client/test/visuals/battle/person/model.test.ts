import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  type Color3, NullEngine, Scene, TransformNode, type AbstractMesh, type Mesh, type StandardMaterial,
} from "@babylonjs/core";
import {
  PLAYER_LOOK, emptyEquipment, itemDef, LOOK_OPTIONS, type Equipment, type ItemId, type Look,
} from "@infinite-tower/shared";
import { ACCENTS, DYES, EYES, HAIR, PLAYER_HAIRS, SKIN } from "../../../../src/gfx/look/palette.js";
import { BASE } from "../../../../src/gfx/look/pixels.js";
import { SPRITE_SIZE } from "../../../../src/visuals/battle/pose.js";
import { STARTER_WEAR, type PersonWear } from "../../../../src/visuals/battle/person/body.js";
import { shownGear, wearOf, WORN } from "../../../../src/visuals/battle/person/worn.js";
import {
  buildPerson, disposePerson, FILL_EMISSIVE, FILL_LIGHT, personBuild,
} from "../../../../src/visuals/battle/person/model.js";
import { restInModel } from "../../../../src/visuals/battle/person/skeleton.js";
import type { Sky } from "../../../../src/visuals/sky/sky.js";
import { toonMarkOf } from "../../../../src/visuals/toon/marks.js";
import { TOON } from "../../../../src/visuals/toon/tone.js";

function built(look: Look, wear?: Readonly<Record<string, PersonWear>>) {
  const scene = new Scene(new NullEngine()), cast: AbstractMesh[] = [];
  const sky = { castShadows: (m: AbstractMesh) => cast.push(m) } as unknown as Sky;
  const model = buildPerson({ scene, sky }, 1, new TransformNode("player", scene), personBuild(look), wear);
  const meshes = scene.meshes as Mesh[];
  return { scene, model, cast, meshes };
}
// The colour a part stands for (its toon mark's base): the material itself is white over a one-texel picture.
const colorOf = (m: Mesh) => (toonMarkOf(m.material as StandardMaterial).base as Color3).toHexString();
const lowest = (meshes: Mesh[], name: string) => Math.min(...meshes.filter((m) => m.name === name).map((m) => {
  m.computeWorldMatrix(true);
  m.refreshBoundingInfo();
  return m.getBoundingInfo().boundingBox.minimumWorld.y;
}));

describe("the 3D person's build, from the look", () => {
  test("takes each picked colour's base tone", () => {
    const look = { ...PLAYER_LOOK, skin: "dark", hairColor: "pink", eyeColor: "gold", outfit: "moss",
      accent: "cyan" } as const;
    const { colors } = personBuild(look);
    assert.equal(colors.skin, SKIN.dark[BASE]);
    assert.equal(colors.hair, HAIR.pink[BASE]);
    assert.equal(colors.iris, EYES.gold[BASE]);
    assert.equal(colors.cloth, DYES.moss[BASE]);
    assert.equal(colors.accent, ACCENTS.cyan[BASE]);
  });

  test("a player fights in linen with brown trim and their own hair's colours, the tie still bright", () => {
    const { colors } = personBuild({ ...PLAYER_LOOK, hairColor: "pink" });
    assert.deepEqual([colors.hair, colors.cloth, colors.iris], [PLAYER_HAIRS.pink[BASE], DYES.linen[BASE], EYES.garnet[BASE]]);
    const redness = (look: Look, name: string) => {
      const { scene, model } = built({ ...look, hair: "ponytail" });
      const { r, g } = toonMarkOf(model.materials.find((m) => m.name === name)!).base as Color3;
      scene.dispose();
      return r / g;
    };
    assert.ok(redness(PLAYER_LOOK, "person-accent") < 2 && redness(PLAYER_LOOK, "person-tie") > 3);
    assert.ok(redness({ ...PLAYER_LOOK, outfit: "slate" }, "person-accent") > 3, "anyone else keeps their accent");
  });

  test("a wider body type is wider at the shoulders, waist and hips, and as tall", () => {
    const [skinny, medium, wide] = (["skinny", "medium", "wide"] as const)
      .map((body) => personBuild({ ...PLAYER_LOOK, body }));
    for (const part of ["shoulderM", "waistM", "hipM", "armM"] as const) {
      assert.ok(skinny![part] < medium![part] && medium![part] < wide![part], part);
    }
    assert.equal(skinny!.shoulderY, wide!.shoulderY);
    assert.equal(skinny!.headY, wide!.headY);
  });

  test("stands in the sprite's frame: feet on the ground, legs, then waist, shoulders, head", () => {
    for (const body of LOOK_OPTIONS.body) {
      const b = personBuild({ ...PLAYER_LOOK, body }), shoulderY = restInModel("upper_arm.R", body).y;
      assert.ok(b.legY > 0 && b.legY < b.waistY && b.waistY < shoulderY && shoulderY < b.headY, body);
      assert.ok(b.headY + b.headM <= SPRITE_SIZE, body);
      // The hands are placed from the swing frame: its shoulder and reach are the toy-like body's (frame.ts).
      assert.ok(b.reachM > 0.3 && b.reachM < b.shoulderY && b.shoulderY < shoulderY, body);
    }
  });
});

describe("the 3D person's model", () => {
  test("every mesh hangs from one joint of the skeleton and casts a real shadow", () => {
    const { scene, model, cast, meshes } = built(PLAYER_LOOK);
    const joints = new Set<unknown>(Object.values(model.joints));
    assert.ok(meshes.length > 20);
    for (const m of meshes) assert.ok(joints.has(m.parent), `${m.name} under ${m.parent?.name}`);
    assert.equal(cast.length, meshes.length);
    scene.dispose();
  });

  test("lit from behind, every part still gets a fill of its own colour, so dark looks aren't silhouettes", () => {
    const look = { ...PLAYER_LOOK, skin: "dark", hairColor: "black", outfit: "soot" } as const;
    const { scene, model } = built(look);
    // The fill and the toon light's shade band together keep at least half a lit part's colour.
    assert.ok(FILL_LIGHT > 0 && FILL_LIGHT + TOON.levels[0] >= 0.5);
    for (const m of model.materials) {
      assert.equal(m.linkEmissiveWithDiffuse, true, m.name);
      assert.ok(m.emissiveColor.equals(FILL_EMISSIVE), m.name);
    }
    scene.dispose();
  });

  test("clothes colour the body parts they cover, and come off as a table entry", () => {
    const dressed = built(PLAYER_LOOK), bare = built(PLAYER_LOOK, { boots: STARTER_WEAR.boots! });
    const named = (meshes: Mesh[], name: string) => meshes.find((m) => m.name === name)!;
    assert.notEqual(named(dressed.meshes, "person-ribs").material, named(dressed.meshes, "person-neck").material);
    assert.equal(named(bare.meshes, "person-ribs").material, named(bare.meshes, "person-neck").material, "bare skin");
    assert.equal(colorOf(named(dressed.meshes, "person-foot")), colorOf(named(bare.meshes, "person-foot")), "boots");
    assert.equal(bare.meshes.filter((m) => m.name.endsWith("-trim")).length, 2, "the boots' cuffs only");
    dressed.scene.dispose();
    bare.scene.dispose();
  });

  test("what's worn is drawn: a cap on the crown, a backpack on the back, a belt, a bracelet on its own wrist", () => {
    const worn = { ...emptyEquipment(), cap: "wool-cap", back: "canvas-backpack", belt: "leather-belt",
      leftWrist: "braided-bracelet", ring1: "copper-ring", rightHand: "training-bow" } satisfies Equipment;
    const plain = built(PLAYER_LOOK), dressed = built(PLAYER_LOOK, wearOf(shownGear(worn)));
    const on = (b: typeof plain, joint: string) => b.meshes.filter((m) => m.parent?.name === `person-${joint}`);
    for (const joint of ["crown", "back", "forearm.L"]) {
      assert.ok(on(dressed, joint).length > on(plain, joint).length, joint);
    }
    assert.equal(on(dressed, "forearm.R").length, on(plain, "forearm.R").length, "the other wrist is bare");
    assert.ok(on(dressed, "spine").length > on(plain, "spine").length, "the belt");
    const capColor = colorOf(on(dressed, "crown")[0]!);
    assert.notEqual(capColor, colorOf(on(dressed, "head")[0]!));
    assert.deepEqual(Object.keys(shownGear(worn)).sort(), ["back", "belt", "cap", "leftWrist"], "no ring, no weapon");
    for (const item of Object.keys(WORN) as ItemId[]) {
      assert.ok(![undefined, "hand", "finger"].includes(itemDef(item).wearable?.on), `${item} is worn, and shows`);
    }
    plain.scene.dispose();
    dressed.scene.dispose();
  });

  test("a cosmetic shows instead of the real thing under it", () => {
    const both = { ...emptyEquipment(), cap: "wool-cap", capCosmetic: "feathered-hat" } satisfies Equipment;
    assert.deepEqual(shownGear(both), { cap: "feathered-hat" });
    assert.deepEqual(shownGear({ ...both, capCosmetic: null }), { cap: "wool-cap" });
    const hat = built(PLAYER_LOOK, wearOf(shownGear(both))), cap = built(PLAYER_LOOK, wearOf({ cap: "wool-cap" }));
    const crown = (b: typeof hat) => b.meshes.filter((m) => m.parent?.name === "person-crown").map(colorOf);
    assert.notDeepEqual(crown(hat), crown(cap));
    hat.scene.dispose();
    cap.scene.dispose();
  });

  test("each hair style is its own shape: long hair hangs lowest, then the ponytail, a bob, short", () => {
    const low = Object.fromEntries(LOOK_OPTIONS.hair.map((hair) => {
      const { scene, meshes } = built({ ...PLAYER_LOOK, hair });
      const y = Math.min(lowest(meshes, "person-hair"), ...["person-tail", "person-lock"]
        .filter((n) => meshes.some((m) => m.name === n)).map((n) => lowest(meshes, n)));
      scene.dispose();
      return [hair, y];
    })) as Record<Look["hair"], number>;
    assert.ok(low.long < low.ponytail && low.ponytail < low.bob && low.bob < low.short, JSON.stringify(low));
  });

  test("long hair's locks and a ponytail hang from the hair joint, so they swing; the fringe doesn't", () => {
    for (const hair of ["long", "ponytail"] as const) {
      const { scene, model, meshes } = built({ ...PLAYER_LOOK, hair });
      const swinging = meshes.filter((m) => m.parent === model.joints.hair).map((m) => m.name);
      assert.ok(swinging.length > 0, hair);
      if (hair === "ponytail") assert.deepEqual(swinging.sort(), ["person-tail", "person-tie"]);
      assert.ok(meshes.some((m) => m.name === "person-lock" && m.parent === model.joints.head), "the fringe");
      scene.dispose();
    }
  });

  test("the chest is narrower than the shoulders, so the arms hang clear of it", () => {
    const { scene, model, meshes } = built(PLAYER_LOOK);
    const ribs = meshes.find((m) => m.name === "person-ribs")!;
    ribs.computeWorldMatrix(true);
    ribs.refreshBoundingInfo();
    model.joints["upper_arm.R"].computeWorldMatrix(true);
    assert.ok(ribs.getBoundingInfo().boundingBox.maximumWorld.x < model.joints["upper_arm.R"].getAbsolutePosition().x);
    assert.ok(meshes.some((m) => m.name === "person-shoulder" && m.parent === model.joints["upper_arm.L"]));
    scene.dispose();
  });

  test("each part's colour is its brightness (a grey material) times its hue (a texel), so bright light can't burn pale skin white", () => {
    const { scene, model } = built({ ...PLAYER_LOOK, skin: "porcelain" });
    for (const m of model.materials) {
      // Light × the material's colour is clipped to 1 before the picture's colour multiplies it: a plain colour there
      // clipped each channel of pale skin to 1 (white hands beside a peach face); grey clips evenly, then takes the hue.
      const d = m.diffuseColor;
      assert.ok(Math.abs(d.r - d.g) < 1e-6 && Math.abs(d.g - d.b) < 1e-6, m.name);
      assert.ok(m.diffuseTexture, m.name);
    }
    scene.dispose();
  });

  test("bright hair is lit no brighter than it can show in the sun; darker hair is as it was", () => {
    const lit = (hairColor: Look["hairColor"]) => {
      const { scene, model } = built({ ...PLAYER_LOOK, hairColor });
      const lightOn = (name: string) => model.materials.find((m) => m.name === name)!.diffuseColor.r;
      const of = lightOn("person-hair") / lightOn("person-face");
      scene.dispose();
      const channels = [1, 3, 5].map((i) => parseInt(PLAYER_HAIRS[hairColor][BASE].slice(i, i + 2), 16) / 255);
      return { of, bright: of * Math.max(...channels) };
    };
    for (const color of LOOK_OPTIONS.hairColor) assert.ok(lit(color).bright <= 0.6 + 1e-6, `${color} ${lit(color).bright.toFixed(2)}`);
    for (const color of ["black", "brown", "green"] as const) assert.equal(lit(color).of, 1, color);
  });

  test("a sword, a hat or something slung on the back has a joint to hang from", () => {
    const { scene, model } = built(PLAYER_LOOK);
    const { joints } = model;
    for (const j of ["root", "hips", "spine", "chest", "neck", "head", "crown", "back"] as const) {
      joints[j].computeWorldMatrix(true);
    }
    assert.equal(joints["grip.R"].parent, joints["hand.R"]);
    assert.ok(joints.crown.getAbsolutePosition().y > joints.head.getAbsolutePosition().y);
    assert.ok(joints.back.getAbsolutePosition().z < 0);
    disposePerson(model);
    assert.equal(scene.meshes.length, 0);
    scene.dispose();
  });
});
