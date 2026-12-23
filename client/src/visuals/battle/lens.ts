/**
 * First person's lens fade (occlusion.ts' LENS_FADE): how whole each part of another fighter is drawn with the eye
 * where it is. Each part goes by its own nearness, but a node marked `fadesWhole` (a head) fades as one, by its part
 * nearest the eye: its eyes, ears and jaw go with the snout, never left floating solid; a neck marked `fadesWith` its
 * head goes with it, never a stump. Nearness is to the part's world-axis box, except in a head marked `tapered` (a
 * long thin snout, the Kobold's) and its neck: there it is to the part's own box, then its real surface (nearest.ts), so
 * a turned snout doesn't take its head off a step early. A broad head (the boar's) keeps the box, which fades it while
 * it covers the view, as it should. Every other part goes by its own (oriented) box, so a long tilted limb fades only
 * where it is. Only drawing changes.
 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Node } from "@babylonjs/core/node.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { BoundingBox } from "@babylonjs/core/Culling/boundingBox.js";
import { toSurface } from "./nearest.js";
import { LENS_FADE, lensShown } from "./occlusion.js";
import { smoothstep } from "@infinite-tower/shared";

const whole = new WeakSet<Node>();
/** Heads whose nearness is their real surface: long, thin, tapered snouts, whose boxes are far looser than they are. */
const exact = new WeakSet<Node>();
/**
 * Held weapons: all their parts go at once and never half (whole, or gone while any part is inside the band). A long
 * blade is one mesh, so a dithered blade sweeping past the eye lays a grey screen-door haze over much of the view.
 */
const snapped = new WeakMap<Node, Node>();
/** A part outside a head (a neck) that fades with it, so a faded head never leaves a stump. */
const joined = new WeakMap<Node, Node>();

/** Marks `part` (hung elsewhere, a neck) to fade with the head `head` (marked by fadesWhole). */
export function fadesWith<T extends Node>(part: T, head: Node): T {
  joined.set(part, head);
  return part;
}

/** Marks a held weapon's parts (`weapon` names the one they make up): whole or not at all at the lens, as one. */
export function fadesSnapped<T extends Node>(parts: readonly T[], weapon: Node): readonly T[] {
  for (const p of parts) snapped.set(p, weapon);
  return parts;
}

/** The held weapon `mesh` is part of, if any. */
const snappedOver = (mesh: AbstractMesh, _root: Node): Node | null => snapped.get(mesh) ?? null;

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

/**
 * Marks a node whose parts (all of them, however deep) fade at the lens as one: a head. `tapered` for a long thin snout,
 * measured to its real surface rather than its box.
 */
export function fadesWhole<T extends Node>(node: T, { tapered = false } = {}): T {
  whole.add(node);
  if (tapered) exact.add(node);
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
    const g = wholeOver(mesh, root), box = mesh.getBoundingInfo().boundingBox;
    // A broad head keeps its world box (it fades while it covers the view); any other part goes by its own box, so a
    // long limb swung across (a giant's arm) isn't measured by the far larger world box around it.
    const s = g && exact.has(g) ? smoothstep(LENS_FADE.goneM, LENS_FADE.clearM, toPart(eye, mesh))
      : g ? lensShown(eye, box.minimumWorld, box.maximumWorld)
      : smoothstep(LENS_FADE.goneM, LENS_FADE.clearM, toOrientedBox(eye, box));
    own.set(mesh, s);
    if (g && mesh.isEnabled()) {
      groupOf.set(mesh, g);
      group.set(g, Math.min(group.get(g) ?? 1, s));
    }
  }
  const weapon = new Map<Node, number>();
  for (const [mesh, s] of own) {
    const w = mesh.isEnabled() ? snappedOver(mesh, root) : null;
    if (w) weapon.set(w, Math.min(weapon.get(w) ?? 1, s));
  }
  const shown = new Map<AbstractMesh, number>();
  for (const [mesh, s] of own) {
    const g = groupOf.get(mesh), w = snappedOver(mesh, root);
    const at = w ? ((weapon.get(w) ?? 1) < 1 ? 0 : 1) : g ? Math.min(s, group.get(g)!) : s;
    if (at < 1) shown.set(mesh, at);
  }
  return shown;
}
