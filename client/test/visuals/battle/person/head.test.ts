import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { PLAYER_LOOK, LOOK_OPTIONS } from "@infinite-tower/shared";
import { HAIR, SKIN, EYES } from "../../../../src/gfx/look/palette.js";
import { BASE, DEEP, LIGHT } from "../../../../src/gfx/look/pixels.js";
import { FACE, faceTexels, HAIR_STYLES, HAIR_TEXELS, hairShellGeometry, hairTexels } from "../../../../src/visuals/battle/person/head.js";

const at = (pic: { width: number; rgba: Uint8ClampedArray }, x: number, y: number) => {
  const i = (y * pic.width + x) * 4;
  return `#${[0, 1, 2].map((c) => pic.rgba[i + c]!.toString(16).padStart(2, "0")).join("")}`;
};
const colours = (pic: { width: number; height: number; rgba: Uint8ClampedArray }) => {
  const all = new Set<string>();
  for (let y = 0; y < pic.height; y++) for (let x = 0; x < pic.width; x++) all.add(at(pic, x, y));
  return all;
};

describe("the 3D head's face", () => {
  test("is the chibi's face on skin: its edges are bare skin for the sides and back of the head", () => {
    const face = faceTexels(PLAYER_LOOK), skin = SKIN[PLAYER_LOOK.skin][BASE];
    assert.equal(face.width, FACE.size * 4);
    for (let i = 0; i < face.width; i++) {
      for (const [x, y] of [[0, i], [face.width - 1, i], [i, 0], [i, face.width - 1]] as const) {
        assert.equal(at(face, x, y), skin);
      }
    }
  });

  test("carries the creator's choices: eye colour, eye type, mouth, skin", () => {
    const face = faceTexels({ ...PLAYER_LOOK, eyeColor: "red" });
    // Softened, so an iris tone shows as itself or within a few steps of it.
    const near = (c: string, d: string) => [1, 3, 5].every((i) => Math.abs(parseInt(c.slice(i, i + 2), 16) - parseInt(d.slice(i, i + 2), 16)) <= 12);
    assert.ok([...colours(face)].some((c) => (EYES.red as readonly string[]).some((r) => near(c, r))), "red irises");
    const kinds = (part: "eyes" | "mouth") => new Set(LOOK_OPTIONS[part].map((o) =>
      Buffer.from(faceTexels({ ...PLAYER_LOOK, [part]: o }).rgba).toString("base64")));
    assert.equal(kinds("eyes").size, LOOK_OPTIONS.eyes.length);
    assert.equal(kinds("mouth").size, LOOK_OPTIONS.mouth.length);
    assert.equal(at(faceTexels({ ...PLAYER_LOOK, skin: "dark" }), 0, 0), SKIN.dark[BASE]);
  });
});

describe("hair's tones", () => {
  test("are the hair's own: one band of shine near the crown, its base, its shade and darkest toward the ends", () => {
    const pic = hairTexels(HAIR.silver), tones = colours(pic);
    assert.equal(pic.width * pic.height, HAIR_TEXELS.width * HAIR_TEXELS.height);
    for (const tone of [DEEP, BASE, LIGHT] as const) assert.ok(tones.has(HAIR.silver[tone]), `tone ${tone}`);
    for (const c of tones) assert.ok((HAIR.silver as readonly string[]).includes(c), c);
    assert.equal(at(pic, 0, pic.height - 1), HAIR.silver[DEEP]);
  });

  test("have no strand stripes: every row is one tone across", () => {
    const pic = hairTexels(HAIR.brown);
    for (let y = 0; y < pic.height; y++) {
      for (let x = 1; x < pic.width; x++) assert.equal(at(pic, x, y), at(pic, 0, y));
    }
  });
});

describe("the hair shell", () => {
  test("is shaded by height alone: v runs from the crown down, as on the unit head", () => {
    for (const [name, style] of Object.entries(HAIR_STYLES)) {
      const { positions, uvs } = hairShellGeometry(style);
      const ys = Array.from({ length: positions.length / 3 }, (_, v) => positions[v * 3 + 1]!);
      const top = ys.indexOf(Math.max(...ys)), low = ys.indexOf(Math.min(...ys));
      assert.ok(uvs[top * 2 + 1]! < uvs[low * 2 + 1]!, name);
      for (let v = 0; v < uvs.length / 2; v++) assert.ok(uvs[v * 2]! >= 0 && uvs[v * 2]! <= 1, `${name} u ${uvs[v * 2]}`);
    }
  });
});
