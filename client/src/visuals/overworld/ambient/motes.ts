/**
 * One batch of motes: a single quad drawn as thin instances with one shader, every mote moved on the GPU (shaders.ts).
 * The CPU only writes where emitters are, when the nearest ones change.
 */
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { seededRandom, type Vec3 } from "@infinite-tower/shared";
import { MOTE_FRAGMENT, MOTE_VERTEX } from "./shaders.js";

export interface MoteStyle {
  /** emit: rising from a spot; wrap: kept round the camera; flat: lying on the ground; still: a halo at a spot;
   * burst: once each, from the time given to `burst`. */
  mode: "emit" | "wrap" | "flat" | "still" | "burst";
  shape: "glow" | "spark" | "leaf" | "puff" | "pool";
  /** Adds light (fire, fireflies), or covers what's behind (smoke, leaves). */
  add: boolean;
  /** Lights what's under it instead (a pool of lamp light): the ground times (1 + colour), so it keeps its texture. */
  light?: boolean;
  /** Start and end size, metres (flat: the pool's width). */
  size: [number, number];
  colorA: Color3;
  colorB: Color3;
  /** Colour by the mote's seed rather than its age. */
  bySeed?: boolean;
  life?: number;
  /** Metres a second up (negative: falling). */
  rise?: number;
  spread?: number;
  /** Metres a second carried by the wind. */
  wind?: number;
  wobble?: number;
  /** Firefly blink rate (radians a second); 0: steady. */
  blink?: number;
  /** Leaf tumble rate. */
  spin?: number;
  flicker?: number;
  /** wrap: the box kept round the focus, metres (across, height, across), and how high above the ground it starts. */
  box?: [number, number, number];
  yFrom?: number;
  /** wrap: lie flat, as a low wisp over the ground, rather than face the camera (which would stand it in the ground). */
  lie?: boolean;
  /** Faded out between these distances from the camera, metres. */
  fade?: [number, number];
}

const UNIFORMS = [
  "viewProjection", "camRight", "camUp", "camPos", "focus", "box", "time", "life", "rise", "spread", "windAmt",
  "wobble", "blink", "spin", "flicker", "mode", "alpha", "yFrom", "size", "fade", "colorA", "colorB", "shape",
  "addMode", "bySeed", "lie",
];
const SHAPES = { glow: 0, spark: 1, leaf: 2, puff: 3, pool: 4 } as const;
const MODES = { emit: 0, wrap: 1, flat: 2, still: 3, burst: 4 } as const;

/** The camera's frame, shared by every batch: set once per frame by ambient.ts. */
export interface MoteFrame { time: number; right: Vector3; up: Vector3; camPos: Vector3; focus: Vector3 }

/**
 * Draws `mesh` as light falling on what's already there: colour = dst * src + dst (no Babylon mode has it, so it's
 * set just before the draw). The engine's cached mode is cleared after, so the next mesh sets its own again.
 */
function lightBlend(scene: Scene, mesh: Mesh, m: ShaderMaterial): void {
  const engine = scene.getEngine();
  const DST_COLOR = 0x0306, ONE = 1, ZERO = 0;
  m.alphaMode = Constants.ALPHA_MULTIPLY;
  mesh.onBeforeDrawObservable.add(() => engine.alphaState.setAlphaBlendFunctionParameters(DST_COLOR, ONE, ZERO, ONE));
  mesh.onAfterRenderObservable.add(() => {
    (engine as unknown as { _alphaMode: number[] })._alphaMode[0] = -1;
  });
}

export class Motes {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  /** x, y, z, strength (0 hides) for every mote; motes of one emitter are consecutive. */
  readonly origins: Float32Array;
  private count = 0;
  private next = 0;
  private readonly shadeA = new Color3();
  private readonly shadeB = new Color3();

