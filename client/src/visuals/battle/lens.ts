/**
 * The lens fade (occlusion.ts' LENS_FADE): how whole each part of another fighter is drawn with the eye
 * where it is. Each part goes by its own nearness, but a node marked `fadesWhole` (a head) fades as one, by its part
 * nearest the eye: its eyes, ears and jaw go with the snout, never left floating solid; a neck marked `fadesWith` its
 * head goes with it, never a stump. Nearness is to the part's world-axis box, except in a head marked `tapered` (a
 * long thin snout, the Kobold's) and its neck: there it is to the part's own box, then its real surface (nearest.ts), so
 * a turned snout doesn't take its head off a step early. A broad head (the boar's) keeps the box, which fades it while
 * it covers the view, as it should. Every other part goes by its own (oriented) box, so a long tilted limb fades only
 * where it is. A held weapon is never faded: it's cut at the lens (lensCut.ts). Only drawing changes.
 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Node } from "@babylonjs/core/node.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { BoundingBox } from "@babylonjs/core/Culling/boundingBox.js";
import { toSurface } from "./nearest.js";
import { cutsAtLens } from "./lensCut.js";
import { followJoints, posedBoxes } from "./person/skin.js";
import { bulkShown, LENS_FADE, lensShown } from "./occlusion.js";
import { smoothstep } from "@infinite-tower/shared";

const whole = new WeakSet<Node>();
/** Heads whose nearness is their real surface: long, thin, tapered snouts, whose boxes are far looser than they are. */
const exact = new WeakSet<Node>();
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

/** How far the eye is from a part as it's posed: from its own box, or, bending on a skeleton, each bone's stretch of it. */
const toPosed = (eye: Vec3, mesh: AbstractMesh): number =>
  Math.min(...(posedBoxes(mesh) ?? [mesh.getBoundingInfo().boundingBox]).map((box) => toOrientedBox(eye, box)));

/** How thick a part is across the view, at its thinner side (half, m): its box's middle half-size. */
const bulkOf = (box: BoundingBox): number => {
  const half = box.directions.map((a, i) => Math.abs(box.extendSize.asArray()[i]!) * Math.hypot(a.x, a.y, a.z));
  return half.sort((a, b) => a - b)[1]!;
};

/** The outermost node marked whole that `mesh` hangs under, short of `root`. */
function wholeOver(mesh: AbstractMesh, root: Node): Node | null {
  let found: Node | null = joined.get(mesh) ?? null;
  for (let n = mesh.parent; n && n !== root; n = n.parent) if (whole.has(n)) found = n;
  return found;
}

/**
 * How whole each part under `root` is drawn, the eye at `eye`; a part missing from the map is whole. A `giant`'s thick
 * limbs fade from further off (occlusion.ts' LENS_BULK).
 */
export function lensFade(root: Node, eye: Vec3, giant = false): Map<AbstractMesh, number> {
  const own = new Map<AbstractMesh, number>(), group = new Map<Node, number>(), groupOf = new Map<AbstractMesh, Node>();
  const meshes = root.getChildMeshes();
  followJoints(meshes);
  for (const mesh of meshes) {
    // A held weapon is never faded: it's cut at the lens instead (lensCut.ts).
    if (cutsAtLens(mesh)) continue;
    // Where its part is this frame: the pose was just set, the render hasn't placed it yet.
    mesh.computeWorldMatrix(true);
    const g = wholeOver(mesh, root), box = mesh.getBoundingInfo().boundingBox;
    // A broad head keeps its world box (it fades while it covers the view); any other part goes by its own box, so a
    // long limb swung across (a giant's arm) isn't measured by the far larger world box around it.
    const s = g && exact.has(g) ? smoothstep(LENS_FADE.goneM, LENS_FADE.clearM, toPart(eye, mesh))
      : g ? lensShown(eye, box.minimumWorld, box.maximumWorld)
      : bulkShown(toPosed(eye, mesh), giant ? bulkOf(box) : 0);
    own.set(mesh, s);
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

const trunks = new WeakMap<Node, AbstractMesh>();
/** The biggest part under `root`, by its box: the body its limbs hang off. Kept once found, while it's there. */
export function trunkOf(root: Node): AbstractMesh | null {
  const known = trunks.get(root);
  if (known && !known.isDisposed()) return known;
  let best: AbstractMesh | null = null, most = 0;
  for (const mesh of root.getChildMeshes()) {
    if (cutsAtLens(mesh)) continue;
    const { x, y, z } = mesh.getBoundingInfo().boundingBox.extendSize, size = x * y * z;
    if (size > most) [best, most] = [mesh, size];
  }
  if (best) trunks.set(root, best);
  return best;
}

/**
 * How far the eye is from the trunk under `root`, or the space down under it: among its legs is as good as inside (a
 * giant's stand well apart).
 */
export function toTrunk(eye: Vec3, root: Node): number {
  const trunk = trunkOf(root);
  if (!trunk) return Infinity;
  trunk.computeWorldMatrix(true);
  followJoints([trunk]);
  return Math.min(...(posedBoxes(trunk) ?? [trunk.getBoundingInfo().boundingBox]).map((box) =>
    toOrientedBox({ x: eye.x, y: Math.max(eye.y, box.centerWorld.y), z: eye.z }, box)));
}
