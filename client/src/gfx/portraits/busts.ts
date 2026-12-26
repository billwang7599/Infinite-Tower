/** Your own conversation bust, drawn in code (busts/): 72 x 72, facing the screen's left. */
import { playerLook, type Character } from "@infinite-tower/shared";
import { player } from "./busts/player.js";
import type { Canvas } from "./canvas.js";

export const BUST_SIZE = 72;

const drawn = new Map<string, Canvas>();

/** In the hair they picked. Drawn the first time it's asked for, then kept. */
export function playerBust(character: Character | null): Canvas {
  const look = playerLook(character), key = `${look.hair} ${look.hairColor}`;
  let bust = drawn.get(key);
  if (!bust) drawn.set(key, bust = player(look));
  return bust;
}
