import type { SkillElement, Vec3 } from "@infinite-tower/shared";
import type { Cards, HeldCard } from "./cards.js";
import { fanOut } from "./motion.js";
import type { CardBurst, Rgb } from "./recipes.js";
import { fxNow } from "./tier.js";

/**
 * Skills' extras past the low tier: a pool of the element's light on the floor under each skill, a wake behind a
 * bolt, a hit that suits the element, and a chant that gathers light into the caster. Clean shapes, no smoke.
 */
export type Look = SkillElement | "none";

/** Each element's light (above 1 blooms) and whether its pool is a shadow rather than light. */
export const ELEMENT_LIGHT: Record<Look, { colour: Rgb; shadow?: boolean }> = {
  fire: { colour: [2, 0.75, 0.2] },
  water: { colour: [0.35, 0.95, 2] },
  earth: { colour: [1, 0.6, 0.28] },
  air: { colour: [0.9, 1.8, 1.55] },
  lightning: { colour: [1.7, 1.55, 0.5] },
  light: { colour: [2, 1.75, 0.95] },
  darkness: { colour: [0.12, 0.04, 0.2], shadow: true },
  none: { colour: [1.15, 0.95, 2] },
};

/** How each element's hit lands, beyond the skill kit's own burst (skills.ts). */
export const ELEMENT_HITS: Record<Look, CardBurst[]> = {
  fire: [
    { shape: "star", colour: [2.4, 1, 0.25], fromM: 0.35, toM: 0.7, lifeS: 0.1, count: 1 },
    { shape: "flame", colour: [1.25, 0.32, 0.04], fromM: 0.2, toM: 0.34, lifeS: 0.42, count: 6, speedMps: 1.3, gravityMps2: 3 },
    { shape: "flame", colour: [1.05, 0.2, 0.03], fromM: 0.12, toM: 0.2, lifeS: 0.6, count: 6, speedMps: 2.1, gravityMps2: 2.5 },
    { shape: "dot", colour: [2.2, 0.8, 0.15], fromM: 0.1, toM: 0.03, lifeS: 0.7, count: 8, speedMps: 2.2, gravityMps2: 2.5 },
  ],
  water: [
    { shape: "ring", colour: [0.5, 1.1, 2], fromM: 0.2, toM: 1.3, lifeS: 0.45, count: 1, flat: true },
    { shape: "dot", colour: [0.6, 1.1, 1.9], fromM: 0.08, toM: 0.05, lifeS: 0.55, count: 10, speedMps: 3, gravityMps2: -9 },
  ],
  earth: [
    { shape: "shard", colour: [0.55, 0.4, 0.26], fromM: 0.16, toM: 0.1, lifeS: 0.7, count: 8, matte: true, speedMps: 3.5, gravityMps2: -10 },
    { shape: "dot", colour: [0.55, 0.47, 0.36], fromM: 0.3, toM: 0.7, lifeS: 0.6, count: 4, matte: true, speedMps: 0.8, gravityMps2: 0.3 },
  ],
  air: [
    { shape: "ring", colour: [0.9, 1.8, 1.6], fromM: 0.2, toM: 1.4, lifeS: 0.3, count: 1 },
    { shape: "ring", colour: [0.7, 1.4, 1.3], fromM: 0.1, toM: 0.9, lifeS: 0.4, count: 1 },
  ],
  lightning: [
    { shape: "star", colour: [2.2, 2, 0.9], fromM: 0.6, toM: 1.3, lifeS: 0.1, count: 1 },
    { shape: "streak", colour: [1.6, 1.5, 2.4], fromM: 0.35, toM: 0.5, lifeS: 0.12, count: 3, stretch: 4, speedMps: 0.5 },
  ],
  light: [
    { shape: "star", colour: [2.4, 2.1, 1.2], fromM: 0.5, toM: 1.5, lifeS: 0.22, count: 1 },
    { shape: "ring", colour: [2.2, 1.9, 1.1], fromM: 0.2, toM: 1.2, lifeS: 0.35, count: 1 },
  ],
  darkness: [
    { shape: "dot", colour: [0.1, 0.02, 0.16], fromM: 1.3, toM: 0.1, lifeS: 0.35, count: 1, matte: true },
    { shape: "ring", colour: [0.7, 0.2, 1.2], fromM: 1.2, toM: 0.2, lifeS: 0.35, count: 1 },
  ],
  none: [{ shape: "star", colour: [1.3, 1.1, 2.2], fromM: 0.4, toM: 0.9, lifeS: 0.14, count: 1 }],
};

