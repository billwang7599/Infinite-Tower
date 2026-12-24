/**
 * Where a surface's light stops, keeping its hue. Babylon clamps a material's summed light at 1 in each channel by
 * itself, so a warm sun over a blue sky (both well past 1) reached every sunlit surface as plain white: the day had no
 * warm key, and everything at all turned to the sun drew one flat brightness. This bends the light's strongest channel
 * toward 1 instead and scales the other two alike, so the sun stays warm and a rounded crown keeps its shading.
 */
export const LIGHT_CEIL = {
  /** The strongest channel at which the ceiling starts to bend; under it (all shade, all night) nothing changes. */
  knee: 0.72,
};

/** × a light whose strongest channel is `m`. */
export function lightCeilScale(m: number): number {
  const { knee } = LIGHT_CEIL, room = 1 - knee;
  return m <= knee ? 1 : (knee + room * (1 - Math.exp(-(m - knee) / room))) / m;
}

const f = (x: number) => x.toFixed(4);

export const LIGHT_CEIL_GLSL = `vec3 lightCeil(vec3 light) {
  float m = max(max(light.r, light.g), light.b);
  if (m <= ${f(LIGHT_CEIL.knee)}) return light;
  return light * ((${f(LIGHT_CEIL.knee)} + ${f(1 - LIGHT_CEIL.knee)} * (1.0 - exp(-(m - ${f(LIGHT_CEIL.knee)}) / ${f(1 - LIGHT_CEIL.knee)}))) / m);
}`;
