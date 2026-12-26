/**
 * The dev sword pace (shared weapons/pace.ts): chosen with `?pace=<name>` in the address or in the F1 panel, kept in
 * the browser like the panel's other settings, and sent to the server, which uses it only with cheats on and only
 * for the fights this player starts from then on.
 */
import { DEFAULT_PACE, isPaceName, type PaceName } from "@infinite-tower/shared";
import type { AdminOutlet, CheatStorage } from "./admin.js";

export const PACE_KEY = "infinite-tower:pace";

/** `?pace=` in the address wins, and is remembered; then the remembered one; then brisk, the game's. */
export function chosenPace(storage: CheatStorage, search: string): PaceName {
  const asked = new URLSearchParams(search).get("pace");
  if (isPaceName(asked)) {
    storage.setItem(PACE_KEY, asked);
    return asked;
  }
  const saved = storage.getItem(PACE_KEY);
  return isPaceName(saved) ? saved : DEFAULT_PACE;
}

export function choosePace(to: AdminOutlet, pace: PaceName): void {
  to.storage.setItem(PACE_KEY, pace);
  to.send({ kind: "pace", pace });
}

/** On joining a server with cheats on. */
export const applySavedPace = (to: AdminOutlet, search: string): void => choosePace(to, chosenPace(to.storage, search));
