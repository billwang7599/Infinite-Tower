import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Look, Vec3 } from "@infinite-tower/shared";
import { render, type Picture } from "../../../gfx/look/art.js";
import { chibiSketch, colorsOf } from "../../../gfx/look/look.js";
import type { Ramp } from "../../../gfx/look/palette.js";
import { BASE, DEEP, LIGHT, SHADOW } from "../../../gfx/look/pixels.js";
import { sweepRings } from "../../enemies/form.js";
import { ringSurface } from "../../toon/rings.js";
import { loft, type Section } from "./loft.js";
import { scale2x, soften } from "./upscale.js";
import type { Kit } from "./model.js";
import { M_PER_PX, restAt } from "./skeleton.js";

/** The chibi's face (32x32, facing front, drawn 4× by Scale2x twice so its curves are smooth) is painted on: its middle column, the head's middle row, half-sizes. */
export const FACE = { size: 32, middleX: 16, middleY: 11.4, halfWidth: 8.2, halfHeight: 8 } as const;
const NOSE = { x: 16, y: 15 }, BLUSH = [{ x: 11, y: 15 }, { x: 20, y: 15 }] as const;

/** Sprite pixels: the head's middle above the head joint, and its half-sizes. */
export const HEAD = { middlePx: 8.5, x: 9.7, y: 9.5, z: 9.4 } as const;
/** Below the middle the head narrows to the chin (× 1 − chin y²) and drops by `jaw`. */
const FACE_SHAPES: Record<Look["face"], { chin: number; jaw: number }> = {
  soft: { chin: 0.3, jaw: 1.05 }, sharp: { chin: 0.42, jaw: 1.1 }, square: { chin: 0.18, jaw: 1 },
};

const hex = (h: string): [number, number, number] =>
  [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export function faceTexels(look: Look): Picture {
  const { size } = FACE, ramps = colorsOf(look);
  const features = render(chibiSketch(look, "front"), ["eyes", "mouth"]);
  const rgba = new Uint8ClampedArray(size * size * 4);
  const put = (x: number, y: number, color: string) => rgba.set([...hex(color), 255], (y * size + x) * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) put(x, y, ramps.skin![BASE]);
  put(NOSE.x, NOSE.y, ramps.skin![SHADOW]);
  for (const b of BLUSH) put(b.x, b.y, ramps.blush![SHADOW]);
  for (let i = 0; i < size * size; i++) {
    if (features.rgba[i * 4 + 3]) rgba.set(features.rgba.subarray(i * 4, i * 4 + 4), i * 4);
  }
  return soften(scale2x(scale2x({ width: size, height: size, rgba })));
}

export const HAIR_TEXELS = { width: 1, height: 16 } as const;

/**
 * Rows from the crown: the hair's base with one soft band of shine near the top and its shade toward the ends, drawn
 * smooth (no strand stripes), so the hair reads as one glossy shape and the locks give it its strands.
 */
export function hairTexels(ramp: Ramp): Picture {
  const { width, height } = HAIR_TEXELS, rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const tone = y === 3 || y === 4 ? LIGHT : y >= height - 2 ? DEEP : y >= height - 5 ? SHADOW : BASE;
    for (let x = 0; x < width; x++) rgba.set([...hex(ramp[tone]), 255], (y * width + x) * 4);
  }
  return { width, height, rgba };
}

const unitSphere = (): VertexData => VertexData.CreateSphere({ segments: 24, diameter: 2 });
const R = { x: HEAD.x * M_PER_PX, y: HEAD.y * M_PER_PX, z: HEAD.z * M_PER_PX };
const MIDDLE_M = HEAD.middlePx * M_PER_PX;
const inHead = (u: Vec3): Vec3 => ({ x: u.x * R.x, y: MIDDLE_M + u.y * R.y, z: u.z * R.z });

function meshOf(kit: Kit, name: string, positions: number[], indices: number[], uvs: number[]): Mesh {
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const mesh = new Mesh(name, kit.scene);
  Object.assign(new VertexData(), { positions, indices, normals, uvs }).applyToMesh(mesh);
  return mesh;
}

// Behind the ears the head takes the texture's skin-only edge, so the face isn't smeared round it.
function headMesh(kit: Kit, face: Look["face"]): Mesh {
  const sphere = unitSphere(), from = sphere.positions!, { chin, jaw } = FACE_SHAPES[face];
  const positions: number[] = [], uvs: number[] = [];
  for (let i = 0; i < from.length; i += 3) {
    let [x, y, z] = [from[i]!, from[i + 1]!, from[i + 2]!];
    if (y < 0) {
      x *= 1 - chin * y * y;
      z *= 1 - chin * 0.5 * y * y;
      y *= jaw;
    }
    const at = inHead({ x, y, z });
    positions.push(at.x, at.y, at.z);
    const col = z > 0 ? FACE.middleX - x * FACE.halfWidth : x > 0 ? 0.5 : FACE.size - 0.5;
    const row = Math.min(FACE.size - 0.5, Math.max(0.5, FACE.middleY - y * FACE.halfHeight));
    uvs.push(col / FACE.size, row / FACE.size);
  }
  return meshOf(kit, "person-head", positions, [...sphere.indices!], uvs);
}

