/**
 * A loot pile in a fight: a small tied sack, a bone sticking out of its neck, knee high on the floor, cel shaded and
 * outlined like the fighters, with a small glint over it so it's found from across the arena. Walking onto it, it fades
 * out screen-door (it would stand through your legs, or under your hands in first person), and it's whole again a
 * step away. The overworld keeps its pixel sprite. Only drawing changes.
 */
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { smoothstep, type Vec3 } from "@infinite-tower/shared";
import type { Cards, HeldCard } from "./fx/cards.js";
import { markToon } from "../toon/marks.js";
import type { ToonMesh } from "../toon/fighters.js";
import { FIGHTER_RAMPS } from "../toon/palette.js";

/** On the ground, from your body's middle to the sack's: gone this near (you stand on it), whole from `clearM`. */
export const PILE_NEAR = { goneM: 0.3, clearM: 0.7 } as const;
const GLINT = { atM: 0.66, sizeM: 0.07, swellM: 0.035, alpha: 0.85, periodS: 1.6 } as const;
const GLINT_COLOUR = [1, 0.9, 0.62] as const;

/** How whole a pile at `at` is drawn with your body at `me` (null: no player of yours in the fight). */
export function pileShown(me: Vec3 | null, at: Vec3): number {
  if (!me) return 1;
  return smoothstep(PILE_NEAR.goneM, PILE_NEAR.clearM, Math.hypot(me.x - at.x, me.z - at.z));
}

export interface PileDrop { id: number; x: number; y: number; z: number }

export interface PileSacks {
  /** Shows exactly these piles (y: the floor under each), faded by your body at `me`. */
  sync(drops: readonly PileDrop[], me: Vec3 | null): void;
  dispose(): void;
}

interface Sack { root: TransformNode; parts: AbstractMesh[]; glint: HeldCard | null; yaw: number }

const tone = (hex: string) => Color3.FromHexString(hex);

function toonMaterial(scene: Scene, name: string, mid: string, shade: string): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = tone(mid);
  m.specularColor = Color3.Black();
  const s = tone(shade);
  markToon(m, { shadow: { r: s.r, g: s.g, b: s.b } });
  return m;
}

export function createPileSacks(
  scene: Scene, look: { toon: ToonMesh | null; castShadows(mesh: AbstractMesh): void; glint: Cards | null },
): PileSacks {
  // The sack is the overworld sprite's canvas; the cord and bone are the fighters' leather and bone.
  const canvas = toonMaterial(scene, "pile-canvas", "#a07f4f", "#6e5434");
  const cord = toonMaterial(scene, "pile-cord", FIGHTER_RAMPS.darkLeather.mid, FIGHTER_RAMPS.darkLeather.shade);
  const bone = toonMaterial(scene, "pile-bone", FIGHTER_RAMPS.bone.mid, FIGHTER_RAMPS.bone.shade);
  const sacks = new Map<number, Sack>();

  const make = (id: number): Sack => {
    const root = new TransformNode(`pile-${id}`, scene);
    const parts: Mesh[] = [];
    const part = (mesh: Mesh, material: StandardMaterial, x: number, y: number, z: number) => {
      mesh.material = material;
      mesh.position.set(x, y, z);
      mesh.parent = root;
      mesh.isPickable = false;
      parts.push(mesh);
      return mesh;
    };
    const body = part(MeshBuilder.CreateSphere(`pile-${id}-sack`, { diameter: 0.5, segments: 10 }, scene), canvas, 0, 0.16, 0);
    body.scaling.set(1, 0.72, 0.9);
    part(MeshBuilder.CreateCylinder(`pile-${id}-neck`, { height: 0.14, diameterTop: 0.09, diameterBottom: 0.2, tessellation: 10 }, scene),
      canvas, 0, 0.37, 0);
    part(MeshBuilder.CreateCylinder(`pile-${id}-mouth`, { height: 0.07, diameterTop: 0.17, diameterBottom: 0.08, tessellation: 10 }, scene),
      canvas, 0, 0.46, 0);
    const tie = part(MeshBuilder.CreateTorus(`pile-${id}-tie`, { diameter: 0.11, thickness: 0.035, tessellation: 12 }, scene),
      cord, 0, 0.41, 0);
    tie.rotation.z = 0.12;
    const shaft = part(MeshBuilder.CreateCylinder(`pile-${id}-bone`, { height: 0.3, diameter: 0.038, tessellation: 6 }, scene),
      bone, 0.06, 0.52, 0.01);
    shaft.rotation.z = -0.55;
    for (const [dx, dz] of [[0, 0.025], [0, -0.025]] as const) {
      part(MeshBuilder.CreateSphere(`pile-${id}-knob`, { diameter: 0.06, segments: 6 }, scene), bone, 0.137 + dx, 0.645, 0.01 + dz);
    }
    for (const mesh of parts) {
      look.castShadows(mesh);
      look.toon?.(mesh);
    }
    const glint = look.glint?.hold({ shape: "star", colour: GLINT_COLOUR }) ?? null;
    // Each pile turned its own way, so two side by side aren't twins.
    return { root, parts: root.getChildMeshes(false), glint, yaw: (id * 2.39996) % (2 * Math.PI) };
  };

  const drop = (sack: Sack) => {
    sack.glint?.drop();
    sack.root.dispose(false, false);
  };

  return {
    sync(drops, me) {
      for (const [id, sack] of sacks) {
        if (drops.some((d) => d.id === id)) continue;
        drop(sack);
        sacks.delete(id);
      }
      const pulse = 0.5 + 0.5 * Math.sin((Date.now() / 1000) * (2 * Math.PI / GLINT.periodS));
      for (const d of drops) {
        let sack = sacks.get(d.id);
        if (!sack) sacks.set(d.id, sack = make(d.id));
        sack.root.position.set(d.x, d.y, d.z);
        sack.root.rotation.y = sack.yaw;
        const shown = pileShown(me, d);
        sack.root.setEnabled(shown > 0);
        for (const mesh of sack.parts) mesh.visibility = shown;
        sack.glint?.place({ x: d.x, y: d.y + GLINT.atM, z: d.z }, GLINT.sizeM + GLINT.swellM * pulse, GLINT.alpha * shown);
      }
    },
    dispose() {
      for (const sack of sacks.values()) drop(sack);
      sacks.clear();
      for (const m of [canvas, cord, bone]) m.dispose(false, true);
    },
  };
}
