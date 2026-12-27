/**
 * Your portrait where you choose how you look, facing right as it does in a conversation. Nowhere else: a profile
 * picture is always the anonymous one.
 */
import type { Character } from "@infinite-tower/shared";
import { PORTRAIT_SIZE } from "../../gfx/portraits/pictures.js";
import { playerPortrait } from "../../gfx/portraits/player/portrait.js";
import { Drawing } from "./Drawing.js";
import { usePixelRatio } from "./usePixelRatio.js";
import { wholePixels } from "./wholePixels.js";

interface YourPortraitProps {
  id: string;
  of: Character;
  /** About how big a side; what's shown keeps its pixels whole. */
  sizePx: number;
  /** The CSS zoom it stands in. */
  zoom?: number;
}

export function YourPortrait({ id, of, sizePx, zoom = 1 }: YourPortraitProps) {
  const size = wholePixels(PORTRAIT_SIZE, sizePx, usePixelRatio(), zoom);
  return (
    <div id={id} data-shows={`${of.gender} ${of.hair?.style} ${of.hair?.color}`} className="shrink-0">
      <Drawing face={playerPortrait(of)} mirrored style={{ width: size, height: size }} className="block" />
    </div>
  );
}
