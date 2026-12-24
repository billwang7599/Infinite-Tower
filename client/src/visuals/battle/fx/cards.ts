import { Constants } from "@babylonjs/core/Engines/constants.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { smoothstep } from "@infinite-tower/shared";
import { LENS_FADE } from "../occlusion.js";
import { drawOnTop } from "../pixel.js";
import { cardAlpha, cardSizeM, stepCard, type CardMotion } from "./motion.js";
import type { CardShape, Rgb } from "./recipes.js";

/**
 * Pooled cards: one quad each, turned to the camera (or laid flat, or stretched along a way) in the vertex shader, and
 * shaped in the fragment shader, clean-edged for the cel look: a four-point star, a thin ring, a streak, a shard, a
 * soft dot, a lumpy dust puff, a tongue of flame. Every shape is nothing at its quad's edge, so no halo is ever cut off square. Glow
 * cards add light, but a flame covers what's behind it (added to bright ground, fire goes pale and pink); matte ones
 * (dust) cover too, and are lit. Both shaders are compiled at load.
 */
/**
 * No card washes over the view: one whose near edge (its centre less half its size) comes within LENS_FADE of the
 * eye fades out, gone at the lens (a hit beside the eye, backed to the wall with a foe circling by it); one a little
 * further off stays whole. The shader below does the same sum.
 */
export const cardLensShown = (eyeToCentreM: number, sizeM: number): number =>
  smoothstep(LENS_FADE.goneM, LENS_FADE.clearM, eyeToCentreM - sizeM / 2);

const SHAPE_ID: Record<CardShape, number> = { star: 0, ring: 1, streak: 2, shard: 3, dot: 4, puff: 5, flame: 6 };

