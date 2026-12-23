/**
 * First person's lens fade (occlusion.ts' LENS_FADE): how whole each part of another fighter is drawn with the eye
 * where it is. Each part goes by its own nearness, but a node marked `fadesWhole` (a head) fades as one, by its part
 * nearest the eye: its eyes, ears and jaw go with the snout, never left floating solid; a neck marked `fadesWith` its head goes with it, never left a stump. Nearness is to the
 * part's own box, then its real surface (nearest.ts), never a world-axis box, so a turned snout doesn't take its head
 * off a step early. Only drawing changes.
 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Node } from "@babylonjs/core/node.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { BoundingBox } from "@babylonjs/core/Culling/boundingBox.js";
import { toSurface } from "./nearest.js";
import { LENS_FADE } from "./occlusion.js";
import { smoothstep } from "@infinite-tower/shared";

const whole = new WeakSet<Node>();
/** A part outside a head (a neck) that fades with it, so a faded head never leaves a stump. */
const joined = new WeakMap<Node, Node>();

/** Marks `part` (hung elsewhere, a neck) to fade with the head `head` (marked by fadesWhole). */
export function fadesWith<T extends Node>(part: T, head: Node): T {
  joined.set(part, head);
  return part;
}

/**
 * How far the eye is from the nearest point of the part's own (oriented) box, not the world-axis box around it: a long
 * snout turned across the view has a world box reaching far nearer the eye than the snout does.
 */
export function toOrientedBox(eye: Vec3, box: BoundingBox): number {
  const c = box.centerWorld, dx = eye.x - c.x, dy = eye.y - c.y, dz = eye.z - c.z;
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    const a = box.directions[i]!, len = Math.hypot(a.x, a.y, a.z) || 1;
    const half = Math.abs(box.extendSize.asArray()[i]!) * len;
    const out = Math.abs((dx * a.x + dy * a.y + dz * a.z) / len) - half;
    if (out > 0) sum += out * out;
  }
  return Math.sqrt(sum);
}

/** Marks a node whose parts (all of them, however deep) fade at the lens as one: a head. */
export function fadesWhole<T extends Node>(node: T): T {
  whole.add(node);
  return node;
}

/**
 * How far the eye is from the part itself: its own box first (cheap); only when that box is inside the fade band, the
 * part's real surface (a tapered snout is far thinner at its tip than its box). Parts are low-poly, and this runs
 * only for fighters by the lens.
 */
export function toPart(eye: Vec3, mesh: AbstractMesh): number {
  const boxM = toOrientedBox(eye, mesh.getBoundingInfo().boundingBox);
  if (boxM >= LENS_FADE.clearM) return boxM;
  return Math.max(boxM, toSurface(eye, mesh) ?? boxM);
}

/** The outermost node marked whole that `mesh` hangs under, short of `root`. */
function wholeOver(mesh: AbstractMesh, root: Node): Node | null {
  let found: Node | null = joined.get(mesh) ?? null;
  for (let n = mesh.parent; n && n !== root; n = n.parent) if (whole.has(n)) found = n;
  return found;
}

/** How whole each part under `root` is drawn, the eye at `eye`; a part missing from the map is whole. */
export function lensFade(root: Node, eye: Vec3): Map<AbstractMesh, number> {
  const own = new Map<AbstractMesh, number>(), group = new Map<Node, number>(), groupOf = new Map<AbstractMesh, Node>();
  for (const mesh of root.getChildMeshes()) {
    // Where its part is this frame: the pose was just set, the render hasn't placed it yet.
    mesh.computeWorldMatrix(true);
    const s = smoothstep(LENS_FADE.goneM, LENS_FADE.clearM, toPart(eye, mesh));
    own.set(mesh, s);
    const g = wholeOver(mesh, root);
    if (g && mesh.isEnabled()) {
      groupOf.set(mesh, g);
      group.set(g, Math.min(group.get(g) ?? 1, s));
    }
  }
  const shown = new Map<AbstractMesh, number>();
  for (const [mesh, s] of own) {
    const g = groupOf.get(mesh), at = g ? Math.min(s, group.get(g)!) : s;
    if (at < 1) shown.set(mesh, at);
  }
  return shown;
}