  constructor(scene: Scene, name: string, readonly style: MoteStyle, readonly capacity: number, seedOf = 1) {
    this.mesh = MeshBuilder.CreatePlane(`ambient-${name}`, { size: 1 }, scene);
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.doNotSyncBoundingInfo = true;
    const m = new ShaderMaterial(`ambient-${name}`, scene, { vertexSource: MOTE_VERTEX, fragmentSource: MOTE_FRAGMENT }, {
      attributes: ["position", "origin", "seed"], uniforms: UNIFORMS, needAlphaBlending: true,
    });
    m.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    if (style.light) lightBlend(scene, this.mesh, m);
    m.disableDepthWrite = true;
    m.backFaceCulling = false;
    this.material = m;
    this.mesh.material = m;
    const rand = seededRandom(seedOf * 7919 + capacity);
    const seeds = new Float32Array(4 * capacity).map(() => rand());
    this.origins = new Float32Array(4 * capacity);
    const matrices = new Float32Array(16 * capacity);
    for (let i = 0; i < capacity; i++) matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 16 * i);
    this.mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
    this.mesh.thinInstanceSetBuffer("seed", seeds, 4, true);
    this.mesh.thinInstanceSetBuffer("origin", this.origins, 4, false);
    this.setCount(0);
    const s = style;
    m.setFloat("mode", MODES[s.mode]);
    m.setFloat("shape", SHAPES[s.shape]);
    m.setFloat("addMode", s.add ? 1 : 0);
    m.setFloat("bySeed", s.bySeed ? 1 : 0);
    m.setFloat("lie", s.lie ? 1 : 0);
    m.setVector2("size", new Vector2(...s.size));
    m.setColor3("colorA", s.colorA);
    m.setColor3("colorB", s.colorB);
    m.setFloat("life", s.life ?? 1);
    m.setFloat("rise", s.rise ?? 0);
    m.setFloat("spread", s.spread ?? 0);
    m.setFloat("windAmt", s.wind ?? 0);
    m.setFloat("wobble", s.wobble ?? 0);
    m.setFloat("blink", s.blink ?? 0);
    m.setFloat("spin", s.spin ?? 0);
    m.setFloat("flicker", s.flicker ?? 0);
    m.setVector3("box", new Vector3(...(s.box ?? [1, 1, 1])));
    m.setFloat("yFrom", s.yFrom ?? 0);
    m.setVector2("fade", new Vector2(...(s.fade ?? [40, 55])));
    m.setFloat("alpha", 1);
    if (s.mode === "wrap") this.origins.fill(1);
  }

  /** How many motes are drawn (the rest of the capacity costs nothing). */
  setCount(n: number): void {
    this.count = Math.max(0, Math.min(this.capacity, Math.floor(n)));
    this.mesh.thinInstanceCount = this.count;
    this.mesh.setEnabled(this.count > 0);
    if (this.style.mode === "wrap") this.mesh.thinInstanceBufferUpdated("origin");
  }

  get drawn(): number {
    return this.count;
  }

  /** Writes `per` motes for each spot (x, y, z, strength); the count follows. */
  place(spots: readonly { x: number; y: number; z: number }[], order: readonly number[], per: number, strength = 1): void {
    const o = this.origins;
    let k = 0;
    for (const i of order) {
      const s = spots[i]!;
      for (let j = 0; j < per && k < this.capacity; j++, k++) {
        o[4 * k] = s.x; o[4 * k + 1] = s.y; o[4 * k + 2] = s.z; o[4 * k + 3] = strength;
      }
    }
    this.mesh.thinInstanceBufferUpdated("origin");
    this.setCount(k);
  }

  /** burst: `per` motes from `at`, starting at `time`, into the ring's next slots (the count stays full). */
  burst(at: Vec3, time: number, per: number): void {
    const o = this.origins;
    for (let j = 0; j < per; j++) {
      const k = this.next;
      this.next = (this.next + 1) % this.capacity;
      o[4 * k] = at.x; o[4 * k + 1] = at.y; o[4 * k + 2] = at.z; o[4 * k + 3] = time;
    }
    this.mesh.thinInstanceBufferUpdated("origin");
    if (this.count !== this.capacity) this.setCount(this.capacity);
  }

  frame(f: MoteFrame, alpha: number): void {
    const m = this.material;
    m.setFloat("time", f.time);
    m.setVector3("camRight", f.right);
    m.setVector3("camUp", f.up);
    m.setVector3("camPos", f.camPos);
    m.setVector3("focus", f.focus);
    m.setFloat("alpha", alpha);
    const on = this.count > 0 && alpha > 0.002;
    if (this.mesh.isEnabled() !== on) this.mesh.setEnabled(on);
  }

  /** Covering motes (smoke, leaves, mist) darken with the light round them: `light` 0..1, times their own colour. */
  shade(light: number): void {
    this.style.colorA.scaleToRef(light, this.shadeA);
    this.style.colorB.scaleToRef(light, this.shadeB);
    this.material.setColor3("colorA", this.shadeA);
    this.material.setColor3("colorB", this.shadeB);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
  }
}