const VERTEX = `
precision highp float;
attribute vec3 position;
// Per card: (centre, size), (way, stretch), (colour, alpha), (flat, spin, shape, how much of its life's fade is left).
attribute vec4 card0;
attribute vec4 card1;
attribute vec4 card2;
attribute vec4 card3;
uniform mat4 view;
uniform mat4 viewProjection;
varying vec2 vUv;
varying vec4 vColour;
varying float vShape;
varying vec2 vUp;
varying float vLeft;
void main() {
  vec3 center = card0.xyz, along = card1.xyz;
  float size = card0.w, stretch = card1.w, spin = card3.y;
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]);
  vec3 up = vec3(view[0][1], view[1][1], view[2][1]);
  vec3 ahead = vec3(view[0][2], view[1][2], view[2][2]);
  vec3 ax = right, ay = up;
  if (card3.x > 0.5) { ax = vec3(1.0, 0.0, 0.0); ay = vec3(0.0, 0.0, 1.0); }
  else if (stretch > 0.0) {
    vec3 a = along - ahead * dot(along, ahead);
    if (dot(a, a) > 1e-6) { ax = normalize(a); ay = normalize(cross(ahead, ax)); }
  }
  float c = cos(spin), s = sin(spin);
  vec2 p = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  // A streak is size long each way and a stretch-th of that thick.
  vec3 wpos = center + (ax * p.x + ay * p.y / max(1.0, stretch)) * size;
  vUv = position.xy;
  // The card's own up, in its spun coordinates: a puff is lit from above whichever way it's turned.
  vUp = vec2(s, c);
  vLeft = card3.w;
  vColour = card2;
  float lensM = length((view * vec4(center, 1.0)).xyz) - size * 0.5;
  vColour.a *= smoothstep(${LENS_FADE.goneM.toFixed(3)}, ${LENS_FADE.clearM.toFixed(3)}, lensM);
  vShape = card3.z;
  gl_Position = viewProjection * vec4(wpos, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
varying vec4 vColour;
varying float vShape;
varying vec2 vUp;
varying float vLeft;
float edge(float d) { return smoothstep(0.0, fwidth(d) * 1.5 + 0.002, d); }
void main() {
  vec2 u = vUv; float r = length(u), t = 0.0, hot = 0.0, tip = 0.0, shape = vShape, alpha = vColour.a;
  vec3 colour = vColour.rgb;
  if (shape < 0.5) {
    float rays = max(1.0 - abs(u.x) * 9.0 - abs(u.y), 0.0) + max(1.0 - abs(u.y) * 9.0 - abs(u.x), 0.0);
    float core = 1.0 - smoothstep(0.08, 0.32, r);
    t = max(core, rays) + 0.12 * (1.0 - smoothstep(0.0, 1.0, r)) * (1.0 - smoothstep(0.0, 1.0, r));
    hot = core;
  } else if (shape < 1.5) {
    float d = 0.045 - abs(r - 0.8);
    t = edge(d) + 0.22 * (1.0 - smoothstep(0.0, 0.14, abs(r - 0.8)));
    hot = edge(d - 0.025);
  } else if (shape < 2.5) {
    float hw = 0.42 * (1.0 - u.x * u.x);
    float d = hw - abs(u.y);
    t = edge(d) * smoothstep(-1.0, -0.4, u.x);
    hot = edge(d - hw * 0.55);
  } else if (shape < 3.5) {
    float d = min(u.y + 0.55, (1.0 - u.y) * 0.5 - abs(u.x));
    t = edge(d);
    hot = edge(d - 0.2) * 0.4;
  } else if (shape > 5.5) {
    // A tongue of flame: round at the foot, licking to a point that sways, its foot burning away as it
    // fades (by its life, not its brightness: dimmed by Reduce flashes, it's still a whole flame).
    float h = clamp((u.y + 0.85) / 1.75, 0.0, 1.0);
    float sway = 0.3 * h * h * sin(vUp.x * 9.0 + h * 5.0 + vLeft * 6.0);
    float hw = 0.95 * sqrt(h) * (1.0 - h) * (1.0 + 0.18 * sin(h * 14.0 + vUp.x * 20.0 + vLeft * 9.0));
    float d = hw - abs(u.x - sway) - 0.5 * (1.0 - vLeft) * (1.0 - h);
    t = smoothstep(0.0, 0.09, d) * step(0.001, h) * step(h, 0.999);
    hot = smoothstep(0.1, 0.34, d) * (1.0 - smoothstep(0.35, 0.75, h));
    tip = max(smoothstep(0.45, 0.95, h), 0.7 * (1.0 - smoothstep(0.0, 0.16, d)));
    alpha = min(1.0, alpha * 1.8);
  } else if (shape > 4.5) {
    // A dust puff: a lumpy blob, lit on top and shaded under, that breaks into holes as it fades.
    float a = atan(u.y, u.x), lit = dot(u, vUp);
    float rim = 0.72 + 0.1 * sin(5.0 * a + 1.3) + 0.06 * sin(9.0 * a + 4.1);
    float holes = 0.5 + 0.25 * sin(u.x * 11.0 + 2.0) * sin(u.y * 13.0 + 0.7) + 0.25 * sin((u.x + u.y) * 7.0);
    t = edge(rim - r) * step(1.0 - alpha, holes + 0.15);
    hot = smoothstep(-0.1, 0.45, lit) - 0.6 * (1.0 - smoothstep(-0.55, 0.0, lit));
    alpha = min(1.0, alpha * 1.6);
  } else {
#ifdef MATTE
    t = edge(0.9 - r) * (0.7 + 0.3 * (1.0 - r));
#else
    // Light, soft all the way out: a bolt flying by the eye shows its wake and its pool on the floor large.
    t = 1.0 - smoothstep(0.1, 1.0, r);
    t *= t;
#endif
    hot = 1.0 - smoothstep(0.0, 0.45, r);
  }
  t = clamp(t, 0.0, 1.0) * (1.0 - smoothstep(0.9, 1.0, max(abs(u.x), abs(u.y))));
#ifdef MATTE
  vec3 shaded = shape > 4.5 ? colour * (0.78 + 0.34 * hot) : colour * (0.85 + 0.15 * hot);
  gl_FragColor = vec4(shaded, t * alpha);
#else
  // A flame: a yellow heart low in it, its own colour round that, darker and redder at its edge and tip. The rest go
  // white at the heart, a dot least: it's small, and its colour is all it tells.
  bool flame = shape > 5.5;
  vec3 heart = flame ? vec3(colour.r * 1.1, colour.r * 0.74, colour.r * 0.1) : vec3(max(colour.r, max(colour.g, colour.b)));
  vec3 c = mix(colour, heart, hot * (flame ? 1.0 : shape > 3.5 ? 0.3 : 0.6));
  if (flame) c = mix(c, colour * vec3(0.62, 0.3, 0.5), tip);
  // Premultiplied: with no alpha it only adds light.
  gl_FragColor = vec4(c * t * alpha, flame ? t * alpha : 0.0);
#endif
}`;