/** `sways`: hangs from the hair joint, so it swings. */
interface Lock { from: Vec3; to: Vec3; width: number; sways?: boolean; bow?: number }
export interface HairStyle {
  /** Where on the unit head the hair lies (+z the face, +y the crown). */
  covers: (x: number, y: number, z: number) => boolean;
  /** How far it flares out at the bottom, as a share of the head. */
  flare: number;
  locks: readonly Lock[];
  /** Unit-head sections hanging behind: a ponytail. */
  tail?: readonly Section[];
  tie?: Vec3;
}

const HAIRLINE = 0.18, TAIL_STRANDS = 3;
export const HAIR_SHELL = 1.1;
// The fringe over the brow, a few locks swept back over the crown, and the nape's and temples' ends, so the hair's
// edge is locks, not a helmet's rim.
const FRINGE: readonly Lock[] = [-0.62, -0.31, 0, 0.31, 0.6].map((x, i) => ({
  from: { x: x * 0.85, y: 0.72, z: 0.74 }, to: { x: x * 1.06 + (i - 2) * 0.05, y: 0.06 + (i % 2) * 0.12, z: 1.07 },
  width: 0.58, bow: 0.1,
}));
const CROWN: readonly Lock[] = [-0.48, 0, 0.48].map((x) => ({
  from: { x: x * 0.8, y: 1.02, z: 0.25 }, to: { x: x * 1.15, y: 0.5, z: -0.92 }, width: 0.62, bow: 0.13,
}));
const TEMPLES: readonly Lock[] = [-1, 1].map((s) => ({
  from: { x: s * 0.92, y: 0.4, z: 0.38 }, to: { x: s * 1.0, y: -0.32, z: 0.46 }, width: 0.42, bow: 0.06,
}));
const NAPE: readonly Lock[] = [-0.6, -0.2, 0.2, 0.6].map((x, i) => ({
  from: { x: x * 0.95, y: 0.15, z: -0.97 }, to: { x: x * 1.12, y: -0.62 + (i % 2) * 0.1, z: -1.02 }, width: 0.55,
  bow: 0.06,
}));
const sideLocks = (y: number): Lock[] => [-1, 1].map((s) => ({
  from: { x: s * 0.95, y: 0.3, z: 0.35 }, to: { x: s * 1.0, y, z: 0.45 }, width: 0.5, sways: true,
}));

const BACK_LOCKS: readonly Lock[] = [-0.75, -0.38, 0, 0.38, 0.75].map((x, i) => ({
  from: { x: x * 0.9, y: -0.1, z: -0.92 }, to: { x: x * 1.1, y: -2.5 + Math.abs(i - 2) * 0.35, z: -1 }, width: 0.8,
  sways: true,
}));

export const HAIR_STYLES: Record<Look["hair"], HairStyle> = {
  short: {
    covers: (x, y, z) => y > HAIRLINE || (z < -0.15 && y > -0.62) || (Math.abs(x) > 0.72 && y > -0.2 && z < 0.5),
    flare: 0, locks: [...FRINGE, ...CROWN, ...TEMPLES, ...NAPE],
  },
  bob: {
    covers: (_x, y, z) => y > HAIRLINE || (z < 0.3 && y > -0.85),
    flare: 0.22, locks: [...FRINGE, ...CROWN, ...sideLocks(-0.75)],
  },
  long: {
    covers: (_x, y, z) => y > HAIRLINE || (z < 0.3 && y > -0.8),
    flare: 0.1, locks: [...FRINGE, ...CROWN, ...sideLocks(-1.6), ...BACK_LOCKS],
  },
  ponytail: {
    covers: (x, y, z) => y > HAIRLINE || (z < -0.1 && y > -0.55) || (Math.abs(x) > 0.72 && y > -0.1 && z < 0.4),
    flare: 0, locks: [...FRINGE, ...CROWN, ...TEMPLES], tie: { x: 0, y: 0.3, z: -1.08 },
    tail: [
      { y: -1.9, x: 0.04, z: 0.04, dz: -1.15 }, { y: -1.3, x: 0.22, z: 0.18, dz: -1.32 },
      { y: -0.4, x: 0.32, z: 0.26, dz: -1.38 }, { y: 0.3, x: 0.26, z: 0.22, dz: -1.18 },
    ],
  },
};


