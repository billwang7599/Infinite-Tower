/** Costumes: what a townsperson wears over the starter clothes, as a list of pieces and their colours. */
import { CHIBI_FACINGS, type Art, type ChibiFacing, type Piece } from "../art.js";
import * as body from "./garments.js";
import * as head from "./headwear.js";
import * as over from "./shoulders.js";
import { COSTUME_COLORS } from "./colors.js";
import type { FIXED } from "../palette.js";

export { COSTUME_COLORS, FOLK_HAIR, chibiSkin, type Dye, type FolkHair } from "./colors.js";

/** Later ones are worn over earlier ones. */
export const GARMENTS = {
  sleeves: body.sleeves, apron: body.apron, waistApron: body.waistApron, robe: body.robe, coat: body.coat,
  vest: body.vest, tabard: body.tabard, cape: over.cape, cloak: over.cloak, mantle: over.mantle, shawl: over.shawl,
  pelt: over.pelt, neckcloth: over.neckcloth, strap: over.strap, pads: over.pads, headscarf: head.headscarf,
  headband: head.headband, cooksCap: head.cooksCap, circlet: head.circlet, crown: head.crown,
  hairpin: head.hairpin, glasses: head.glasses,
} as const satisfies Record<string, body.Garment>;

/** "cloth" and "accent" are the look's own outfit and accent colours. */
export type Material = "cloth" | "accent" | keyof typeof FIXED | keyof typeof COSTUME_COLORS;
export interface CostumePiece { wear: keyof typeof GARMENTS; color: Material; trim?: Material }
export type Costume = readonly CostumePiece[];

/** Whether what they wear reaches the ankles, so only their boots ever show under it. */
export const toTheAnkles = (costume: Costume | undefined): boolean => !!costume?.some(({ wear }) => wear === "robe");

export const costumeArt = (costume: Costume): Art => ({
  chibi: Object.fromEntries(CHIBI_FACINGS.map((view) =>
    [view, body.together(costume.map(({ wear, ...colors }) => GARMENTS[wear](view, colors)))])) as Record<ChibiFacing, Piece>,
});
