/**
 * What a blow knocks loose from the body it lands on, in the body's own colour (bodies.ts): fur puffs and tufts, scale
 * chips, splinters, slime splashing, stone chipping in dust, and on metal more sparks instead. Flesh and cloth:
 * nothing more than the cut.
 */
import type { Material } from "../../../fight/bodies.js";
import type { CardBurst, Rgb, SparkBurst } from "./recipes.js";

export interface Bits { cards: CardBurst[]; sparks: SparkBurst | null }

const METAL_SPARK: Rgb = [2.4, 2.2, 1.8];

export function bitsFor(material: Material, body: Rgb, heavy: boolean): Bits {
  // A shade lighter than the body and big enough to see flying off it, lit as it is.
  const colour: Rgb = [body[0] * 1.45 + 0.08, body[1] * 1.45 + 0.08, body[2] * 1.45 + 0.08];
  const n = (count: number) => Math.round(count * (heavy ? 1.6 : 1)), v = heavy ? 1.25 : 1;
  switch (material) {
    case "fur": return {
      cards: [
        { shape: "puff", colour, fromM: 0.12, toM: 0.24, lifeS: 0.38, count: n(3), matte: true, speedMps: 1.4 * v, gravityMps2: -1.5 },
        { shape: "dot", colour, fromM: 0.08, toM: 0.04, lifeS: 0.42, count: n(6), matte: true, speedMps: 3 * v, gravityMps2: -6 },
      ],
      sparks: null,
    };
    case "scales": return {
      cards: [{ shape: "shard", colour, fromM: 0.11, toM: 0.05, lifeS: 0.4, count: n(5), matte: true, speedMps: 3.4 * v, gravityMps2: -9 }],
      sparks: null,
    };
    case "wood": return {
      cards: [{ shape: "shard", colour, fromM: 0.15, toM: 0.08, lifeS: 0.5, count: n(6), matte: true, speedMps: 3 * v, gravityMps2: -9 }],
      sparks: null,
    };
    case "slime": return {
      cards: [
        { shape: "dot", colour, fromM: 0.12, toM: 0.05, lifeS: 0.45, count: n(8), matte: true, speedMps: 3 * v, gravityMps2: -9 },
        { shape: "puff", colour, fromM: 0.12, toM: 0.22, lifeS: 0.3, count: 1, matte: true },
      ],
      sparks: null,
    };
    case "stone": return {
      cards: [
        { shape: "shard", colour, fromM: 0.13, toM: 0.07, lifeS: 0.45, count: n(6), matte: true, speedMps: 3.2 * v, gravityMps2: -9 },
        { shape: "puff", colour, fromM: 0.16, toM: 0.36, lifeS: 0.5, count: n(2), matte: true, speedMps: 0.8 * v, gravityMps2: 0.4 },
      ],
      sparks: { count: n(5), colour: METAL_SPARK, speedMps: 4.5 * v, spreadRad: 0.7, lifeS: 0.16 },
    };
    case "metal": return { cards: [], sparks: { count: n(14), colour: METAL_SPARK, speedMps: 6 * v, spreadRad: 0.9, lifeS: 0.22 } };
    case "flesh": return { cards: [], sparks: null };
  }
}
