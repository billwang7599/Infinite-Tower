import type { EnemyState } from "@infinite-tower/shared";
import { carry, heldAt, type HeldSample } from "../../battle/clips/heldClip.js";
import type { KoboldPose } from "./pose.js";

const sum = (s: HeldSample, axis: "x" | "y" | "z", ...names: ("hips" | "spine" | "chest")[]): number =>
  names.reduce((total, name) => total + (s.joints[name]?.[axis] ?? 0), 0);

/**
 * Adds a held clip's moment (`k` of it, made on the person's skeleton) to a kobold's pose, as a swing clip is put on
 * one (clip.ts): its hips' turn, the whole spine's turn and bend on its chest, the root's lean and roll on the whole
 * body; and its carry on the sword, and on the other hand when that holds something or helps hold the guard (a
 * raised shield alone, in a block).
 */
export function koboldFromHeld(p: KoboldPose, s: HeldSample, k: number, offHeld: boolean, shield = false): void {
  p.hipTwist += sum(s, "y", "hips") * k;
  p.twist += sum(s, "y", "hips", "spine", "chest") * k;
  p.bend += sum(s, "x", "spine", "chest") * k;
  p.lean += (s.joints.root?.x ?? 0) * k;
  p.roll += (s.joints.root?.z ?? 0) * k;
  const moved = carry({ hand: p.hand, blade: p.blade, edge: p.edge, offHand: offHeld ? p.offHand : null, off: p.off },
    s, k, shield);
  p.hand = moved.hand;
  p.blade = moved.blade;
  p.edge = moved.edge ?? p.edge;
  if (moved.offHand) p.offHand = moved.offHand;
  p.off = moved.off;
}

export interface KoboldHolding {
  state: EnemyState;
  /** Seconds in its state, and the share of its duration. */
  t: number;
  k: number;
  /** How far its guard is raised (0 to 1), how long it's been held up (s) and how long it takes to raise (s). */
  guard: number;
  shield: boolean;
  guardTime: number;
  guardShiftTime: number;
  onGrip: number;
  reaction: HeldSample | null;
}

/**
 * A kobold's held and interrupted motions from their clips, on its pose: a stagger over its duration, a daze while
 * stunned (these take over its lean and roll), its held block as far as the guard is up, and any reaction on top.
 * Clips off (`?motion=code`), only a reaction can be playing, and none starts then.
 */
export function koboldHeld(p: KoboldPose, o: KoboldHolding): void {
  const offHeld = !!p.off || o.guard > 0 || o.onGrip > 0;
  const reel = o.state === "staggered" ? heldAt("stagger", { share: o.k })
    : o.state === "stunned" ? heldAt("daze", { t: o.t }) : null;
  if (reel) {
    p.lean = p.roll = 0;
    koboldFromHeld(p, reel, 1, offHeld);
  }
  const block = o.guard > 0 && !reel ? heldAt("block", { t: o.guardTime, inTime: o.guardShiftTime }) : null;
  if (block) koboldFromHeld(p, block, o.guard, offHeld, o.shield);
  if (o.reaction && o.state !== "dead") koboldFromHeld(p, o.reaction, 1, offHeld);
}
