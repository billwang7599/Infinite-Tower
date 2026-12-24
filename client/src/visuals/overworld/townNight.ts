/**
 * The town's paint by moonlight. Under the moon the eye loses colour: the pale stone and the ground go grey-blue, but
 * a house's saturated paint (an orange roof, a teal one) kept its whole colour and read as bright as at noon. So the
 * houses' own colour is muted toward its grey as the moon rises, before any light falls on it: the lamps still warm it,
 * the moon and sky light it grey-blue like everything else. Nothing changes by day.
 */
import { smoothstep } from "./paint/noise.js";

/** How much of a colour's saturation the full moon takes away, and how bright the moon is (intensity) when it's full. */
export const TOWN_NIGHT = { mute: 0.45, darken: 0.1, moonFrom: 0.02, moonFull: 0.8 };

/** The share (0..1) of the night's muting this frame, from the sky's body: none under the sun, growing with the moon. */
export function townNightOf(body: { sun: boolean; intensity: number } | null): number {
  if (!body || body.sun) return 0;
  return smoothstep(TOWN_NIGHT.moonFrom, TOWN_NIGHT.moonFull, body.intensity);
}
