import type { Rgb } from "../toon/tone.js";
import { nameMark } from "../toon/marks.js";

/** One linear channel back to sRGB, exactly as Blender wrote it. */
const toSrgb = (c: number): number => {
  const x = Math.min(1, Math.max(0, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
};

export const srgbFromLinear = ({ r, g, b }: Rgb): Rgb => ({ r: toSrgb(r), g: toSrgb(g), b: toSrgb(b) });

/** How a loaded part is drawn: lit by its base colour, or (a glow, known by name) shining its own colour, unlit. */
export interface Finish { diffuse: Rgb; emissive: Rgb; glow: boolean }

/**
 * A glTF material's colours (linear, as glTF keeps them) as the game's plain materials take them (sRGB, as every
 * colour in the client is written). Metals and glows are known by the material's name (toon/marks.ts).
 */
export function finishOf(name: string, baseLinear: Rgb, emissiveLinear: Rgb): Finish {
  const glow = nameMark(name).shade === false;
  const black = { r: 0, g: 0, b: 0 };
  return glow
    ? { diffuse: black, emissive: srgbFromLinear(emissiveLinear), glow }
    : { diffuse: srgbFromLinear(baseLinear), emissive: black, glow };
}