export interface CardSpawn {
  shape: CardShape;
  colour: Rgb;
  at: Vec3;
  fromM: number;
  toM: number;
  lifeS: number;
  matte?: boolean;
  flat?: boolean;
  /** Drawn over the fighters (contact flashes); otherwise depth-tested like the world. */
  onTop?: boolean;
  /** A streak's way (world), and how stretched it is. */
  along?: Vec3;
  stretch?: number;
  vel?: Vec3;
  gravityMps2?: number;
  delayS?: number;
  alpha?: number;
  spin?: number;
  home?: Vec3 | null;
  floorY?: number | null;
}

/** Which thin-instanced layer draws it: glow over the fighters, glow in the world, matte in the world. */
type Layer = 0 | 1 | 2;

interface Card extends CardMotion {
  layer: Layer;
  shape: number;
  colour: Rgb;
  along: Vec3;
  stretch: number;
  flat: boolean;
  spin: number;
}

/** A card kept until dropped (a glow pool under a skill), placed each frame. */
export interface HeldCard {
  place(at: Vec3, sizeM: number, alpha: number): void;
  drop(): void;
}

export interface Cards {
  spawn(c: CardSpawn): void;
  hold(c: Omit<CardSpawn, "at" | "fromM" | "toM" | "lifeS">): HeldCard | null;
  /** How many are alive. */
  live(): number;
  tick(dtS: number): void;
  clear(): void;
  /** Compiles both shaders now, so the first hit of a fight never stalls. */
  warm(): void;
}

const QUAD_INDICES = [0, 1, 2, 0, 2, 3];
/** The most cards a layer can hold (past every tier's cap, with room for held ones). */
const LAYER_CAP = 256;
const KINDS = ["card0", "card1", "card2", "card3"] as const;

interface LayerMesh { mesh: Mesh; data: Float32Array[]; count: number }

