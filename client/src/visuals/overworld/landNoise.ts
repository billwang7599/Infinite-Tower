/**
 * Soft value noise on the ground plane, shared by the ground's colour patches and the grass blades' colour, so a
 * darker patch of turf has darker blades standing in it. GLSL and TypeScript are the same sums.
 */

export const LAND_NOISE_GLSL = `
float landHash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float landNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(landHash(i), landHash(i + vec2(1.0, 0.0)), u.x),
             mix(landHash(i + vec2(0.0, 1.0)), landHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Two octaves: big soft patches with a little breakup, 0..1.
float landPatch(vec2 xz) {
  return 0.7 * landNoise(xz * 0.085) + 0.3 * landNoise(xz * 0.31 + 17.0);
}
`;

const fract = (x: number) => x - Math.floor(x);

function landHash(x: number, y: number): number {
  let px = fract(x * 0.1031), py = fract(y * 0.103);
  const d = px * py + py * px + 33.33 * (px + py);
  px += d;
  py += d;
  return fract((px + py) * px);
}

export function landNoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = landHash(ix, iy), b = landHash(ix + 1, iy), c = landHash(ix, iy + 1), d = landHash(ix + 1, iy + 1);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

export const landPatch = (x: number, z: number) => 0.7 * landNoise(x * 0.085, z * 0.085) + 0.3 * landNoise(x * 0.31 + 17, z * 0.31 + 17);
