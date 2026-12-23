/**
 * The fight's sounds made in code, not recorded: the layers a contact needs that no file has, a deep body under a
 * heavy blow, a bright bell for a perfect block, the crack of a guard giving, two blades grinding, and the toll
 * under a kill. Each starts at its first sample, so it lands on the contact's frame. Made once, when sound unlocks.
 */
import { seededRandom } from "@infinite-tower/shared";

export const SYNTH_NAMES = ["thump", "bell", "crack", "grind", "toll"] as const;
export type SynthName = (typeof SYNTH_NAMES)[number];

/** Seconds each lasts. */
export const SYNTH_LENGTH_S: Record<SynthName, number> = {
  thump: 0.28, bell: 0.75, crack: 0.42, grind: 0.34, toll: 1.1,
};

const TAU = 2 * Math.PI;

/** A falling sine: from `fromHz` toward `toHz` (exponential), dying away over `decayS`. */
function sweep(out: Float32Array, rate: number, fromHz: number, toHz: number, sweepS: number, decayS: number, gain: number): void {
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, hz = toHz + (fromHz - toHz) * Math.exp(-t / sweepS);
    phase += (TAU * hz) / rate;
    const attack = Math.min(1, t / 0.002);
    out[i]! += gain * attack * Math.exp(-t / decayS) * Math.sin(phase);
  }
}

/** Ringing partials (a bell's), each `[ratio, share, decayS]` of `baseHz`. */
function partials(out: Float32Array, rate: number, baseHz: number, set: readonly (readonly [number, number, number])[], gain: number): void {
  for (const [ratio, share, decayS] of set) {
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      out[i]! += gain * share * Math.min(1, t / 0.001) * Math.exp(-t / decayS) * Math.sin(TAU * baseHz * ratio * t);
    }
  }
}

/** Noise through a band (two one-pole filters), shaped by `env(t)`. */
function noise(out: Float32Array, rate: number, random: () => number, lowHz: number, highHz: number, env: (t: number) => number, gain: number): void {
  const a = Math.exp((-TAU * highHz) / rate), b = Math.exp((-TAU * lowHz) / rate);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < out.length; i++) {
    const n = 2 * random() - 1;
    lp = a * lp + (1 - a) * n;
    lp2 = b * lp2 + (1 - b) * lp;
    out[i]! += gain * env(i / rate) * (lp - lp2) * 3;
  }
}

function normalise(out: Float32Array<ArrayBuffer>, peak: number): Float32Array<ArrayBuffer> {
  let most = 0;
  for (const v of out) most = Math.max(most, Math.abs(v));
  if (most > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i]! / most) * peak;
  return out;
}

/** `rate`: samples a second. The same every time for a name and rate. */
export function synth(name: SynthName, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(SYNTH_LENGTH_S[name] * rate)), random = seededRandom(name.length * 7919 + 17);
  switch (name) {
    case "thump":
      sweep(out, rate, 140, 44, 0.03, 0.085, 1);
      noise(out, rate, random, 200, 2500, (t) => Math.exp(-t / 0.006), 0.6);
      break;
    case "bell":
      partials(out, rate, 1480, [[1, 1, 0.32], [2.76, 0.45, 0.16], [5.4, 0.22, 0.08], [8.93, 0.1, 0.04]], 1);
      noise(out, rate, random, 3000, 9000, (t) => Math.exp(-t / 0.004), 0.5);
      break;
    case "crack":
      noise(out, rate, random, 300, 6000, (t) => Math.exp(-t / 0.03), 1.2);
      for (let k = 0; k < 14; k++) {
        const at = Math.floor(random() * 0.16 * rate), g = 0.5 * (1 - at / (0.16 * rate));
        for (let i = 0; i < 90 && at + i < out.length; i++) out[at + i]! += g * (2 * random() - 1) * Math.exp(-i / 18);
      }
      sweep(out, rate, 95, 34, 0.05, 0.14, 0.9);
      break;
    case "grind":
      noise(out, rate, random, 700, 3200, (t) => {
        const swell = Math.min(1, t / 0.03) * Math.min(1, (SYNTH_LENGTH_S.grind - t) / 0.09);
        const rattle = 0.55 + 0.45 * Math.abs(Math.sin(TAU * 31 * t));
        return Math.max(0, swell) * rattle;
      }, 1);
      partials(out, rate, 610, [[1, 0.25, 0.2], [2.4, 0.15, 0.12]], 0.5);
      break;
    case "toll":
      sweep(out, rate, 90, 30, 0.08, 0.22, 1);
      partials(out, rate, 196, [[1, 0.5, 0.55], [2.01, 0.3, 0.4], [3.02, 0.14, 0.25], [4.2, 0.07, 0.15]], 0.7);
      break;
  }
  return normalise(out, 0.9);
}
