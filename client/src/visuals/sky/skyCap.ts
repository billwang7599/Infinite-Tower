/**
 * A soft ceiling on the sky's brightest channel (the rich dome only; the sun and moon discs go on after it). At dusk
 * the gradient, the burning band, the sun's halo and sunlit cloud add up to several times 1, and every channel clipped
 * to flat white over a third of the screen. Scaling the whole colour keeps its hue, so the sky stays warm and graded up
 * to a small bright sun. Under the knee nothing changes, so midday and night look as before.
 */
export const SKY_CAP = {
  /** Brightest channel at which the ceiling starts to bend. */
  knee: 0.62,
  /** What it bends toward: well under white after the grade (its contrast lifts it), and under bloom.s threshold. */
  ceiling: 0.93,
};

type Rgb = readonly [number, number, number];

export function skyCap(c: Rgb): Rgb {
  const { knee, ceiling } = SKY_CAP, room = ceiling - knee;
  const m = Math.max(c[0], c[1], c[2]);
  if (m <= knee) return c;
  const k = (knee + room * (1 - Math.exp(-(m - knee) / room))) / m;
  return [c[0] * k, c[1] * k, c[2] * k];
}

const f = (x: number) => x.toFixed(4);

export const SKY_CAP_GLSL = `vec3 skyCap(vec3 c) {
  float m = max(c.r, max(c.g, c.b));
  if (m <= ${f(SKY_CAP.knee)}) return c;
  return c * (${f(SKY_CAP.knee)} + ${f(SKY_CAP.ceiling - SKY_CAP.knee)} * (1.0 - exp(-(m - ${f(SKY_CAP.knee)}) / ${f(SKY_CAP.ceiling - SKY_CAP.knee)}))) / m;
}`;
