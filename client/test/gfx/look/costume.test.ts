import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LOOK_OPTIONS, NPC_IDS, PLAYER_LOOK, type NpcId } from "@infinite-tower/shared";
import type { Picture } from "../../../src/gfx/look/art.js";
import { BEARD_TYPES, type Beard } from "../../../src/gfx/look/beard.js";
import { COSTUME_COLORS, GARMENTS, chibiSkin, type CostumePiece } from "../../../src/gfx/look/costume/index.js";
import { CHIBI_FACINGS, drawChibi, type DrawnLook } from "../../../src/gfx/look/look.js";
import { EYES, FIXED } from "../../../src/gfx/look/palette.js";
import { BASE, SHADOW } from "../../../src/gfx/look/pixels.js";
import { wornWear } from "../../../src/gfx/look/worn/index.js";
import { NPC_LOOKS } from "../../../src/visuals/npcs/index.js";

const PIECES = Object.keys(GARMENTS) as CostumePiece["wear"][];
const townsfolk = Object.entries(NPC_LOOKS) as [NpcId, { look: DrawnLook }][];
const hexAt = (pic: Picture, x: number, y: number) => {
  const i = (y * pic.width + x) * 4;
  return pic.rgba[i + 3] ? `#${[0, 1, 2].map((c) => pic.rgba[i + c]!.toString(16).padStart(2, "0")).join("")}` : null;
};
/** Columns of `pic` in any of `colors`, over rows `from` to `to`. */
const count = (pic: Picture, colors: Iterable<string>, from = 0, to = 31) => {
  const wanted = new Set(colors), xs: number[] = [];
  for (let y = from; y <= to; y++) for (let x = 0; x < 32; x++) if (wanted.has(hexAt(pic, x, y) ?? "")) xs.push(x);
  return xs;
};
const differ = (a: Picture, b: Picture) => {
  let n = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (hexAt(a, x, y) !== hexAt(b, x, y)) n++;
  return n;
};
/** The rows the hands hang in. */
const HANDS = [24, 26] as const;
const bareSkin = (look: DrawnLook) => { const skin = chibiSkin(look.skin); return [skin[BASE], skin[SHADOW]]; };

