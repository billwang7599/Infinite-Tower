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

/** Where a brightest channel of `m` lands. */
export function softCap(m: number): number {
  const { knee, ceiling } = CAP, room = ceiling - knee;
  return m <= knee ? m : knee + room * (1 - Math.exp(-(m - knee) / room));
}

/** How much a surface whose fully lit brightest channel would be `peak` is scaled, every band alike. */
export function capScale(peak: number): number {
  return peak <= CAP.knee ? 1 : softCap(peak) / peak;
}

const f = (x: number) => x.toFixed(4);

/** capScale in GLSL. */
export const CAP_GLSL = `float toonCapScale(float peak) {
  if (peak <= ${f(CAP.knee)}) return 1.0;
  return (${f(CAP.knee)} + ${f(CAP.ceiling - CAP.knee)} * (1.0 - exp(-(peak - ${f(CAP.knee)}) / ${f(CAP.ceiling - CAP.knee)}))) / peak;
}`;
