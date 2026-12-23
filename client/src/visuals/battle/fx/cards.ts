import { Constants } from "@babylonjs/core/Engines/constants.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { drawOnTop } from "../pixel.js";
import { cardAlpha, cardSizeM, stepCard, type CardMotion } from "./motion.js";
import type { CardShape, Rgb } from "./recipes.js";

/**
 * Pooled cards: one quad each, turned to the camera (or laid flat, or stretched along a way) in the vertex shader, and
 * shaped in the fragment shader, clean-edged for the cel look: a four-point star, a thin ring, a streak, a shard, a
 * soft dot. Glow cards add light; matte ones (dust) cover what's behind. Both shaders are compiled at load.
 */
const SHAPE_ID: Record<CardShape, number> = { star: 0, ring: 1, streak: 2, shard: 3, dot: 4 };

const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 view;
uniform mat4 viewProjection;
uniform vec3 center;
uniform vec3 along;
uniform float size;
uniform float stretch;
uniform float flatOn;
uniform float spin;
varying vec2 vUv;
void main() {
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]);
  vec3 up = vec3(view[0][1], view[1][1], view[2][1]);
  vec3 ahead = vec3(view[0][2], view[1][2], view[2][2]);
  vec3 ax = right, ay = up;
  if (flatOn > 0.5) { ax = vec3(1.0, 0.0, 0.0); ay = vec3(0.0, 0.0, 1.0); }
  else if (stretch > 0.0) {
    vec3 a = along - ahead * dot(along, ahead);
    if (dot(a, a) > 1e-6) { ax = normalize(a); ay = normalize(cross(ahead, ax)); }
  }
  float c = cos(spin), s = sin(spin);
  vec2 p = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  // A streak is size long each way and a stretch-th of that thick.
  vec3 wpos = center + (ax * p.x + ay * p.y / max(1.0, stretch)) * size;
  vUv = position.xy;
  gl_Position = viewProjection * vec4(wpos, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec3 colour;
uniform float alpha;
uniform float shape;
float edge(float d) { return smoothstep(0.0, fwidth(d) * 1.5 + 0.002, d); }
void main() {
  vec2 u = vUv; float r = length(u), t = 0.0, hot = 0.0;
  if (shape < 0.5) {
    float rays = max(1.0 - abs(u.x) * 9.0 - abs(u.y), 0.0) + max(1.0 - abs(u.y) * 9.0 - abs(u.x), 0.0);
    float core = 1.0 - smoothstep(0.08, 0.32, r);
    t = max(core, rays) + 0.12 * (1.0 - smoothstep(0.0, 1.0, r)) * (1.0 - smoothstep(0.0, 1.0, r));
    hot = core;
  } else if (shape < 1.5) {
    float d = 0.07 - abs(r - 0.88);
    t = edge(d) + 0.25 * (1.0 - smoothstep(0.0, 0.2, abs(r - 0.88)));
    hot = edge(d - 0.035);
  } else if (shape < 2.5) {
    float hw = 0.42 * (1.0 - u.x * u.x);
    float d = hw - abs(u.y);
    t = edge(d) * smoothstep(-1.0, -0.4, u.x);
    hot = edge(d - hw * 0.55);
  } else if (shape < 3.5) {
    float d = min(u.y + 0.55, (1.0 - u.y) * 0.5 - abs(u.x));
    t = edge(d);
    hot = edge(d - 0.2) * 0.4;
  } else {
#ifdef MATTE
    t = edge(0.9 - r) * (0.7 + 0.3 * (1.0 - r));
#else
    t = 1.0 - smoothstep(0.55, 1.0, r);
#endif
    hot = 1.0 - smoothstep(0.0, 0.45, r);
  }
  t = clamp(t, 0.0, 1.0);
#ifdef MATTE
  gl_FragColor = vec4(colour * (0.85 + 0.15 * hot), t * alpha);
#else
  vec3 c = mix(colour, vec3(max(colour.r, max(colour.g, colour.b))), hot * 0.6);
  gl_FragColor = vec4(c * t * alpha, t * alpha);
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

interface Card extends CardMotion {
  mesh: Mesh;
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

export function createCards(scene: Scene, maxCards: () => number): Cards {
  const make = (matte: boolean) => {
    const m = new ShaderMaterial(`fx-card${matte ? "-matte" : ""}`, scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, {
      attributes: ["position"],
      uniforms: ["view", "viewProjection", "center", "along", "size", "stretch", "flatOn", "spin", "colour", "alpha", "shape"],
      defines: matte ? ["#define MATTE"] : [],
      needAlphaBlending: true,
    });
    m.alphaMode = matte ? Constants.ALPHA_COMBINE : Constants.ALPHA_ONEONE;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.onBindObservable.add((mesh) => {
      const card = mesh.metadata as Card | null, fx = m.getEffect();
      if (!card || !fx) return;
      fx.setFloat3("center", card.pos.x, card.pos.y, card.pos.z);
      fx.setFloat3("along", card.along.x, card.along.y, card.along.z);
      fx.setFloat("size", cardSizeM(card));
      fx.setFloat("stretch", card.stretch);
      fx.setFloat("flatOn", card.flat ? 1 : 0);
      fx.setFloat("spin", card.spin);
      fx.setFloat3("colour", card.colour[0], card.colour[1], card.colour[2]);
      fx.setFloat("alpha", cardAlpha(card));
      fx.setFloat("shape", card.shape);
    });
    return m;
  };
  const glow = make(false), matte = make(true);
  const template = new Mesh("fx-card", scene), data = new VertexData();
  data.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
  data.indices = QUAD_INDICES;
  data.applyToMesh(template);
  template.setEnabled(false);
  const idle: Mesh[] = [], live: Card[] = [];

  const take = (): Mesh => {
    const mesh = idle.pop() ?? template.clone("fx-card");
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.setEnabled(true);
    return mesh;
  };
  const give = (card: Card) => {
    card.mesh.setEnabled(false);
    card.mesh.metadata = null;
    idle.push(card.mesh);
  };

  const kit: Cards = {
    spawn(s) {
      if (live.length >= maxCards()) return;
      const mesh = take();
      mesh.material = s.matte ? matte : glow;
      mesh.renderingGroupId = 0;
      if (s.onTop) drawOnTop(mesh);
      const card: Card = {
        mesh, shape: SHAPE_ID[s.shape], colour: s.colour, along: s.along ?? { x: 1, y: 0, z: 0 },
        stretch: s.stretch ?? 0, flat: !!s.flat, spin: s.spin ?? 0,
        pos: { ...s.at }, vel: { ...(s.vel ?? { x: 0, y: 0, z: 0 }) }, gravityMps2: s.gravityMps2 ?? 0, ageS: s.delayS ? -1 : 0,
        lifeS: s.lifeS, delayS: s.delayS ?? 0, fromM: s.fromM, toM: s.toM, alpha: s.alpha ?? 1, home: s.home ?? null,
        start: s.home ? { ...s.at } : null, floorY: s.floorY ?? null,
      };
      mesh.metadata = card;
      live.push(card);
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
        drop() {
          const i = live.indexOf(card);
          if (i < 0) return;
          give(card);
          live[i] = live[live.length - 1]!;
          live.pop();
        },
      };
    },
    live: () => live.length,
    tick(dtS) {
      for (let i = live.length - 1; i >= 0; i--) {
        const card = live[i]!;
        if (stepCard(card, dtS)) continue;
        give(card);
        live[i] = live[live.length - 1]!;
        live.pop();
      }
    },
    clear() {
      for (const card of live) give(card);
      live.length = 0;
    },
    warm() {
      const mesh = take();
      for (const m of [glow, matte]) m.forceCompilation(mesh);
      mesh.setEnabled(false);
      idle.push(mesh);
    },
  };
  return kit;
}