describe("costumes", () => {
  test("every townsperson has one", () => {
    for (const [id, { look }] of townsfolk) assert.ok(look.costume?.length, id);
    assert.equal(townsfolk.length, NPC_IDS.length);
  });

  test("no two are dressed alike, and no two are drawn alike, from any side", () => {
    assert.equal(new Set(townsfolk.map(([, { look }]) => JSON.stringify([look.outfit, look.accent, look.costume]))).size, townsfolk.length);
    for (const facing of CHIBI_FACINGS) {
      const pics = townsfolk.map(([id, { look }]) => [id, drawChibi(look, facing)] as const);
      pics.forEach(([a, pic], i) => pics.slice(i + 1).forEach(([b, other]) => {
        assert.ok(differ(pic, other) >= 40, `${a} and ${b} differ by only ${differ(pic, other)} pixels facing ${facing}`);
      }));
    }
  });

  // Long hair rightly hangs over the clothes from behind, so only what's on the head is tried under every haircut.
  const HEADWEAR = new Set<string>(["headscarf", "headband", "cooksCap", "circlet", "crown", "hairpin", "glasses"]);
  test("each piece shows from every side it can be seen from, on every body; headwear on every haircut", () => {
    for (const wear of PIECES) for (const body of LOOK_OPTIONS.body) for (const hair of HEADWEAR.has(wear) ? LOOK_OPTIONS.hair : ["short"] as const) {
      const look = { ...PLAYER_LOOK, body, hair };
      for (const facing of CHIBI_FACINGS) {
        const n = differ(drawChibi(look, facing), drawChibi({ ...look, costume: [{ wear, color: "gilt" }] }, facing));
        const hidden = wear === "glasses" && (facing === "back" || facing === "backQuarter"); // they're on the face
        assert.ok(hidden ? n === 0 : n >= 4, `${wear} on ${body}, ${hair}, facing ${facing}: ${n} pixels`);
      }
    }
  });

  test("the king's crown is gold, not a dark line", () => {
    for (const facing of CHIBI_FACINGS) {
      const pic = drawChibi(NPC_LOOKS.king.look, facing), gold = COSTUME_COLORS.gilt;
      const bright = count(pic, gold.slice(BASE), 0, 7).length, dark = count(pic, gold.slice(0, BASE), 0, 7).length;
      assert.ok(bright >= 40 && bright > dark, `${facing}: ${bright} bright, ${dark} dark`);
    }
  });

  test("bands go round the head: inside its silhouette, and lower at the sides than in the middle", () => {
    const LOOK = { ...PLAYER_LOOK, hair: "long" } as const;
    for (const wear of ["circlet", "headband"] as const) for (const facing of CHIBI_FACINGS) {
      const bare = drawChibi(LOOK, facing), pic = drawChibi({ ...LOOK, costume: [{ wear, color: "gilt" }] }, facing);
      const rows = new Map<number, number>(), first = COSTUME_COLORS.gilt[0], cloth = COSTUME_COLORS.gilt;
      for (let x = 0; x < 32; x++) for (let y = 31; y >= 0; y--) if (cloth.includes(hexAt(pic, x, y) as never)) rows.set(x, y);
      const xs = [...rows.keys()].sort((a, b) => a - b), mid = rows.get(xs[xs.length >> 1]!)!;
      for (const x of [xs[0]!, xs.at(-1)!]) {
        assert.ok(rows.get(x)! > mid, `${wear} ${facing}: column ${x}`);
        assert.equal(hexAt(pic, x, rows.get(x)!), first, `${wear} ${facing}: its end is the outline's tone`);
      }
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) assert.equal(!hexAt(pic, x, y), !hexAt(bare, x, y), `${wear} ${facing} ${x},${y}`);
    }
  });

  test("Bette's cap is pulled down over the crown, no taller than the wool cap and no wider than her hair", () => {
    for (const facing of CHIBI_FACINGS) {
      const xs = count(drawChibi(NPC_LOOKS.grocer.look, facing), COSTUME_COLORS.fleece);
      assert.equal(count(drawChibi(NPC_LOOKS.grocer.look, facing), COSTUME_COLORS.fleece, 0, 1).length, 0, facing);
      assert.ok(count(drawChibi(NPC_LOOKS.grocer.look, facing), COSTUME_COLORS.fleece, 8, 9).length >= 14, facing);
      assert.ok(Math.min(...xs) >= 7 && Math.max(...xs) <= 24, `${facing}: ${Math.min(...xs)} to ${Math.max(...xs)}`);
    }
  });

  // A pack's straps, seen from the front, go under a cloak: only the pack itself is held to this.
  // A cloak also hides part of what the far hand holds, so not every pixel is asked for.
  test("gear still goes over them", () => {
    const behind = ["back", "backQuarter", "side"] as const;
    const GEAR = [
      [{ back: "canvas-backpack" }, behind], [{ cap: "wool-cap" }, CHIBI_FACINGS], [{ cap: "feathered-hat" }, CHIBI_FACINGS],
      [{ rightHand: "sword" }, CHIBI_FACINGS], [{ leftHand: "training-bow" }, CHIBI_FACINGS],
    ] as const;
    for (const wear of PIECES) for (const [gear, facings] of GEAR) for (const facing of facings) {
      if ("cap" in gear && HEADWEAR.has(wear)) continue; // one hat at a time
      const bare = drawChibi(PLAYER_LOOK, facing, wornWear({})), geared = drawChibi(PLAYER_LOOK, facing, wornWear(gear));
      const dressed = drawChibi({ ...PLAYER_LOOK, costume: [{ wear, color: "white" }] }, facing, wornWear(gear));
      let seen = 0, kept = 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        if (hexAt(bare, x, y) === hexAt(geared, x, y)) continue;
        seen++;
        if (hexAt(geared, x, y) === hexAt(dressed, x, y)) kept++;
      }
      assert.ok(kept >= seen * 0.6, `${JSON.stringify(gear)} over ${wear} facing ${facing}: ${kept} of ${seen} pixels kept`);
    }
  });
});

