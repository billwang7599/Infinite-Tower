import { readFileSync } from "node:fs";

type Three = [number, number, number];
const css = readFileSync(new URL("../../src/ui/styles.css", import.meta.url), "utf8");

export const hexOf = (hex: string): Three => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Three;

/** A colour utility ("bg-stone/80", "text-ink", "bg-white/80") found in `classes`: the theme's colour and its alpha. */
function colorIn(classes: string, kind: "bg" | "text"): { rgb: Three; alpha: number } {
  for (const [, name, share] of classes.matchAll(new RegExp(`(?:^|\\s)${kind}-([a-z-]+)(?:/(\\d+))?(?=\\s|$)`, "g"))) {
    const hex = name === "white" ? "#ffffff" : new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(css)?.[1];
    if (hex) return { rgb: hexOf(hex), alpha: share ? Number(share) / 100 : 1 };
  }
  throw new Error(`no ${kind} colour in "${classes}"`);
}

const over = (top: { rgb: Three; alpha: number }, under: Three): Three =>
  top.rgb.map((c, i) => c * top.alpha + under[i]! * (1 - top.alpha)) as Three;

function luminance(c: Three): number {
  const [r, g, b] = c.map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)) as Three;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG's contrast of the `text` classes' colour on the `backing` classes' one, over `world`. */
export function contrast(text: string, backing: string | null, world: string): number {
  const behind = backing ? over(colorIn(backing, "bg"), hexOf(world)) : hexOf(world);
  const [hi, lo] = [luminance(over(colorIn(text, "text"), behind)), luminance(behind)].sort((a, b) => b - a) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
