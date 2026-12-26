/** How the HUD's bars and corner pieces behave: states, eases and sizes (VitalBar.tsx, PlayerBars.tsx, Chat.tsx). */

export type StaminaState = "full" | "ok" | "low" | "empty";

/** Under this share stamina reads low (amber); at nothing it reads empty (cinnabar). */
export const STAMINA_LOW = 0.25;
const EMPTY = 0.005;
export const HP_LOW = 1 / 3;

export function staminaState(fraction: number): StaminaState {
  if (fraction <= EMPTY) return "empty";
  if (fraction < STAMINA_LOW) return "low";
  return fraction >= 1 ? "full" : "ok";
}

export const hpLow = (fraction: number): boolean => fraction > 0 && fraction < HP_LOW;

/** The trailing chunk after damage (souls-style): holds, then drains steadily. */
export const CHIP = { holdSec: 0.6, drainPerSec: 0.8 };

export function chipTransition(last: number, next: number): string {
  if (next >= last) return "none";
  return `width ${((last - next) / CHIP.drainPerSec).toFixed(2)}s linear ${CHIP.holdSec}s`;
}

/** The fill itself: a quick ease on a loss (the chunk shows the rest), a slower one on a gain. */
const FILL = { downSec: 0.12, upSec: 0.35 };

export const fillTransition = (last: number, next: number): string =>
  `width ${next < last ? FILL.downSec : FILL.upSec}s ease-out`;

/** The core card (bottom left): its full size from 720 px tall up, smaller below, never under 80 px. */
export function coreCardWidthPx(viewHeight: number): number {
  return Math.round(Math.max(80, Math.min(128, viewHeight / 6)) / 8) * 8;
}

/** Closed chat: lines stay readable a while after the last one, then fade away. */
export const CHAT_FADE = { holdSec: 10, fadeSec: 1.5 };

export function chatOpacity(idleSec: number, open: boolean): number {
  if (open || idleSec <= CHAT_FADE.holdSec) return 1;
  return Math.max(0, 1 - (idleSec - CHAT_FADE.holdSec) / CHAT_FADE.fadeSec);
}
