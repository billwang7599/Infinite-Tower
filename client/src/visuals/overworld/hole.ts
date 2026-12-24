/**
 * A small thing (a tree, a column, a statue, a stall's awning) standing between the camera and the walker opens a
 * soft-edged hole round them, screen-door (the 4x4 ordered pattern faded fighters use, toon/dither.ts), and stays
 * whole, opaque and shadow-casting everywhere else. For a building or a cliff the camera makes room instead
 * (modes/overworld/cameraRoom.ts). The hole is a cone from the eye round the walker's middle, so it is about their
 * size on screen however far the camera is, and cuts only what is nearer the eye than they are. With the camera inside
 * a building, or the walker under a gate's arch, it opens wide: all of it nearer than the walker is cut, since none of
 * it can look solid then. And a tree's crown right in front of the camera, wherever the walker is, thins out to nothing
 * toward the eye (nearCut), so looking out level through a wood isn't looking into leaves.
 * The GLSL below is this sum, kept in step with cutShare.
 */
import { dampFactor, type Vec3 } from "@infinite-tower/shared";

export const HOLE = {
  /** The hole's middle over the walker's feet (half the chibi's height). */
  aboveFeetTiles: 0.65,
  /** Half its width and height round the walker, at the walker. */
  halfWidthTiles: 0.85,
  halfHeightTiles: 1.15,
  /** Out from the middle (as a share of the edge) where the cut starts thinning. */
  softFrom: 0.6,
  /** Nothing this close in front of the walker is cut (a wall they lean on), and the cut fades in over the next. */
  clearTiles: 0.35,
  fadeTiles: 0.6,
  /** How fast it opens and closes, and how near its goal it snaps there. */
  rate: 10,
  snap: 0.002,
  /** How far out from a part the camera counts as inside it: the near plane cuts its face that close. */
  eyeMarginTiles: 0.2,
  /** A tree this near the eye is gone, and whole from the next on. */
  nearGoneTiles: 1.2,
  nearWholeTiles: 2.6,
} as const;

export interface Box { min: Vec3; max: Vec3 }

/** Whether the camera is inside a drawn part's box (or brushing it), where it can't be seen as solid from anywhere. */
export function eyeInside(box: Box, eye: Vec3): boolean {
  const m = HOLE.eyeMarginTiles;
  return eye.x > box.min.x - m && eye.x < box.max.x + m && eye.y > box.min.y - m && eye.y < box.max.y + m
    && eye.z > box.min.z - m && eye.z < box.max.z + m;
}

export const holeAim = (feet: Vec3): Vec3 => ({ x: feet.x, y: feet.y + HOLE.aboveFeetTiles, z: feet.z });

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of a tree is cut away `dist` from the eye, for being in its face. */
export const nearCut = (dist: number): number => 1 - smoothstep(HOLE.nearGoneTiles, HOLE.nearWholeTiles, dist);

/** Whether any of a tree's box is so near the eye that some of it is cut. */
export function inFaceOf({ min, max }: Box, eye: Vec3): boolean {
  const off = (v: number, lo: number, hi: number) => Math.max(0, lo - v, v - hi);
  return Math.hypot(off(eye.x, min.x, max.x), off(eye.y, min.y, max.y), off(eye.z, min.z, max.z)) < HOLE.nearWholeTiles;
}

/** How much of point `p` is cut away (0 none, 1 all), seen from `eye` with the walker's middle at `at`. */
export function cutShare(p: Vec3, eye: Vec3, at: Vec3, open: number, wide = 0): number {
  if (open <= 0) return 0;
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, len = Math.hypot(dx, dy, dz);
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const vx = p.x - eye.x, vy = p.y - eye.y, vz = p.z - eye.z, s = vx * ux + vy * uy + vz * uz;
  if (s <= 0) return 0;
  const front = 1 - smoothstep(len - HOLE.clearTiles - HOLE.fadeTiles, len - HOLE.clearTiles, s);
  if (front <= 0) return 0;
  // Up across the view, and the side: the hole's two axes.
  let upx = -ux * uy, upy = 1 - uy * uy, upz = -uz * uy;
  const upLen = Math.hypot(upx, upy, upz);
  if (upLen > 1e-4) { upx /= upLen; upy /= upLen; upz /= upLen; } else { upx = 0; upy = 0; upz = 1; }
  const sx = uy * upz - uz * upy, sy = uz * upx - ux * upz, sz = ux * upy - uy * upx;
  const wx = vx - s * ux, wy = vy - s * uy, wz = vz - s * uz, k = len / s;
  const side = ((wx * sx + wy * sy + wz * sz) * k) / HOLE.halfWidthTiles;
  const up = ((wx * upx + wy * upy + wz * upz) * k) / HOLE.halfHeightTiles;
  return open * front * Math.max(wide, 1 - smoothstep(HOLE.softFrom, 1, Math.hypot(side, up)));
}

/** Eases the hole toward open (1) or shut (0), landing exactly on either. */
export function easeOpen(open: number, want: number, dt: number): number {
  const next = open + (want - open) * dampFactor(HOLE.rate, dt);
  return Math.abs(want - next) < HOLE.snap ? want : next;
}

const f = (n: number) => n.toFixed(4);

/** cutShare and nearCut in GLSL, then the screen-door test: a pixel is left out where its cut beats the pattern's step there. */
export const HOLE_GLSL = `if (holeOpen > 0.0 || holeNear > 0.0) {
  float holeCut = holeNear * (1.0 - smoothstep(${f(HOLE.nearGoneTiles)}, ${f(HOLE.nearWholeTiles)}, distance(vPositionW, holeEye)));
  vec3 holeD = holeAt - holeEye;
  float holeL = length(holeD);
  vec3 holeU = holeD / holeL, holeV = vPositionW - holeEye;
  float holeS = dot(holeV, holeU);
  if (holeOpen > 0.0 && holeS > 0.0) {
    float holeFront = 1.0 - smoothstep(holeL - ${f(HOLE.clearTiles + HOLE.fadeTiles)}, holeL - ${f(HOLE.clearTiles)}, holeS);
    vec3 holeUp = vec3(0.0, 1.0, 0.0) - holeU * holeU.y;
    float holeUpL = length(holeUp);
    holeUp = holeUpL > 0.0001 ? holeUp / holeUpL : vec3(0.0, 0.0, 1.0);
    vec3 holeSide = cross(holeU, holeUp), holeW = holeV - holeS * holeU;
    float holeK = holeL / holeS;
    vec2 holeR = vec2(dot(holeW, holeSide) / ${f(HOLE.halfWidthTiles)}, dot(holeW, holeUp) / ${f(HOLE.halfHeightTiles)}) * holeK;
    holeCut = max(holeCut, holeOpen * holeFront * max(holeWide, 1.0 - smoothstep(${f(HOLE.softFrom)}, 1.0, length(holeR))));
  }
  {
    vec2 holeP = mod(floor(gl_FragCoord.xy), 4.0);
    vec2 holeLo = mod(holeP, 2.0), holeHi = floor(holeP * 0.5);
    float holeStep = 4.0 * mod(2.0 * holeLo.x + 3.0 * holeLo.y, 4.0) + mod(2.0 * holeHi.x + 3.0 * holeHi.y, 4.0);
    if (holeCut > (holeStep + 0.5) / 16.0) discard;
  }
}`;
