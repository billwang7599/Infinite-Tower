/** The haircuts only townspeople have, on their chibis alone. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LOOK_OPTIONS, PLAYER_LOOK, type NpcId } from "@infinite-tower/shared";
import { NullEngine, Scene, TransformNode, type AbstractMesh } from "@babylonjs/core";
import { VIEWS, type ChibiFacing, type Picture } from "../../../src/gfx/look/art.js";
import { FOLK_CUTS, type FolkCut } from "../../../src/gfx/look/hair/folk.js";
import { CHIBI_FACINGS, drawBattle, drawChibi, type DrawnLook } from "../../../src/gfx/look/look.js";
import { chibiSkin } from "../../../src/gfx/look/costume/index.js";
import { ACCENTS, HAIR } from "../../../src/gfx/look/palette.js";
import { Pen, Pixels } from "../../../src/gfx/look/pixels.js";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import { NPC_LOOKS } from "../../../src/visuals/npcs/index.js";

const SIZE = VIEWS.chibi.width;
const CUTS = Object.keys(FOLK_CUTS) as FolkCut[];
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const GREEN = { ...PLAYER_LOOK, hairColor: "green", skin: "porcelain", accent: "crimson" } as const;
const each = (run: (cut: FolkCut, facing: ChibiFacing, name: string) => void) => {
  for (const cut of CUTS) for (const facing of CHIBI_FACINGS) run(cut, facing, `${cut} ${facing}`);
};
const columns = (pic: Picture, y: number, colors: readonly string[]) => range(0, SIZE - 1).filter((x) => {
  const i = (y * SIZE + x) * 4;
  return pic.rgba[i + 3] && colors.includes(`#${[0, 1, 2].map((c) => pic.rgba[i + c]!.toString(16).padStart(2, "0")).join("")}`);
});
const townsfolk = Object.entries(NPC_LOOKS) as [NpcId, { look: DrawnLook }][];
const own = townsfolk.filter(([, { look }]) => look.cut);

describe("townspeople's own haircuts", () => {
  test("every one is worn, each over a haircut a fighter can have", () => {
    assert.deepEqual([...new Set(own.map(([, { look }]) => look.cut))].sort(), [...CUTS].sort());
    for (const [id, { look }] of own) assert.ok(LOOK_OPTIONS.hair.includes(look.hair), id);
    assert.ok(!LOOK_OPTIONS.hair.some((hair) => (CUTS as string[]).includes(hair)), "none is a player's to pick");
  });

  test("sit close to the head: no wider than it but for a tail, no higher than row 3", () => {
    each((cut, facing, name) => {
      const px = new Pixels(SIZE, SIZE);
      FOLK_CUTS[cut].chibi[facing].hair!(new Pen(px, 0), undefined as never);
      for (const y of range(0, 2)) assert.ok(!range(0, SIZE - 1).some((x) => px.materialAt(x, y)), `${name}, row ${y}`);
      const tailed = /Tail|braid/.test(cut);
      for (const y of range(3, 20)) {
        const xs = range(0, tailed ? 24 : SIZE - 1).filter((x) => px.materialAt(x, y));
        if (xs.length) assert.ok(xs[0]! >= 8 && xs.at(-1)! <= 24, `${name}, row ${y}: ${xs}`);
      }
    });
  });

  test("no scalp shows from behind above the nape, on any body", () => {
    for (const body of LOOK_OPTIONS.body) for (const cut of CUTS) for (const y of range(3, 14)) {
      const skin = columns(drawChibi({ ...GREEN, body, cut }, "back"), y, chibiSkin("porcelain")).filter((x) => x >= 8 && x <= 23); // past them, the ears
      assert.deepEqual(skin, [], `${cut} ${body}, row ${y}`);
    }
  });

  test("the cropped, balding and swept cuts leave the brow bare; the others don't", () => {
    for (const cut of CUTS) {
      const brow = columns(drawChibi({ ...GREEN, cut }, "front"), 10, chibiSkin("porcelain")).length;
      if (["braid", "sideParted"].includes(cut)) assert.ok(brow < 10, `${cut}: ${brow}`);
      else assert.ok(brow >= 10, `${cut}: ${brow}`);
    }
  });

  test("a tail or a braid is joined to the head: nothing see-through between them down to the jaw", () => {
    for (const cut of ["sweptTail", "highTail", "lowTail", "braid"] as const) for (const facing of CHIBI_FACINGS) {
      const pic = drawChibi({ ...GREEN, cut }, facing);
      for (const y of range(5, 14)) {
        const xs = range(0, SIZE - 1).filter((x) => pic.rgba[(y * SIZE + x) * 4 + 3]);
        assert.equal(xs.at(-1)! - xs[0]! + 1, xs.length, `${cut} ${facing}, row ${y}: ${xs}`);
      }
    }
  });

  test("a low tail and a braid reach past the shoulders, from every side", () => {
    for (const cut of ["lowTail", "braid"] as const) for (const facing of CHIBI_FACINGS) {
      const colors = [...HAIR.green, ...ACCENTS.crimson];
      assert.ok(columns(drawChibi({ ...GREEN, cut }, facing), 21, colors).length >= 2, `${cut} ${facing}`);
    }
  });

  test("change the chibi alone: they fight in the hair their look names", () => {
    const sky = { castShadows: (_m: AbstractMesh) => {} } as never;
    const meshes = (look: DrawnLook) => {
      const scene = new Scene(new NullEngine());
      buildPerson({ scene, sky }, 1, new TransformNode("person", scene), personBuild(look));
      return scene.meshes.map((m) => [m.name, [...m.getVerticesData("position") ?? []]]);
    };
    for (const [id, { look }] of own) {
      const { cut: _cut, ...plain } = look;
      assert.notDeepEqual(drawChibi(look, "front").rgba, drawChibi(plain, "front").rgba, id);
      assert.deepEqual(drawBattle(look, "stand", 0, "front").rgba, drawBattle(plain, "stand", 0, "front").rgba, id);
      assert.deepEqual(meshes(look), meshes(plain), id);
    }
  });
});
