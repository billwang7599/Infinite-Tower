/**
 * Body types. Everyone shares the head (head.ts) so hair and faces fit everyone; below it, each body type is a
 * `Frame` (art.ts) with the same named shapes and landmarks. Gear is drawn against the frame, never against
 * fixed pixels, so one piece of gear fits every body type.
 * Every body type is athletic: shoulders well wider than the neck, sloping down into rounded deltoids. They
 * differ in how much: skinny is lean, wide is built. None of them is heavy.
 * Portrait: head and shoulders, turned three-quarters to our left like the head, so the near shoulder (right)
 * reaches further from the neck than the far one. The picture cuts off across the chest. Each body type's is traced
 * from a Stable Diffusion picture (base.ts), bodysuit and all.
 * Chibi: 32x32, in each way it faces (chibi-body.ts).
 * Battle: the whole body from behind and from the front, in each pose (battle.ts).
 */
import type { Art, BattleFacing, BattleFrame, Draw, Frame, Frames, Piece } from "./art.js";
import { ink } from "./art.js";
import { TRACED, TRACED_INKS, type Traced } from "./base.js";
import { battleFrames, type BattleBuild, type BattleFrames } from "./battle.js";
import { chibiFrames } from "./chibi-body.js";
import { BASE, SHADOW, farSide, gridMask, union, type Mask, type Point } from "./pixels.js";

const tracedMask = ({ x, y, rows }: Traced, material: string): Mask =>
  gridMask(x, y, rows.map((row) => [...row].map((c) => (TRACED_INKS[c]?.[0] === material ? c : ".")).join("")));

const columnsOf = (mask: Mask, y: number) => Array.from({ length: 64 }, (_, x) => x).filter((x) => mask(x, y));

// The bodysuit is the torso, the bare skin beside it the arms.
function portraitFrame(body: Traced): Frame {
  const cloth = tracedMask(body, "cloth"), skin = tracedMask(body, "skin");
  let collarY = body.y;
  while (columnsOf(cloth, collarY).length < 20) collarY++;
  const chest = columnsOf(cloth, collarY + 10);
  const middle = Math.round((chest[0]! + chest[chest.length - 1]!) / 2);
  const arms: Mask = (x, y) => y >= collarY - 2 && skin(x, y);
  const topMiddle = (side: (x: number) => boolean): Point => {
    for (let y = collarY - 2; ; y++) {
      const xs = columnsOf(arms, y).filter(side);
      if (xs.length) return [Math.round((xs[0]! + xs[xs.length - 1]!) / 2), y];
    }
  };
  return {
    neck: (x, y) => y < collarY && cloth(x, y),
    torso: (x, y) => y >= collarY && cloth(x, y),
    arms,
    legs: () => false,
    middle, collarY, chestY: collarY + 14, armpitY: collarY + 7, waistY: 90,
    shoulders: [topMiddle((x) => x < middle), topMiddle((x) => x > middle)],
  };
}

export const BATTLE_BUILDS = {
  skinny: { shoulder: 7, waist: 4.9, hip: 5.5, arm: 3.4, neck: 1.6 },
  medium: { shoulder: 7.9, waist: 5.4, hip: 6, arm: 3.9, neck: 2.6 },
  wide: { shoulder: 9, waist: 6.2, hip: 6.6, arm: 4.6, neck: 2.6 },
} as const satisfies Record<string, BattleBuild>;

/** Body types. Looks only: they change nothing in play. */
export const BODY_TYPES = {
  skinny: {
    portrait: portraitFrame(TRACED.body.skinny),
    chibi: chibiFrames({ shoulders: 5, waist: 2.6, arm: 2 }),
    battle: battleFrames(BATTLE_BUILDS.skinny),
  },
  medium: {
    portrait: portraitFrame(TRACED.body.medium),
    chibi: chibiFrames({ shoulders: 5.6, waist: 2.6, arm: 2.4 }),
    battle: battleFrames(BATTLE_BUILDS.medium),
  },
  wide: {
    portrait: portraitFrame(TRACED.body.wide),
    chibi: chibiFrames({ shoulders: 6.4, waist: 3, arm: 3 }),
    battle: battleFrames(BATTLE_BUILDS.wide),
  },
} as const satisfies Record<string, Omit<Frames, "battle"> & { battle: Record<BattleFacing, BattleFrames> }>;

const skin = ink("skin", BASE);

const CHIBI: Piece = {
  body: (pen, frame) => {
    pen.fill(frame.neck, skin);
    pen.fill(frame.torso, skin);
    pen.fill(frame.legs, skin);
    pen.shade(farSide(frame.torso, 1), SHADOW);
  },
  arms: (pen, frame) => {
    pen.fill(frame.arms, skin);
    pen.shade(farSide(frame.arms, 1), SHADOW);
  },
};

const BATTLE_ARMS: Draw<BattleFrame> = (pen, { arms, hands }) => {
  const limbs = union(arms, hands);
  pen.fill(limbs, skin);
  pen.shade(farSide(limbs, 1), SHADOW);
};

const CHIBI_FROM_BEHIND: Piece = {
  body: (pen, { neck, torso, legs }) => {
    pen.fill(neck, ink("skin", SHADOW)); // in the hair's shadow
    pen.fill(torso, skin);
    pen.fill(legs, skin);
  },
  arms: CHIBI.arms,
};

/** The skin below the head, in whatever body type's frame it's drawn in. Mostly under clothes. */
const BODY: Art = {
  chibi: {
    front: CHIBI,
    frontQuarter: CHIBI,
    side: CHIBI,
    backQuarter: CHIBI_FROM_BEHIND,
    back: CHIBI_FROM_BEHIND,
  },
  battle: {
    back: {
      body: (pen, { neck, torso, legs }) => {
        pen.fill(neck, ink("skin", SHADOW)); // in the hair's shadow
        pen.fill(torso, skin);
        pen.fill(legs, skin);
      },
      arms: BATTLE_ARMS,
    },
    front: {
      body: (pen, { neck, torso, legs }) => {
        pen.fill(union(neck, torso, legs), skin);
      },
      arms: BATTLE_ARMS,
    },
  },
};

const portraitBody = (body: Traced): Piece => ({ body: (pen) => pen.traced(body) });

export const BODIES = {
  skinny: { ...BODY, portrait: portraitBody(TRACED.body.skinny) },
  medium: { ...BODY, portrait: portraitBody(TRACED.body.medium) },
  wide: { ...BODY, portrait: portraitBody(TRACED.body.wide) },
} as const satisfies Record<keyof typeof BODY_TYPES, Art>;
