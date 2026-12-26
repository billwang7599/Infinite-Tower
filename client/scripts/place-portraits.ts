/**
 * Puts a folder of finished portraits into the game: `npm run portraits -w @infinite-tower/client -- <folder>`. Takes
 * `<name>.png` for everyone in gfx/portraits/pictures.ts, checks them all first, and changes nothing if one is wrong.
 * People the folder doesn't have keep the picture they've got; other files in it are left alone.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PORTRAIT_NAMES, PORTRAIT_SIZE } from "../src/gfx/portraits/pictures.js";
import { readPng, writePng, type Image } from "./png.js";

export const PORTRAITS = fileURLToPath(new URL("../public/portraits/", import.meta.url));

/** What's wrong with it, or null. */
export function faultOf({ width, height, rgba }: Image): string | null {
  if (width !== PORTRAIT_SIZE || height !== PORTRAIT_SIZE) return `is ${width}x${height}, not ${PORTRAIT_SIZE}x${PORTRAIT_SIZE}`;
  const alphas = rgba.filter((_, i) => i % 4 === 3), soft = alphas.filter((a) => a !== 0 && a !== 255).length;
  if (soft > 0) return `has ${soft} half-clear pixels`;
  if (!alphas.includes(0)) return "has no clear background";
  if (!alphas.slice(-width).includes(255)) return "doesn't reach the bottom edge";
  return null;
}

/** Every clear pixel alike, whatever colour hid under it. */
function cleared(image: Image): Image {
  const rgba = image.rgba.map((v, i, all) => (all[i - (i % 4) + 3] === 0 ? 0 : v));
  return { ...image, rgba };
}

/** Returns whose picture went in and who the folder has none for. */
export function place(from: string, to = PORTRAITS): { placed: string[]; missing: string[] } {
  const names = Object.values(PORTRAIT_NAMES).sort(), faults: string[] = [], files: [name: string, png: Buffer][] = [];
  const missing = names.filter((name) => !existsSync(join(from, `${name}.png`)));
  for (const name of names.filter((n) => !missing.includes(n))) {
    try {
      const image = readPng(join(from, `${name}.png`)), fault = faultOf(image);
      if (fault) faults.push(`${name} ${fault}`);
      else files.push([name, writePng(cleared(image))]);
    } catch (err) {
      faults.push(`${name}: ${err instanceof Error ? err.message : err}`);
    }
  }
  if (faults.length > 0) throw new Error(`Nothing changed:\n  ${faults.join("\n  ")}`);
  if (files.length === 0) throw new Error(`Nobody's portrait is in ${from}`);
  mkdirSync(to, { recursive: true });
  for (const [name, png] of files) writeFileSync(join(to, `${name}.png`), png);
  return { placed: files.map(([name]) => name), missing };
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const folder = process.argv[2];
  if (!folder) throw new Error("Which folder? npm run portraits -w @infinite-tower/client -- <folder>");
  // npm runs this in client/; a path is meant from where it was typed.
  const { placed, missing } = place(resolve(process.env.INIT_CWD ?? ".", folder));
  console.log(`placed ${placed.length}: ${placed.join(", ")}`);
  if (missing.length > 0) console.log(`not in the folder, left as they were: ${missing.join(", ")}`);
}
