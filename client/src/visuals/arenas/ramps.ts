import { Color3 } from "@babylonjs/core/Maths/math.color.js";

/**
 * Every colour the arenas use, as the style sheet's ramps (light / mid / shade, sRGB, before lighting). The arenas'
 * Blender models (art-lab/blender/arena_scenery.py) read this file too and bake these into their vertex colours, so a
 * change here needs that script run again. Keep one entry a line, written exactly `name: ["#…", "#…", "#…"],`.
 */
export const RAMPS = {
  wildStone: ["#b9b3a4", "#969183", "#6c6b6a"],
  paleStone: ["#d8ccb4", "#bfb199", "#978b7d"],
  grass: ["#93b85c", "#6d9a4b", "#477347"],
  leaves: ["#9cc05a", "#70a04a", "#467646"],
  pine: ["#6a9a62", "#4a7a55", "#335a4b"],
  autumn: ["#e0bb5c", "#c5943f", "#936636"],
  earth: ["#c4a27a", "#a6835e", "#7d6250"],
  wood: ["#b48860", "#8d6545", "#644736"],
  timber: ["#6d5f59", "#4d4444", "#37333a"],
  water: ["#7cc0bd", "#3f93a3", "#265f80"],
  clothRed: ["#bd4f4a", "#96343c", "#682735"],
  gold: ["#e6c06c", "#c4953f", "#8d672f"],
  // The mire's: no style ramp fits a bog's peat, its moss or its dead grey wood, so three of its own, taken from earth,
  // grass and timber toward the gloam's grey-green.
  peat: ["#8a7a5e", "#6e604b", "#4f463b"],
  moss: ["#8fa35a", "#6b8048", "#4a5e3c"],
  deadwood: ["#9a8f80", "#776d63", "#544d4a"],
  // The mire's mushrooms glow: drawn unlit, so these are their light, not a surface's.
  // The clearing's meadow: the style's grass, calmed toward moss, so it doesn't glare at night under the meadow's moon.
  meadow: ["#98a76a", "#738651", "#536648"],
  // The quarry's cut stone: warm sandstone between the style's pale and wild stone, quiet (never orange or olive), so
  // the Quarry Warden's cool slate (toon/palette.ts) stands off it by warmth as well as by light. Its hue sits near 28°:
  // a yellower beige darkens to khaki under the dust mood's noon (warmFloors.test.ts).
  quarryStone: ["#ddc5b1", "#bea690", "#8f7d6c"],
  bogGlow: ["#9cffd8", "#5fd4b0", "#2f6e5e"],
} as const satisfies Record<string, readonly [string, string, string]>;

export type RampName = keyof typeof RAMPS;
export type Tone = 0 | 1 | 2;

/** A ramp's tone (0 light, 1 mid, 2 shade), or `t` from 0 (light) to 2 (shade) between them. */
export function tone(name: RampName, t: number): Color3 {
  const ramp = RAMPS[name], at = Math.min(2, Math.max(0, t)), i = Math.min(1, Math.floor(at));
  return Color3.Lerp(Color3.FromHexString(ramp[i]!), Color3.FromHexString(ramp[i + 1]!), at - i);
}

/** A ramp tone as `#rrggbb`, for canvas painting. */
export const toneHex = (name: RampName, t: number): string => tone(name, t).toHexString();
