import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { ArenaScene } from "../../battle/scene.js";
import type { Visual } from "../../visuals.js";
import { horn, mergeStill } from "../form.js";
import { boarVisualIn } from "../wild-boar/animation.js";
import { BOAR_MUZZLE, type BoarCoat, type BoarModel } from "../wild-boar/model.js";

const COAT: BoarCoat = { hide: "tuskerHide", bristle: "tuskerBristle", belly: "tuskerBelly", snout: "boarSnout", tusk: "boarTusk" };

/** How much bigger than a wild boar it's drawn. */
export const TUSKER_SIZE = 1.28;

/** What a boar's model stood at `z` (m, forward) is drawn at once grown, so its snout still ends where the fight has it. */
export const grownZ = (z: number, size = TUSKER_SIZE): number => (BOAR_MUZZLE.tipZ + z) / size - BOAR_MUZZLE.tipZ;

const at = (x: number, y: number, z: number) => ({ x, y, z });

/** What years have added: great curling tusks, one long since snapped short, and a shaggy mane down its whole back. */
function grown(ctx: ArenaScene, { head, trunk, materials }: BoarModel): void {
  const { scene, sky } = ctx, parts: Mesh[] = [];
  const named = (name: string) => materials.find((m) => m.name.startsWith(name))!;
  const part = (m: Mesh, under: Mesh | BoarModel["head"], material: string) => {
    m.parent = under;
    m.material = named(material);
    m.isPickable = false;
    parts.push(m);
  };
  part(horn(scene, "t-tusk", [at(0.15, -0.22, 0.72), at(0.29, -0.2, 0.86), at(0.4, 0, 0.95), at(0.38, 0.24, 0.92), at(0.28, 0.4, 0.8)], 0.075), head, "boar-tusk");
  part(horn(scene, "t-stub", [at(-0.15, -0.22, 0.72), at(-0.29, -0.19, 0.85), at(-0.36, -0.04, 0.9), at(-0.35, 0.02, 0.89)], 0.075), head, "boar-tusk");
  // Hair, not spikes: three ragged rows of it, thick and lying back over one another.
  for (let i = 0; i < 30; i++) {
    const row = (i % 3) - 1, z = 0.78 - i * 0.056, hump = Math.sin((Math.PI * (i + 4)) / 36), long = (0.13 + 0.15 * hump) * (i % 2 ? 1 : 0.8);
    const y = 0.33 + 0.21 * hump - Math.abs(row) * 0.05, x = row * 0.1;
    part(horn(scene, "t-mane", [at(x * 0.8, y - 0.06, z + 0.03), at(x * 1.15, y + long * 0.7, z - 0.12), at(x * 1.5, y + long * 0.85, z - 0.34)], 0.12,
      { flat: 0.6, side: at(0, 0, 1), sides: 7 }), trunk, "boar-dark");
  }
  // A beard under the jaw.
  for (let i = 0; i < 5; i++) {
    part(horn(scene, "t-beard", [at(((i % 2) - 0.5) * 0.12, -0.22, 0.5 - i * 0.1), at(((i % 2) - 0.5) * 0.14, -0.36, 0.44 - i * 0.1),
      at(((i % 2) - 0.5) * 0.1, -0.47, 0.32 - i * 0.1)], 0.08, { flat: 0.6, sides: 7 }), head, "boar-dark");
  }
  for (const p of mergeStill(parts, new Set())) sky.castShadows(p);
}

const boar = boarVisualIn(COAT);
type Drawn = ReturnType<typeof boar.spawn>;
/** Where the boar's own drawing left each one, before it was grown. */
const stood = new WeakMap<BoarModel, number>();

/** The wild boar's drawing and poses, grown: only its size, its tusks and its coat are its own. */
export const oldTuskerVisual: Visual<Drawn> = {
  ...boar,
  spawn(ctx, world, e) {
    const f = boar.spawn(ctx, world, e);
    f.drawing.root.scaling.setAll(TUSKER_SIZE);
    grown(ctx, f.drawing);
    return f;
  },
  frame(f, world, e, dt) {
    const { model } = f.drawing;
    model.position.z = stood.get(f.drawing) ?? model.position.z;
    boar.frame(f, world, e, dt);
    stood.set(f.drawing, model.position.z);
    model.position.z = grownZ(model.position.z);
  },
};
