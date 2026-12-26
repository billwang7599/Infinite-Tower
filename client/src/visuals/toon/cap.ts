/**
 * A soft ceiling on a lit surface's brightest channel, so a pale colour in full sun keeps its hue and its bands instead
 * of every channel clipping to flat white (Babylon clamps each channel at 1), and stays under the bloom threshold so
 * only real light sources glow. Under the knee nothing changes, so darker colours and dark places look as before.
 */
export const CAP = {
  /** Brightest channel at which the ceiling starts to bend. */
  knee: 0.72,
  /** What it bends toward: under the bloom threshold (0.95), so a lit surface never blooms. */
  ceiling: 0.9,
};

/**
 * What a person and all they hold keep under. CAP's ceiling holds before the exposure, but bloom judges the exposed
 * picture, and noon opens the exposure far (mood/noon.ts): pale skin and blades, under the ceiling, still glowed white
 * and washed out. `white`: the brightest one is drawn, exposed (linear), below the bloom's threshold; `lit`: the share of
 * that its full light bends toward, leaving the rest to the rim and a blade's shine.
 */
export const PERSON_CAP = { white: 0.86, lit: 0.94, kneeShare: CAP.knee / CAP.ceiling } as const;

/** The most (gamma space, the brightest channel) any part of a person is drawn at this exposure. */
export const personMost = (exposure: number): number =>
  Math.min(1, (PERSON_CAP.white / Math.max(exposure, 1e-3)) ** (1 / 2.2));

/** A person's own knee and ceiling at this exposure: CAP's, but where a brighter exposure would wash them out. */
export function personCap(exposure: number): { knee: number; ceiling: number } {
  const ceiling = Math.min(CAP.ceiling, personMost(exposure) * PERSON_CAP.lit);
  return { knee: ceiling * PERSON_CAP.kneeShare, ceiling };
}

/** Where a brightest channel of `m` lands. */
export function softCap(m: number, { knee, ceiling }: { knee: number; ceiling: number } = CAP): number {
  const room = ceiling - knee;
  return m <= knee ? m : knee + room * (1 - Math.exp(-(m - knee) / room));
}

/** How much a surface whose fully lit brightest channel would be `peak` is scaled, every band alike. */
export function capScale(peak: number): number {
  return peak <= CAP.knee ? 1 : softCap(peak) / peak;
}

const f = (x: number) => x.toFixed(4);

/** capScale in GLSL, at CAP's own knee and ceiling. */
export const CAP_GLSL = `float toonCapScale(float peak) {
  if (peak <= ${f(CAP.knee)}) return 1.0;
  return (${f(CAP.knee)} + ${f(CAP.ceiling - CAP.knee)} * (1.0 - exp(-(peak - ${f(CAP.knee)}) / ${f(CAP.ceiling - CAP.knee)}))) / peak;
}`;

/** The same at the knee and ceiling given (a person's move with the exposure). */
export const CAP_AT_GLSL = `float toonCapScaleAt(float peak, vec2 cap) {
  if (peak <= cap.x) return 1.0;
  return (cap.x + (cap.y - cap.x) * (1.0 - exp(-(peak - cap.x) / (cap.y - cap.x)))) / peak;
}`;
