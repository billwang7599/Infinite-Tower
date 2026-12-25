import type { AbstractMesh, Vector3 } from "@babylonjs/core";
import type { PersonPart } from "../../src/visuals/battle/person/mesh.js";
import { hangsWithCoat, regionOf } from "../../src/visuals/battle/person/skin.js";
import type { PersonDrawing } from "../../src/visuals/battle/person/animation.js";
import { drawnPoints, MODELLED } from "./modelledBody.js";

/** Pictures of the hips from eight sides, this many pixels a metre and across. */
const PER_M = 300, ACROSS = 480;
const VIEWS = Array.from({ length: 8 }, (_, i) => ({ yaw: i * Math.PI / 4, pitch: i % 2 ? 0.45 : 0.15 }));
/** Smaller patches (pixels) are an edge's own roughness. */
const LEAST = 8;
enum Seen { Nothing, Trousers, Coat, Trim, Other }
interface Part { points: Vector3[]; indices: Uint32Array; as: (v: number) => Seen }

const PARTS = MODELLED.parts.filter((p) => ["torso", "leg.R", "leg.L"].includes(p.region));
const LOOKS: Record<string, Seen> = { wool: Seen.Trousers, cloth: Seen.Coat, accent: Seen.Trim };

/** The thread down the coat's slit is the trousers' colour, but hangs with the coat. */
function lookOf(part: PersonPart): Part["as"] {
  const as = LOOKS[part.material] ?? Seen.Other, hangs = hangsWithCoat(part, MODELLED.bones);
  return (v) => (as === Seen.Trousers && hangs(v) ? Seen.Coat : as);
}

/** How much of the trousers (cm² of picture, from the worst side) shows as patches in the middle of the coat's cloth. */
export function trousersThroughCoat(p: PersonDrawing): number {
  const meshes = p.model!.meshes as AbstractMesh[], hips = p.model!.joints.hips.getAbsolutePosition();
  const parts = PARTS.map((part): Part => {
    const mesh = meshes.find((m) => regionOf(m) === part.region && m.getTotalVertices() === part.positions.length / 3)!;
    return { points: drawnPoints(mesh).map((v) => v.subtract(hips)), indices: part.indices, as: lookOf(part) };
  });
  return Math.max(...VIEWS.map((view) => patches(pictureOf(parts, view)))) * (100 / PER_M) ** 2;
}

function pictureOf(parts: Part[], { yaw, pitch }: (typeof VIEWS)[number]): Uint8Array {
  const seen = new Uint8Array(ACROSS * ACROSS), depth = new Float32Array(ACROSS * ACROSS).fill(Infinity);
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  for (const { points, indices, as } of parts) {
    const at = points.map(({ x, y, z }) => {
      const away = z * cy - x * sy;
      return [ACROSS / 2 + (x * cy + z * sy) * PER_M, ACROSS / 2 - (y * cp + away * sp) * PER_M, away * cp - y * sp] as const;
    });
    for (let i = 0; i < indices.length; i += 3) {
      const a = at[indices[i]!]!, b = at[indices[i + 1]!]!, c = at[indices[i + 2]!]!;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(area) < 1e-9) continue;
      const from = (k: 0 | 1) => Math.max(0, Math.ceil(Math.min(a[k], b[k], c[k])));
      const to = (k: 0 | 1) => Math.min(ACROSS - 1, Math.floor(Math.max(a[k], b[k], c[k])));
      for (let y = from(1); y <= to(1); y++) {
        for (let x = from(0); x <= to(0); x++) {
          const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area;
          const v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area, w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const d = u * a[2] + v * b[2] + w * c[2], o = y * ACROSS + x;
          if (d < depth[o]!) { depth[o] = d; seen[o] = as(indices[i]!); }
        }
      }
    }
  }
  return seen;
}

/** Pixels of trousers in patches with (nearly) nothing but the coat's cloth around them; the trim is its edge, so past it. */
function patches(seen: Uint8Array): number {
  const done = new Uint8Array(seen.length);
  let shown = 0;
  seen.forEach((as, start) => {
    if (as !== Seen.Trousers || done[start]) return;
    const open = [start];
    let size = 0, coat = 0, other = 0;
    done[start] = 1;
    while (open.length) {
      const o = open.pop()!;
      size++;
      for (const next of [o - 1, o + 1, o - ACROSS, o + ACROSS]) {
        if (seen[next] === Seen.Coat) coat++;
        else if (seen[next] !== Seen.Trousers) other += seen[next] === Seen.Trim ? 3 : 1;
        else if (!done[next]) { done[next] = 1; open.push(next); }
      }
    }
    if (size >= LEAST && coat > 4 * other) shown += size;
  });
  return shown;
}