export function createCards(scene: Scene, maxCards: () => number): Cards {
  const make = (matte: boolean) => {
    const m = new ShaderMaterial(`fx-card${matte ? "-matte" : ""}`, scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, {
      attributes: ["position", ...KINDS],
      uniforms: ["view", "viewProjection"],
      defines: matte ? ["#define MATTE"] : [],
      needAlphaBlending: true,
    });
    m.alphaMode = matte ? Constants.ALPHA_COMBINE : Constants.ALPHA_PREMULTIPLIED_PORTERDUFF;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    return m;
  };
  const glow = make(false), matte = make(true);
  const layers: LayerMesh[] = ([[glow, true], [glow, false], [matte, false]] as const).map(([material, onTop], i) => {
    const mesh = new Mesh(`fx-cards-${i}`, scene), quad = new VertexData();
    quad.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
    quad.indices = QUAD_INDICES;
    quad.applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    if (onTop) drawOnTop(mesh);
    const identity = new Float32Array(LAYER_CAP * 16);
    for (let k = 0; k < LAYER_CAP; k++) identity.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], k * 16);
    mesh.thinInstanceSetBuffer("matrix", identity, 16, true);
    const data = KINDS.map((kind) => {
      const buffer = new Float32Array(LAYER_CAP * 4);
      mesh.thinInstanceSetBuffer(kind, buffer, 4, false);
      return buffer;
    });
    mesh.thinInstanceCount = 0;
    return { mesh, data, count: 0 };
  });
  const live: Card[] = [];

  // Written once a frame, just before drawing, so held cards placed during the frame are where they're drawn.
  const upload = () => {
    for (const l of layers) l.count = 0;
    for (const card of live) {
      const l = layers[card.layer]!, i = l.count;
      if (i >= LAYER_CAP) continue;
      l.count++;
      const [d0, d1, d2, d3] = l.data as [Float32Array, Float32Array, Float32Array, Float32Array], o = i * 4;
      d0[o] = card.pos.x; d0[o + 1] = card.pos.y; d0[o + 2] = card.pos.z; d0[o + 3] = cardSizeM(card);
      d1[o] = card.along.x; d1[o + 1] = card.along.y; d1[o + 2] = card.along.z; d1[o + 3] = card.stretch;
      d2[o] = card.colour[0]; d2[o + 1] = card.colour[1]; d2[o + 2] = card.colour[2]; d2[o + 3] = cardAlpha(card);
      d3[o] = card.flat ? 1 : 0; d3[o + 1] = card.spin; d3[o + 2] = card.shape; d3[o + 3] = card.alpha > 0 ? cardAlpha(card) / card.alpha : 0;
    }
    for (const l of layers) {
      l.mesh.thinInstanceCount = l.count;
      l.mesh.setEnabled(l.count > 0);
      if (l.count > 0) for (const kind of KINDS) l.mesh.thinInstanceBufferUpdated(kind);
    }
  };
  scene.onBeforeRenderObservable.add(upload);

  const remove = (card: Card) => {
    const i = live.indexOf(card);
    if (i < 0) return;
    live[i] = live[live.length - 1]!;
    live.pop();
  };

  const kit: Cards = {
    spawn(s) {
      if (live.length >= maxCards()) return;
      live.push({
        layer: s.matte ? 2 : s.onTop ? 0 : 1, shape: SHAPE_ID[s.shape], colour: s.colour,
        along: s.along ?? { x: 1, y: 0, z: 0 }, stretch: s.stretch ?? 0, flat: !!s.flat, spin: s.spin ?? 0,
        pos: { ...s.at }, vel: { ...(s.vel ?? { x: 0, y: 0, z: 0 }) }, gravityMps2: s.gravityMps2 ?? 0, ageS: s.delayS ? -1 : 0,
        lifeS: s.lifeS, delayS: s.delayS ?? 0, fromM: s.fromM, toM: s.toM, alpha: s.alpha ?? 1, home: s.home ?? null,
        start: s.home ? { ...s.at } : null, floorY: s.floorY ?? null,
      });
    },
    hold(s) {
      const before = live.length;
      kit.spawn({ ...s, at: { x: 0, y: -500, z: 0 }, fromM: 0, toM: 0, lifeS: Infinity });
      if (live.length === before) return null;
      const card = live[live.length - 1]!;
      return {
        place(at, sizeM, alpha) {
          Object.assign(card.pos, at);
          card.fromM = card.toM = sizeM;
          card.alpha = alpha;
        },
        drop: () => remove(card),
      };
    },
    live: () => live.length,
    tick(dtS) {
      for (let i = live.length - 1; i >= 0; i--) {
        if (stepCard(live[i]!, dtS)) continue;
        live[i] = live[live.length - 1]!;
        live.pop();
      }
    },
    clear() {
      live.length = 0;
    },
    warm() {
      for (const l of layers) (l.mesh.material as ShaderMaterial).forceCompilation(l.mesh, undefined, { useInstances: true });
    },
  };
  return kit;
}