/** A bolt leaves a dot this often (s), each living this long. */
export const WAKE = { everyS: 0.025, lifeS: 0.28 };
/** The chant draws a mote in this often (s), from this far out (m), each taking this long to arrive. */
export const GATHER = { everyS: 0.05, fromM: 0.8, lifeS: 0.5, sizeM: 0.05 };

export interface SkillFx {
  /** A light pool on the floor, kept until dropped; null when the tier draws none. */
  pool(look: Look): HeldCard | null;
  wake(look: Look, at: Vec3, sizeM: number): void;
  hit(look: Look, at: Vec3, floorY: number): void;
  /** A mote homing in on `to` from all round. */
  gather(look: Look, to: Vec3): void;
}

export function createSkillFx(cards: Cards, rand: () => number): SkillFx {
  const burst = (b: CardBurst, at: Vec3, floorY: number) => {
    const flying = b.speedMps !== undefined, dirs = flying ? fanOut(b.count, rand, null) : [];
    for (let i = 0; i < b.count; i++) {
      const d = dirs[i], v = (b.speedMps ?? 0) * (0.6 + 0.4 * rand());
      cards.spawn({
        shape: b.shape, colour: b.colour, matte: b.matte, flat: b.flat, onTop: !b.matte && !b.flat,
        at: b.flat ? { x: at.x, y: floorY + 0.05, z: at.z } : at, fromM: b.fromM, toM: b.toM, lifeS: b.lifeS,
        vel: d && { x: d.x * v, y: d.y * v, z: d.z * v }, gravityMps2: b.gravityMps2, stretch: b.stretch,
        along: d, spin: b.shape === "flame" ? (rand() - 0.5) * 0.8 : rand() * Math.PI, floorY: flying ? floorY + 0.02 : null, alpha: b.matte ? 1 : fxNow().flashShare,
      });
    }
  };
  return {
    pool(look) {
      if (!fxNow().skillGlow) return null;
      const { colour, shadow } = ELEMENT_LIGHT[look];
      return cards.hold({ shape: "dot", colour: shadow ? colour : [colour[0] * 0.5, colour[1] * 0.5, colour[2] * 0.5], flat: true, matte: shadow });
    },
    wake(look, at, sizeM) {
      if (!fxNow().skillGlow) return;
      const { colour, shadow } = ELEMENT_LIGHT[look];
      cards.spawn({ shape: "dot", colour, matte: shadow, at, fromM: sizeM, toM: sizeM * 0.2, lifeS: WAKE.lifeS, alpha: shadow ? 0.8 : 0.9 });
    },
    hit(look, at, floorY) {
      if (!fxNow().contact) return;
      for (const b of ELEMENT_HITS[look]) burst(b, at, floorY);
    },
    gather(look, to) {
      if (!fxNow().skillGlow) return;
      const a = rand() * Math.PI * 2, up = (rand() - 0.3) * 0.8, { colour, shadow } = ELEMENT_LIGHT[look];
      const from = { x: to.x + Math.cos(a) * GATHER.fromM, y: to.y + up, z: to.z + Math.sin(a) * GATHER.fromM };
      cards.spawn({
        shape: "dot", colour: shadow ? [0.75, 0.3, 1.3] : colour, at: from, home: to, fromM: GATHER.sizeM * 0.5,
        toM: GATHER.sizeM * 1.4, lifeS: GATHER.lifeS, vel: { x: -Math.sin(a) * 0.5, y: 0, z: Math.cos(a) * 0.5 },
      });
    },
  };
}
