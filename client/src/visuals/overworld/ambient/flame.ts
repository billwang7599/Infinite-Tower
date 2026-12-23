/**
 * The campfires' flames: one quad a fire, thin instances of one mesh, drawn by a procedural cel-banded shader over
 * the pixel fire, leaning a little with the wind.
 */
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { MoteFrame } from "./motes.js";
import { FLAME_FRAGMENT, FLAME_VERTEX } from "./shaders.js";

/**
 * Metres: the tongue's width and height, its foot this high (on the pixel fire's logs), drawn this far toward the
 * camera so it lies over the pixel fire rather than behind it; `pixels` is the pixel fire's grid across the tongue
 * (its sprite is 24 pixels over 1.4 m), so the flame steps in the same pixels.
 */
const FLAME = { width: 0.7, height: 1.1, baseY: 0.28, toCamera: 0.22, pixels: 11 };
/**
 * A cel flame laid over the pixel fire, so where one is drawn it replaces the pixel flame as one shape: a pale
 * yellow core, an orange body and a red edge. Fire is its own light: kept full bright at any hour, and a little
 * past white in the core so the bloom catches it.
 */
const COLORS = { core: new Color3(0.98, 0.84, 0.42), mid: new Color3(0.93, 0.44, 0.07), edge: new Color3(0.72, 0.14, 0.03) };

export class Flames {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  private readonly origins: Float32Array;
  readonly up = new Vector3(0, 1, 0);

  constructor(scene: Scene, readonly capacity: number) {
    this.mesh = MeshBuilder.CreatePlane("ambient-flames", { size: 1 }, scene);
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    const m = new ShaderMaterial("ambient-flames", scene, { vertexSource: FLAME_VERTEX, fragmentSource: FLAME_FRAGMENT }, {
      attributes: ["position", "origin", "seed"],
      uniforms: ["viewProjection", "camRight", "flameUp", "camPos", "size", "fade", "time", "core", "mid", "edge", "toCamera", "pixels"],
      needAlphaBlending: true,
    });
    m.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    m.disableDepthWrite = true;
    m.backFaceCulling = false;
    m.setVector2("size", new Vector2(FLAME.width, FLAME.height));
    m.setVector2("fade", new Vector2(40, 55));
    m.setFloat("toCamera", FLAME.toCamera);
    m.setVector2("pixels", new Vector2(FLAME.pixels, Math.round((FLAME.pixels * FLAME.height) / FLAME.width)));
    m.setColor3("core", COLORS.core);
    m.setColor3("mid", COLORS.mid);
    m.setColor3("edge", COLORS.edge);
    this.material = m;
    this.mesh.material = m;
    this.origins = new Float32Array(4 * capacity);
    const matrices = new Float32Array(16 * capacity);
    for (let i = 0; i < capacity; i++) matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 16 * i);
    this.mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
    this.mesh.thinInstanceSetBuffer("seed", new Float32Array(4 * capacity).map((_, i) => (i * 0.618) % 1), 4, true);
    this.mesh.thinInstanceSetBuffer("origin", this.origins, 4, false);
    this.mesh.thinInstanceCount = 0;
  }

  /** Fires at `spots[order[...]]` (their ground centre). */
  place(spots: readonly Vec3[], order: readonly number[]): void {
    let k = 0;
    for (const i of order) {
      if (k >= this.capacity) break;
      const s = spots[i]!;
      this.origins.set([s.x, FLAME.baseY, s.z, 1], 4 * k++);
    }
    this.mesh.thinInstanceBufferUpdated("origin");
    this.mesh.thinInstanceCount = k;
    this.mesh.setEnabled(k > 0);
  }

  frame(f: MoteFrame, flameUp: Vector3): void {
    const m = this.material;
    m.setFloat("time", f.time);
    m.setVector3("camRight", f.right);
    m.setVector3("flameUp", flameUp);
    m.setVector3("camPos", f.camPos);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
  }
}