describe("the chibi's hands", () => {
  test("are skin, not a line, from every side, on every body and every townsperson", () => {
    const looks: [string, DrawnLook][] = [
      ...LOOK_OPTIONS.body.flatMap((body) => LOOK_OPTIONS.skin.map((skin) => [`${body} ${skin}`, { ...PLAYER_LOOK, body, skin }] as [string, DrawnLook])),
      ...townsfolk.map(([id, { look }]) => [id, look] as [string, DrawnLook]),
    ];
    for (const [name, look] of looks) for (const facing of CHIBI_FACINGS) {
      const xs = count(drawChibi(look, facing), bareSkin(look), ...HANDS);
      if (facing === "front") {
        assert.ok(xs.filter((x) => x < 16).length >= 2 && xs.filter((x) => x >= 16).length >= 2, `${name}: ${xs}`);
      } else assert.ok(xs.length >= 2, `${name} facing ${facing}: ${xs.length} pixels of skin`);
    }
  });
});

describe("the chibi's face", () => {
  const LOOK = { ...PLAYER_LOOK, eyeColor: "violet", skin: "porcelain" } as const;

  test("looks straight ahead: every eye type is its own mirror image from the front", () => {
    for (const eyes of LOOK_OPTIONS.eyes) {
      const pic = drawChibi({ ...LOOK, eyes }, "front");
      for (const color of [FIXED.white[4], EYES.violet[0], EYES.violet[3]]) {
        const xs = count(pic, [color], 12, 14);
        assert.deepEqual(xs.map((x) => 31 - x).sort((a, b) => a - b), [...xs].sort((a, b) => a - b), `${eyes} ${color}`);
      }
      for (const x of count(pic, [FIXED.white[4]], 12, 14)) assert.ok(x === 12 || x === 19, `${eyes}: the glint is at ${x}`);
    }
  });

  test("from the side, skin shows in front of the eye", () => {
    for (const eyes of LOOK_OPTIONS.eyes) {
      const pic = drawChibi({ ...LOOK, eyes }, "side"), first = Math.min(...count(pic, EYES.violet, 12, 14));
      assert.ok(bareSkin(LOOK).includes(hexAt(pic, first - 1, 14) as never), eyes);
    }
  });

  test("no mouth has dark corners, which read as fangs", () => {
    for (const mouth of LOOK_OPTIONS.mouth) for (const facing of ["front", "frontQuarter", "side"] as const) {
      const dark = count(drawChibi({ ...LOOK, mouth }, facing), [FIXED.mouth[1]], 15, 17);
      assert.ok(dark.length <= 1, `${mouth} ${facing}: ${dark}`);
    }
  });

  test("a short beard keeps the face's outline", () => {
    for (const beard of ["short", "shortFair"] as const) for (const face of LOOK_OPTIONS.face) for (const facing of CHIBI_FACINGS) {
      const bare = drawChibi({ ...LOOK, face }, facing), pic = drawChibi({ ...LOOK, face, beard }, facing);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) assert.equal(!hexAt(pic, x, y), !hexAt(bare, x, y), `${face} ${facing} ${x},${y}`);
    }
  });

  test("a mouth shows, by itself and past a beard", () => {
    const beards: (Beard | undefined)[] = [undefined, ...Object.keys(BEARD_TYPES) as Beard[]];
    for (const beard of beards) for (const facing of ["front", "frontQuarter", "side"] as const) {
      const pic = drawChibi({ ...LOOK, mouth: "smile", ...(beard && { beard }) }, facing);
      assert.ok(count(pic, [FIXED.mouth[BASE]], 15, 17).length >= 1, `${beard} ${facing}`);
    }
  });
});
