import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { loft, sectionAt, type Section } from "../../battle/person/loft.js";
import { sweep } from "../form.js";

/**
 * A plated Kobold's cuirass, in its chest's space, drawn on `torso` (the drawn torso's sections): a breastplate laid
 * close round the chest, squared off like plate, never a dish; a rolled rim at the neck; a ridge down its middle; two
 * lames below it over the belly, each a little proud of the one above, like the shoulder plates' lames. `belly` is how
 * far its pale front stands proud of the torso, which the plate must cover. Drawing only.
 */
export interface CuirassParts { plate: Mesh; rim: Mesh; ridge: Mesh; lames: Mesh[] }

/** How far round the torso each piece sits, as a share of the torso's own size. */
const PLATE_GROW = 1.05;
const RIM_GROW = 1.1;
const LAME_GROW = [1.08, 1.11] as const;

export function buildCuirass(scene: Scene, torso: readonly Section[], belly: (y: number) => number): CuirassParts {
  /** The torso's section at y, grown round it and pushed forward to clear the belly plates there. */
  const at = (y: number, grow: number): Section => {
    const t = sectionAt(torso, y), z = t.z * grow, front = (t.dz ?? 0) + z, clear = belly(y) + 0.012 * grow;
    return { y, x: t.x * grow, z, dz: (t.dz ?? 0) + Math.max(0, clear - front) };
  };
  const front = (y: number, grow: number): number => { const s = at(y, grow); return (s.dz ?? 0) + s.z; };
  const plate = loft(scene, "k-plate", [at(0.1, 0.99), at(0.13, PLATE_GROW), at(0.24, PLATE_GROW),
    at(0.36, PLATE_GROW), at(0.44, PLATE_GROW), at(0.48, 1.02)]);
  const rim = loft(scene, "k-plate-rim", [at(0.455, 1.03), at(0.475, RIM_GROW), at(0.5, 1.0)]);
  const ridgeAt = (y: number, out: number): Vec3 => ({ x: 0, y, z: front(y, PLATE_GROW) + out });
  const ridge = sweep(scene, "k-plate-ridge", [
    { at: ridgeAt(0.12, -0.004), r: 0.012, wide: 0.9, flat: 0.55 },
    { at: ridgeAt(0.24, 0.002), r: 0.014, wide: 0.9, flat: 0.55 },
    { at: ridgeAt(0.36, 0.002), r: 0.014, wide: 0.9, flat: 0.55 },
    { at: ridgeAt(0.45, -0.004), r: 0.012, wide: 0.9, flat: 0.55 },
  ], { smooth: 3, sides: 8, side: { x: 1, y: 0, z: 0 } });
  const lames = [
    loft(scene, "k-plate-lame", [at(0.05, 1.0), at(0.075, LAME_GROW[0]), at(0.12, LAME_GROW[0]), at(0.14, 1.0)]),
    loft(scene, "k-plate-lame", [at(-0.01, 1.0), at(0.015, LAME_GROW[1]), at(0.06, LAME_GROW[1]), at(0.08, 1.0)]),
  ];
  return { plate, rim, ridge, lames };
}
