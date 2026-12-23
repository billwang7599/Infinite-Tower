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
    assert.equal(face.width, FACE.size);
    for (let i = 0; i < FACE.size; i++) {
      for (const [x, y] of [[0, i], [FACE.size - 1, i], [i, 0], [i, FACE.size - 1]] as const) {
        assert.equal(at(face, x, y), skin);
      }
    }
  });

  test("carries the creator's choices: eye colour, eye type, mouth, skin", () => {
    const face = faceTexels({ ...PLAYER_LOOK, eyeColor: "red" });
    assert.ok([...colours(face)].some((c) => (EYES.red as readonly string[]).includes(c)), "red irises");
    const kinds = (part: "eyes" | "mouth") => new Set(LOOK_OPTIONS[part].map((o) =>
      Buffer.from(faceTexels({ ...PLAYER_LOOK, [part]: o }).rgba).toString("base64")));
    assert.equal(kinds("eyes").size, LOOK_OPTIONS.eyes.length);
    assert.equal(kinds("mouth").size, LOOK_OPTIONS.mouth.length);
    assert.equal(at(faceTexels({ ...PLAYER_LOOK, skin: "dark" }), 0, 0), SKIN.dark[BASE]);
  });
});

describe("hair's strands", () => {
  test("are the hair's own tones, a dark strand line and a shine, so light hair isn't one flat block", () => {
    const pic = hairTexels(HAIR.silver), tones = colours(pic);
    assert.equal(pic.width * pic.height, HAIR_TEXELS.width * HAIR_TEXELS.height);
    for (const tone of [DEEP, BASE, LIGHT] as const) assert.ok(tones.has(HAIR.silver[tone]), `tone ${tone}`);
    for (const c of tones) assert.ok((HAIR.silver as readonly string[]).includes(c), c);
  });
});

describe("the hair shell's stripes", () => {
  // A triangle whose u spans the wrap squeezes every stripe repeat into one thin column: the fine hatching seen on
  // the back of the head in fights.
  test("no triangle of any style spans more than one stripe repeat", () => {
    for (const [name, style] of Object.entries(HAIR_STYLES)) {
      const { indices, uvs } = hairShellGeometry(style);
      for (let i = 0; i < indices.length; i += 3) {
        const us = [0, 1, 2].map((k) => uvs[indices[i + k]! * 2]!);
        assert.ok(Math.max(...us) - Math.min(...us) < 1, `${name}: triangle ${i / 3} spans ${us.join(", ")}`);
      }
    }
  });

  test("the stripes lie where they did: u is six repeats round the head from the back", () => {
    const { positions, uvs } = hairShellGeometry(HAIR_STYLES[PLAYER_LOOK.hair]);
    for (let v = 0; v < positions.length / 3; v++) {
      const x = positions[v * 3]!, z = positions[v * 3 + 2]!;
      if (Math.hypot(x, z) < 1e-4) continue;
      const want = (Math.atan2(x, z) / (2 * Math.PI) + 0.5) * 6, got = uvs[v * 2]!;
      const off = (((want - got) % 6) + 6) % 6;
      assert.ok(Math.min(off, 6 - off) < 0.05, `vertex ${v}: u ${got} vs ${want}`);
    }
  });
});
