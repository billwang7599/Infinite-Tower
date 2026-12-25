/**
 * Hair styles. Portrait hair is traced from Stable Diffusion pictures (base.ts): the front over the head, the back
 * (what lies outside the base's outline) behind the body, and the shadow it casts on the forehead. Chibi hair is
 * hand-drawn grids, a file per cut (chibi.ts); the battle sprite's is drawn from shapes (back.ts, battle-front.ts).
 */
import type { Art } from "../art.js";
import { TRACED } from "../base.js";
import { gridMask } from "../pixels.js";
import { BACK_HAIR, drawHairFromBehind } from "./back.js";
import { BATTLE_FRONT_HAIR, drawBattleBehindHead, drawBattleFront } from "./battle-front.js";
import { BOB } from "./bob.js";
import { hairPiece, type ChibiCut } from "./chibi.js";
import { LONG } from "./long.js";
import { PONYTAIL } from "./ponytail.js";
import { SHORT } from "./short.js";

const CHIBI_HAIR = { short: SHORT, bob: BOB, long: LONG, ponytail: PONYTAIL } as const satisfies Record<string, ChibiCut>;

type Style = keyof typeof CHIBI_HAIR & keyof typeof BACK_HAIR & keyof typeof BATTLE_FRONT_HAIR;

function hair(style: Style & keyof typeof TRACED.hair): Art {
  const { front, back, shade } = TRACED.hair[style];
  const chibi = CHIBI_HAIR[style], fromBehind = BACK_HAIR[style], fromFront = BATTLE_FRONT_HAIR[style];
  return {
    portrait: {
      hairBack: (pen) => pen.traced(back),
      hair: (pen) => {
        pen.castShadow(gridMask(shade.x, shade.y, shade.rows), "skin");
        pen.traced(front);
      },
    },
    chibi: {
      front: hairPiece(chibi.front),
      frontQuarter: hairPiece(chibi.frontQuarter),
      side: hairPiece(chibi.side),
      backQuarter: hairPiece(chibi.backQuarter),
      back: hairPiece(chibi.back),
    },
    battle: {
      back: { hair: (pen, { head }) => drawHairFromBehind(pen, fromBehind, head) },
      front: {
        hairBack: (pen, { head }) => drawBattleBehindHead(pen, fromFront, head),
        hair: (pen, { head }) => drawBattleFront(pen, fromFront, head),
      },
    },
  };
}

// Where a style sits inside the bald head, its picture shows background. The cut is the base's (drawn on its head
// layer), since a part stacked over another can't make it see-through again.
const crownCut = (style: keyof typeof TRACED.hair): Art => {
  const { cut } = TRACED.hair[style];
  return { portrait: { head: (pen) => pen.erase(gridMask(cut.x, cut.y, cut.rows)) } };
};

export const CROWN_CUTS = {
  short: crownCut("short"), bob: crownCut("bob"), long: crownCut("long"), ponytail: crownCut("ponytail"),
} as const satisfies Record<Style, Art>;

export const HAIR_STYLES = {
  short: hair("short"),
  bob: hair("bob"),
  long: hair("long"),
  ponytail: hair("ponytail"),
} as const satisfies Record<string, Art>;
