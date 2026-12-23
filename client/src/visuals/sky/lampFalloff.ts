/**
 * Lamps, fires and windows light a pool, not a cone: Babylon's standard materials fade a point light in a straight
 * line to nothing at its range, which lights a wide flat disc. Patched into its lighting shader before any compiles,
 * a point light here falls off like a real one (inverse square, windowed to reach zero at its range): a bright warm
 * heart round the flame that sinks into the dark, with the same reach. Every tier, at no cost.
 */
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import "@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions.js";

/** × the light at its heart, and how fast it falls (the `k` of 1 / (1 + k·x²), x = distance / range). */
export const POOL = { heart: 3.5, fall: 3 } as const;

/** The share of a point light left at `x` (its distance over its range). */
export function poolFalloff(x: number): number {
  const window = Math.max(0, 1 - x * x);
  return (POOL.heart * window * window) / (1 + POOL.fall * x * x);
}

const LINEAR = "attenuation=max(0.,1.0-length(direction)/range);lightVectorW=normalize(direction);}";
const POOLED = `{float poolX=length(direction)/range;float poolW=max(0.,1.0-poolX*poolX);`
  + `attenuation=${POOL.heart.toFixed(3)}*poolW*poolW/(1.0+${POOL.fall.toFixed(3)}*poolX*poolX);}`
  + "lightVectorW=normalize(direction);}";

const store = ShaderStore.IncludesShadersStore;
const source = store["lightsFragmentFunctions"];
if (source?.includes(LINEAR)) store["lightsFragmentFunctions"] = source.replace(LINEAR, POOLED);
else console.warn("lampFalloff: Babylon's point-light falloff has changed; lamps keep the straight-line fade");
