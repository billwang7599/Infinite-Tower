import {
  BASE_STATS, strikeDamage, wayStepsAfter, WEAPONS, windupTime, type AttackKind, type SwingData, type Way,
} from "@infinite-tower/shared";

export function swingAt(attack: AttackKind, way: Way, step: number, aimYaw = 0): SwingData {
  const sword = WEAPONS.sword, windup = windupTime(sword, attack, "opening");
  return {
    attack, way, dir: { x: Math.sin(aimYaw), z: Math.cos(aimYaw) }, step,
    ...wayStepsAfter(sword, attack, windup, BASE_STATS.strength),
    damage: strikeDamage(sword, attack, 1, BASE_STATS), poiseDamage: sword.strikes[attack].poiseDamage,
    whiffed: false, hand: "rightHand", move: null, charge: 0, danger: false,
  };
}

export const waySwingAt = (way: Way, step: number): SwingData => swingAt("light", way, step);

export function swingSteps(attack: AttackKind, way: Way, aimYaw = 0): SwingData[] {
  const out = [swingAt(attack, way, 0, aimYaw)];
  while (out.length < out[0]!.endAt) out.push(swingAt(attack, way, out.length, aimYaw));
  return out;
}
