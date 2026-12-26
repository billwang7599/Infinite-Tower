import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Observer } from "@babylonjs/core/Misc/observable.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { PersonModel } from "./person/model.js";
import { seeThrough } from "./seeThrough.js";
import { headBall, headDrawn, headFadePart, headMeshes, headPartSeen, neckMeshes, type HeadFadePart } from "./selfFade.js";

/**
 * Your own head as the head fade needs it (selfFade.ts), found once per model: its parts and neck, everything drawn
 * for them with the band each takes, and its ball. Outline hulls come later, as a part is first drawn: each new mesh named as a hull (toon/fighters.ts names
 * them; the scene tells of one a moment after) is checked once, next time the head is asked for, instead of the whole head being searched again every frame. The ball is measured once in the head
 * joint's own space (the head is rigid on it) and placed each frame by that joint alone.
 */
export interface SelfHead {
  readonly of: PersonModel;
  /** The face, ears and hair; with the neck, all that fades. */
  readonly parts: readonly AbstractMesh[];
  /** Everything drawn for the faded parts (their hulls too), and each one's band, in step. */
  readonly drawn: AbstractMesh[];
  readonly bands: HeadFadePart[];
  /** Its middle and radius now. */
  ball(): { at: Vec3; radiusM: number } | null;
  /** Draws it this whole: 1 as any part is, less blended over what's behind it (seeThrough.ts). */
  show(seen: number): void;
  dispose(): void;
}

const HULL_SUFFIX = "-outline";
const toLocal = new Matrix(), at = new Vector3();

export function selfHead(model: PersonModel): SelfHead {
  const { joints } = model, head = joints.head, parts = headMeshes(model.meshes, joints);
  const neck = neckMeshes(model.meshes, joints), faded = [...parts, ...neck];
  const drawn = headDrawn(faded), bands = drawn.map((m) => headFadePart(m, neck));
  const known = new Set<AbstractMesh>(drawn);
  const added: AbstractMesh[] = [];
  const scene = head.getScene();
  const watching: Observer<AbstractMesh> | null = scene.onNewMeshAddedObservable.add((mesh) => {
    if (mesh.name.endsWith(HULL_SUFFIX)) added.push(mesh);
  });
  /** New hulls under the faded parts: parented only after they're added, so checked later, each once. */
  const takeAdded = () => {
    for (const mesh of added.splice(0)) {
      if (known.has(mesh) || mesh.isDisposed() || !faded.some((p) => mesh.parent === p)) continue;
      known.add(mesh);
      drawn.push(mesh);
      bands.push(headFadePart(mesh, neck));
    }
  };
  const glass = seeThrough(scene);
  let local: { at: Vector3; radiusM: number } | null = null;
  return {
    of: model, parts,
    get drawn() { takeAdded(); return drawn; },
    get bands() { takeAdded(); return bands; },
    ball() {
      head.computeWorldMatrix(true);
      if (!local) {
        const now = headBall(parts);
        if (!now) return null;
        head.getWorldMatrix().invertToRef(toLocal);
        local = { at: Vector3.TransformCoordinates(new Vector3(now.at.x, now.at.y, now.at.z), toLocal), radiusM: now.radiusM };
      }
      Vector3.TransformCoordinatesToRef(local.at, head.getWorldMatrix(), at);
      return { at: { x: at.x, y: at.y, z: at.z }, radiusM: local.radiusM };
    },
    show(seen) {
      takeAdded();
      glass.show(seen >= 1 ? null : drawn.map((mesh, i) => ({ mesh, seen: headPartSeen(bands[i] ?? "face", seen) })));
    },
    dispose() { glass.dispose(); scene.onNewMeshAddedObservable.remove(watching); },
  };
}