/** The hair shell's geometry: the unit sphere's triangles the style covers, pushed out to the shell. */
export function hairShellGeometry(style: HairStyle): { positions: number[]; indices: number[]; uvs: number[] } {
  const sphere = unitSphere(), from = sphere.positions!, own = sphere.uvs!, all = sphere.indices!;
  const kept = new Map<number, number>(), positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const unit = (i: number): Vec3 => ({ x: from[i * 3]!, y: from[i * 3 + 1]!, z: from[i * 3 + 2]! });
  const vertex = (i: number): number => {
    const known = kept.get(i);
    if (known !== undefined) return known;
    const u = unit(i), out = HAIR_SHELL * (1 + style.flare * Math.max(0, -u.y));
    const p = inHead({ x: u.x * out, y: u.y * HAIR_SHELL, z: u.z * out });
    positions.push(p.x, p.y, p.z);
    uvs.push(own[i * 2]!, (1 - u.y) / 2);
    kept.set(i, kept.size);
    return kept.size - 1;
  };
  for (let i = 0; i < all.length; i += 3) {
    const [a, b, c] = [unit(all[i]!), unit(all[i + 1]!), unit(all[i + 2]!)];
    if (style.covers((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3)) {
      indices.push(vertex(all[i]!), vertex(all[i + 1]!), vertex(all[i + 2]!));
    }
  }
  return { positions, indices, uvs };
}

function hairShell(kit: Kit, style: HairStyle): Mesh {
  const { positions, indices, uvs } = hairShellGeometry(style);
  return meshOf(kit, "person-hair", positions, indices, uvs);
}

/**
 * A lock of hair: a ribbon thick at its root, bowed out over the head and coming to a point, its flat side on the
 * head, so locks lie on the hair like an anime's, not as spikes.
 */
function lockData(lock: Lock, on: (at: Vec3) => Vec3): VertexData {
  const mid = { x: (lock.from.x + lock.to.x) / 2, y: (lock.from.y + lock.to.y) / 2, z: (lock.from.z + lock.to.z) / 2 };
  const out = Math.hypot(mid.x, mid.y, mid.z) || 1, bow = lock.bow ?? 0.12;
  const bowed = { x: mid.x * (1 + bow / out), y: mid.y * (1 + bow / out), z: mid.z * (1 + bow / out) };
  const [a, m, b] = [lock.from, bowed, lock.to].map((u) => on(inHead(u))) as [Vec3, Vec3, Vec3];
  const along = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, n = { x: mid.x, y: mid.y, z: mid.z };
  const side = { x: along.y * n.z - along.z * n.y, y: along.z * n.x - along.x * n.z, z: along.x * n.y - along.y * n.x };
  const r = (lock.width * R.x) / 2, sides = 10;
  const rings = sweepRings([
    { at: a, r, flat: 0.42 }, { at: m, r: r * 0.85, flat: 0.42 }, { at: b, r: 0, flat: 0.42 },
  ], { smooth: 5, sides, side, domes: [true, false] });
  return Object.assign(new VertexData(), ringSurface(rings, sides));
}

const PIVOT = restAt("hair", "medium");
const offPivot = (at: Vec3): Vec3 => ({ x: at.x - PIVOT.x, y: at.y - PIVOT.y, z: at.z - PIVOT.z });

export function buildHead(kit: Kit, head: TransformNode, hair: TransformNode, look: Look): void {
  const { scene, part, mat } = kit, style = HAIR_STYLES[look.hair];
  part(headMesh(kit, look.face), head, mat("face"));
  for (const s of [-1, 1]) {
    const ear = part(MeshBuilder.CreateSphere("person-ear", { diameter: 2, segments: 12 }, scene), head, mat("skin"));
    const at = inHead({ x: s * 0.93, y: -0.18, z: -0.02 });
    ear.position.set(at.x, at.y, at.z);
    // A rounded shell tucked into the head and turned a little back, not a disc stuck on its side.
    ear.scaling.set(R.x * 0.12, R.y * 0.2, R.z * 0.13);
    ear.rotation.y = -s * 0.35;
  }
  part(hairShell(kit, style), head, mat("hair"));
  // One mesh of locks per joint they hang from: a style's many locks cost two draws, not a dozen.
  for (const sways of [false, true]) {
    const locks = style.locks.filter((l) => !!l.sways === sways);
    if (locks.length === 0) continue;
    const on = sways ? offPivot : (at: Vec3) => at, [first, ...rest] = locks.map((l) => lockData(l, on));
    first!.merge(rest, true);
    const mesh = new Mesh("person-lock", scene);
    first!.applyToMesh(mesh);
    part(mesh, sways ? hair : head, mat("hair"));
  }
  if (style.tail) {
    const sections = style.tail.map((s) => ({
      y: MIDDLE_M + s.y * R.y - PIVOT.y, x: s.x * R.x, z: s.z * R.z, dz: (s.dz ?? 0) * R.z - PIVOT.z,
    }));
    part(loft(scene, "person-tail", sections, undefined, TAIL_STRANDS), hair, mat("hair"));
  }
  if (style.tie) {
    const tie = part(MeshBuilder.CreateSphere("person-tie", { diameter: 2, segments: 12 }, scene), hair, mat("accent"));
    const at = offPivot(inHead(style.tie));
    tie.position.set(at.x, at.y, at.z);
    tie.scaling.set(R.x * 0.2, R.y * 0.2, R.z * 0.16);
  }
}
