/**
 * First person's lens fade (occlusion.ts' LENS_FADE): how whole each part of another fighter is drawn with the eye
 * where it is. Each part goes by its own nearness, but a node marked `fadesWhole` (a head) fades as one, by its part
 * nearest the eye: its eyes, ears and jaw go with the snout, never left floating solid. Only drawing changes.
 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Node } from "@babylonjs/core/node.js";
import type { Vec3 } from "@infinite-tower/shared";
import { lensShown } from "./occlusion.js";

const whole = new WeakSet<Node>();

/** Marks a node whose parts (all of them, however deep) fade at the lens as one: a head. */
export function fadesWhole<T extends Node>(node: T): T {
  whole.add(node);
  return node;
}

/** The outermost node marked whole that `mesh` hangs under, short of `root`. */
function wholeOver(mesh: AbstractMesh, root: Node): Node | null {
  let found: Node | null = null;
  for (let n = mesh.parent; n && n !== root; n = n.parent) if (whole.has(n)) found = n;
  return found;
}

/** How whole each part under `root` is drawn, the eye at `eye`; a part missing from the map is whole. */
export function lensFade(root: Node, eye: Vec3): Map<AbstractMesh, number> {
  const own = new Map<AbstractMesh, number>(), group = new Map<Node, number>(), groupOf = new Map<AbstractMesh, Node>();
  for (const mesh of root.getChildMeshes()) {
    // Where its part is this frame: the pose was just set, the render hasn't placed it yet.
    mesh.computeWorldMatrix(true);
    const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox;
    const s = lensShown(eye, minimumWorld, maximumWorld);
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
