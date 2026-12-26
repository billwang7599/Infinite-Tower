import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import type { Scene } from "@babylonjs/core/scene.js";
import {
  releaseTime, SKILL_EFFECTS, SkillObject, type BodyData, type Reaction, type SkillElement, type SkilledData,
  type SkillObjectData, type Vec3,
} from "@infinite-tower/shared";
import type { Visual } from "../visuals.js";
import type { HeldCard } from "./fx/cards.js";
import { createFx, type FxKit } from "./fx/kit.js";
import { GATHER, WAKE } from "./fx/skillFx.js";
import type { ArenaScene } from "./scene.js";
import {
  createArcs, createSkillParticles, createSkillShaders, lookOf, particleKeysOf, SHADER_LOOKS, type Arcs,
  type LookKey, type ShaderMode, type SkillParticles, type SkillShaders,
} from "./skillLooks.js";

const CHANT_RADIUS_M = 1.3;
const CHANT_WISPS_PER_S = 20;
const CLOUD_ALPHA = 0.3;
const PULSE_TIME_S = 0.35;
// Where the sword sits on the battle sprite, from its body's centre, along the camera's right.
const SWORD_SIDE_M = 0.45;
const SWORD_UP_M = 0.25;
const SHARD_COUNT = 7;
/** A skill's light pool on the floor, as a share of its reach, and how bright. */
const POOL_SHARE = 2.2;
const POOL_MIN_M = 0.6;
const POOL_ALPHA = 0.55;
// A cloud's pool stays inside where it hurts, so its light never shows harm that isn't there.
const CLOUD_POOL_SHARE = 0.9;
const SPARK_COUNT = 24;

export interface SkillKit {
  shaders: SkillShaders;
  particles: SkillParticles;
  arcs: Arcs;
  bursts: Bursts;
  fx: FxKit;
  floorY(at: Vec3): number;
  slashFor(look: LookKey | null): StandardMaterial;
  tick(dtS: number): void;
  clear(): void;
}

export function createSkillKit(
  scene: Scene, floorY: (at: Vec3) => number, plainSlash: StandardMaterial,
): SkillKit {
  const shaders = createSkillShaders(scene);
  const particles = createSkillParticles(scene);
  const arcs = createArcs(scene);
  const fx = createFx(scene, floorY);
  const bursts = createBursts(shaders, particles, arcs, floorY, fx);
  const slashes = new Map<LookKey, StandardMaterial>();
  return {
    shaders, particles, arcs, bursts, fx, floorY,
    slashFor(look) {
      if (look === null) return plainSlash;
      let m = slashes.get(look);
      if (!m) {
        m = plainSlash.clone(`slash-${look}`);
        m.emissiveColor = look === "darkness" ? new Color3(1, 0.3, 1.8) : SHADER_LOOKS[look].core.scale(1.2);
        slashes.set(look, m);
      }
      return m;
    },
    tick(dtS) {
      shaders.tick(dtS);
      particles.tick(dtS);
      arcs.tick(dtS);
      bursts.tick(dtS);
      fx.tick(dtS);
    },
    clear() {
      fx.clear();
      bursts.clear();
      arcs.clear();
      particles.clear();
    },
  };
}

/** `gatherS`: until the next mote of light is drawn in (fx/skillFx.ts). */
export interface ChantCircle { look: LookKey; disc: Mesh; motes: ParticleSystem; gatherS: number }

/** Where the chant's light gathers, up from the body's centre (m): the chest. */
const GATHER_UP_M = 0.25;

export function drawChantCircle(
  kit: SkillKit, c: ChantCircle | null, skilled: SkilledData, body: BodyData, node: TransformNode,
): ChantCircle | null {
  const skill = skilled.casting;
  if (!skilled.chanting && !skill) return dropChantCircle(kit, c);
  const look = skill ? lookOf(skill.segments[0]!.elements) : "none";
  if (c && c.look !== look) c = dropChantCircle(kit, c);
  if (!c) {
    const key = skill ? particleKeysOf(skill.segments[0]!.elements)[0]! : "none";
    const motes = kit.particles.stream(key, CHANT_WISPS_PER_S, CHANT_RADIUS_M * 0.8);
    c = { look, disc: kit.shaders.take("disc", "circle", look), motes, gatherS: 0 };
  }
  const feetY = node.position.y - body.centerHeight + 0.04;
  const progress = skill ? Math.min(1, skilled.castTime / releaseTime(skill)) : 1;
  c.disc.position.set(node.position.x, feetY, node.position.z);
  c.disc.scaling.setAll(skill ? 0.7 + 0.3 * progress : CHANT_RADIUS_M);
  c.disc.visibility = skill ? 0.3 + 0.7 * progress : 0.85;
  (c.motes.emitter as Vector3).set(node.position.x, feetY + 0.2, node.position.z);
  c.motes.emitRate = CHANT_WISPS_PER_S;
  c.gatherS -= kit.fx.dtS;
  if (c.gatherS <= 0) {
    c.gatherS = GATHER.everyS;
    kit.fx.skills.gather(look, { x: node.position.x, y: node.position.y + GATHER_UP_M, z: node.position.z });
  }
  return c;
}

export function dropChantCircle(kit: SkillKit, c: ChantCircle | null): null {
  if (c) {
    kit.shaders.give(c.disc);
    kit.particles.release(c.motes);
  }
  return null;
}

interface Drawn {
  ctx: ArenaScene;
  o: SkillObjectData;
  elements: readonly SkillElement[];
  meshes: Mesh[];
  streams: ParticleSystem[];
  lastTickLeft: number;
  pulseS: number;
  floorY: number;
  pool: HeldCard | null;
  wakeS: number;
}

function skillObject(
  build: (kit: SkillKit, look: LookKey, o: SkillObjectData) => { meshes: Mesh[]; perSec: number; radiusM: number },
  place: (d: Drawn, dtS: number) => Vec3,
  gone?: (d: Drawn) => void,
): Visual<Drawn> {
  return {
    spawn(ctx, world, e) {
      const o = world.require(e, SkillObject), elements = o.skill.segments[o.segment]!.elements;
      const { meshes, perSec, radiusM } = build(ctx.skills, lookOf(elements), o);
      const streams = particleKeysOf(elements).map((key) => ctx.skills.particles.stream(key, perSec, radiusM));
      const floorY = ctx.skills.floorY(o.pos);
      const pool = ctx.skills.fx.skills.pool(lookOf(elements));
      return { ctx, o, elements, meshes, streams, lastTickLeft: o.tickLeft, pulseS: 0, floorY, pool, wakeS: 0 };
    },
    frame(d, world, e, dtS) {
      d.o = world.require(e, SkillObject);
      const at = place(d, dtS);
      d.lastTickLeft = d.o.tickLeft;
      for (const s of d.streams) (s.emitter as Vector3).set(at.x, at.y, at.z);
      const floorY = d.o.kind === "cloud" ? d.floorY : d.ctx.skills.floorY(at);
      const sizeM = Math.max(POOL_MIN_M, d.o.kind === "cloud" ? d.o.reachM * CLOUD_POOL_SHARE : d.o.reachM * POOL_SHARE);
      const near = Math.max(0, 1 - (at.y - floorY) / 3);
      d.pool?.place({ x: at.x, y: floorY + 0.03, z: at.z }, d.o.kind === "beam" ? POOL_MIN_M * 1.5 : sizeM, POOL_ALPHA * near);
      if (d.o.kind === "bolt" && (d.wakeS -= dtS) <= 0) {
        d.wakeS = WAKE.everyS;
        d.ctx.skills.fx.skills.wake(lookOf(d.elements), at, Math.max(0.06, d.o.reachM * 0.35));
      }
    },
    dispose(d) {
      gone?.(d);
      d.pool?.drop();
      for (const mesh of d.meshes) d.ctx.skills.shaders.give(mesh);
      for (const s of d.streams) d.ctx.skills.particles.release(s);
    },
  };
}

export const boltVisual = skillObject(
  ({ shaders }, look, o) => ({
    meshes: o.skill.segments[o.segment]!.elements.includes("earth") ? [shaders.rock()]
      : [shaders.take("sphere", "flow", look), shaders.take("sphere", "flow", look)],
    perSec: 120 * o.reachM / SKILL_EFFECTS.bolt.radiusM,
    radiusM: o.reachM / 2,
  }),
  (d, dtS) => {
    const { o } = d, [a, b] = d.meshes, rM = o.reachM;
    if (b) {
      a!.scaling.set(rM, rM, rM * 2.4);
      a!.rotation.y = Math.atan2(o.dir.x, o.dir.z);
      a!.position.set(o.pos.x - o.dir.x * rM, o.pos.y, o.pos.z - o.dir.z * rM);
      b.scaling.setAll(rM * 0.4);
      b.position.set(o.pos.x, o.pos.y, o.pos.z);
    } else {
      a!.rotation.addInPlaceFromFloats(dtS * 7, dtS * 5, 0);
      a!.position.set(o.pos.x, o.pos.y, o.pos.z);
    }
    if (has(d, "lightning") && Math.random() < 0.4) d.ctx.skills.arcs.flash(o.pos, jitter(o.pos, 0.7), 0.06);
    return o.pos;
  },
  (d) => {
    d.ctx.skills.bursts.impact(d.elements, d.o.pos);
    d.ctx.skills.fx.skills.hit(lookOf(d.elements), d.o.pos, d.ctx.skills.floorY(d.o.pos));
  },
);

/**
 * A tight beam: a thin core in a narrow sheath, far inside the reach it hits with, so neither fighter is hidden; a
 * small light at the hand and a crisp contact at the far end that bursts each time it bites.
 */
const BEAM_LOOK = { sheath: 0.38, core: 0.16, start: 0.45, end: 0.8, startAheadM: 0.3 } as const;

export const beamVisual = skillObject(
  ({ shaders }, look) => ({
    meshes: [
      shaders.take("tube", "flow", look), shaders.take("tube", "flow", look),
      shaders.take("sphere", "flow", look), shaders.take("sphere", "flow", look),
    ],
    perSec: 30,
    radiusM: 0.1,
  }),
  (d) => {
    const { o } = d, [a, b, start, end] = d.meshes, B = BEAM_LOOK;
    const yaw = Math.atan2(o.dir.x, o.dir.z), rM = SKILL_EFFECTS.beam.radiusM;
    for (const [mesh, k] of [[a!, B.sheath], [b!, B.core]] as const) {
      mesh.position.set(o.pos.x, o.pos.y, o.pos.z);
      mesh.rotation.y = yaw;
      mesh.scaling.set(rM * k, rM * k, Math.max(0.01, o.reachM));
    }
    const at = { x: o.pos.x + o.dir.x * o.reachM, y: o.pos.y, z: o.pos.z + o.dir.z * o.reachM };
    const flicker = 0.85 + 0.3 * Math.random();
    start!.position.set(o.pos.x + o.dir.x * B.startAheadM, o.pos.y, o.pos.z + o.dir.z * B.startAheadM);
    start!.scaling.setAll(rM * B.start * flicker);
    end!.position.set(at.x, at.y, at.z);
    end!.scaling.setAll(rM * B.end * flicker);
    // Each bite: the element's own small burst where it lands.
    if (o.tickLeft > d.lastTickLeft + 1e-6) d.ctx.skills.fx.skills.hit(lookOf(d.elements), at, d.ctx.skills.floorY(at));
    if (has(d, "lightning") && Math.random() < 0.5) d.ctx.skills.arcs.flash(o.pos, at, 0.05);
    return at;
  },
);

export const cloudVisual = skillObject(
  ({ shaders }, look, o) => ({
    meshes: [shaders.take("sphere", "shell", look), shaders.take("disc", "circle", look)],
    perSec: 25,
    radiusM: o.reachM * 0.7,
  }),
  (d, dtS) => {
    const { o } = d, [a, b] = d.meshes;
    if (o.tickLeft > d.lastTickLeft + 1e-6) {
      d.pulseS = PULSE_TIME_S;
      if (has(d, "lightning")) d.ctx.skills.arcs.flash({ ...o.pos, y: d.floorY + 0.3 }, jitter(o.pos, o.reachM), 0.12);
    }
    d.pulseS = Math.max(0, d.pulseS - dtS);
    const pulse = d.pulseS / PULSE_TIME_S;
    a!.position.set(o.pos.x, d.floorY, o.pos.z);
    a!.scaling.set(o.reachM, o.reachM * (0.4 + 0.1 * pulse), o.reachM);
    a!.visibility = CLOUD_ALPHA + 0.4 * pulse;
    b!.position.set(o.pos.x, d.floorY + 0.04, o.pos.z);
    b!.scaling.setAll(o.reachM);
    b!.visibility = 0.45 + 0.4 * pulse;
    return { x: o.pos.x, y: d.floorY + 0.4, z: o.pos.z };
  },
);

export const waitVisual = skillObject(
  ({ shaders }, look) => ({ meshes: [shaders.take("sphere", "flow", look)], perSec: 15, radiusM: 0.1 }),
  (d) => {
    const { o } = d;
    d.meshes[0]!.position.set(o.pos.x, o.pos.y, o.pos.z);
    d.meshes[0]!.scaling.setAll(0.18 + 0.04 * Math.sin(performance.now() / 90));
    return o.pos;
  },
);

const right = new Vector3();
export const imbueVisual = skillObject(
  ({ shaders }, look) => ({ meshes: [shaders.take("sphere", "flow", look)], perSec: 30, radiusM: 0.1 }),
  (d) => {
    const { o, ctx } = d;
    let at: Vec3 = o.pos;
    const node = ctx.nodes.get(o.caster)?.position;
    if (node) {
      ctx.camera.getDirectionToRef(Vector3.RightReadOnly, right);
      at = { x: node.x + right.x * SWORD_SIDE_M, y: node.y + SWORD_UP_M, z: node.z + right.z * SWORD_SIDE_M };
    }
    d.meshes[0]!.position.set(at.x, at.y, at.z);
    d.meshes[0]!.scaling.setAll(0.14 * (0.85 + 0.3 * Math.random()));
    return at;
  },
);

const has = (d: Drawn, element: SkillElement) => d.elements.includes(element);
const spread = (rM: number) => (Math.random() - 0.5) * 2 * rM;
const jitter = (at: Vec3, rM: number): Vec3 =>
  ({ x: at.x + spread(rM), y: at.y + spread(rM / 2), z: at.z + spread(rM) });

interface Fading {
  mesh: Mesh;
  ageS: number;
  lifeS: number;
  fromScale: number;
  toScale: number;
  alpha: number;
  riseM?: number;
  floorY?: number;
  /** Its height as a share of its width: a low dome hugging the floor, not a ball the camera sits inside. */
  flatten?: number;
}

interface Bursts {
  nova(elements: readonly SkillElement[], at: Vec3, radiusM: number): void;
  self(elements: readonly SkillElement[], at: Vec3): void;
  imbue(elements: readonly SkillElement[], at: Vec3): void;
  impact(elements: readonly SkillElement[], at: Vec3): void;
  reaction(reaction: Reaction, at: Vec3): void;
  sparks(at: Vec3): void;
  parry(at: Vec3): void;
  guardBroken(at: Vec3): void;
  tick(dtS: number): void;
  clear(): void;
}

function createBursts(
  shaders: SkillShaders, particles: SkillParticles, arcs: Arcs, floorY: (at: Vec3) => number, fx: FxKit,
): Bursts {
  const fading: Fading[] = [];
  const fade = (
    shape: "sphere" | "disc", mode: ShaderMode, look: LookKey, at: Vec3,
    o: { lifeS: number; fromScale: number; toScale: number; alpha?: number; onFloor?: boolean; flatten?: number },
  ) => {
    const mesh = shaders.take(shape, mode, look);
    mesh.position.set(at.x, o.onFloor ? floorY(at) + 0.05 : at.y, at.z);
    mesh.scaling.setAll(o.fromScale);
    fading.push({
      mesh, ageS: 0, lifeS: o.lifeS, fromScale: o.fromScale, toScale: o.toScale, alpha: o.alpha ?? 1,
      ...o.flatten !== undefined && { flatten: o.flatten },
    });
  };
  const radialArcs = (at: Vec3, count: number, reachM: number, lifeS: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6, rM = reachM * (0.6 + Math.random() * 0.4);
      const yM = (Math.random() - 0.5) * reachM * 0.5;
      arcs.flash(at, { x: at.x + Math.cos(angle) * rM, y: at.y + yM, z: at.z + Math.sin(angle) * rM }, lifeS);
    }
  };
  const shards = (at: Vec3, rM: number) => {
    const y = floorY(at);
    for (let i = 0; i < SHARD_COUNT; i++) {
      const angle = (i / SHARD_COUNT) * Math.PI * 2 + Math.random() * 0.4;
      const mesh = shaders.rock();
      mesh.position.set(at.x + Math.cos(angle) * rM, y, at.z + Math.sin(angle) * rM);
      mesh.rotation.set((Math.random() - 0.5) * 0.6, Math.random() * Math.PI, (Math.random() - 0.5) * 0.6);
      mesh.scaling.set(0.5, 1.4 + Math.random() * 0.8, 0.5);
      fading.push({ mesh, ageS: 0, lifeS: 0.9, fromScale: 1, toScale: 1, alpha: 1, riseM: 0.7, floorY: y });
    }
  };
  const extras = (elements: readonly SkillElement[], at: Vec3, rM: number) => {
    if (elements.includes("lightning")) radialArcs(at, 6, rM, 0.18);
    if (elements.includes("earth")) shards(at, rM * 0.75);
  };

  return {
    nova(elements, at, radiusM) {
      const look = lookOf(elements);
      // A low shock dome sitting on the floor and a ring racing out: never a wall of colour over the caster.
      const floorAt = { ...at, y: floorY(at) };
      fade("sphere", "shell", look, floorAt, { lifeS: 0.4, fromScale: radiusM * 0.2, toScale: radiusM, alpha: 0.6, flatten: 0.35 });
      fade("disc", "ring", look, at, { lifeS: 0.55, fromScale: radiusM * 0.3, toScale: radiusM * 1.1, onFloor: true });
      for (const key of particleKeysOf(elements)) particles.burst(key, at, 50, 0.3, radiusM * 1.2);
      extras(elements, at, radiusM);
      fx.skills.hit(look, at, floorY(at));
    },
    self(elements, at) {
      const look = lookOf(elements);
      fade("sphere", "shell", look, at, { lifeS: 0.7, fromScale: 1.1, toScale: 0.8, alpha: 0.7 });
      fade("disc", "ring", look, at, { lifeS: 0.8, fromScale: 0.4, toScale: 1.4, onFloor: true });
      for (const key of particleKeysOf(elements)) particles.burst(key, at, 40, 0.7, 0.8);
    },
    imbue(elements, at) {
      const look = lookOf(elements);
      fade("disc", "circle", look, at, { lifeS: 0.6, fromScale: 1.2, toScale: 0.5, onFloor: true });
      for (const key of particleKeysOf(elements)) particles.burst(key, at, 30, 1, 0.6);
    },
    impact(elements, at) {
      // Fire bursts into tongues (fx/skillFx.ts) and more sparks: a clear ball of it round a body reads as a shield.
      const look = lookOf(elements), flames = look === "fire";
      if (!flames) fade("sphere", "shell", look, at, { lifeS: 0.25, fromScale: 0.2, toScale: 0.7 });
      for (const key of particleKeysOf(elements)) particles.burst(key, at, flames ? 34 : 18, 0.15, 1.6);
      extras(elements, at, 1);
    },
    reaction(reaction, at) {
      switch (reaction) {
        case "conduct":
          radialArcs(at, 8, SKILL_EFFECTS.reactions.conduct.arcRange * 0.5, 0.3);
          fade("sphere", "shell", "lightning", at, { lifeS: 0.35, fromScale: 0.4, toScale: 1.4 });
          particles.burst("lightning", at, 60, 0.4, 1.5);
          break;
        case "doused":
          particles.burst("steam", at, 40, 0.6, 1);
          particles.burst("water", at, 20, 0.3, 1);
          break;
        case "fanned":
          fade("disc", "ring", "air", at, {
            lifeS: 0.5, fromScale: 0.5, toScale: SKILL_EFFECTS.reactions.fanned.spreadRange * 0.6, onFloor: true,
          });
          particles.burst("fire", at, 70, 0.5, 3);
          particles.burst("air", at, 25, 0.5, 1);
          break;
        case "eclipse": {
          const rM = SKILL_EFFECTS.reactions.eclipse.radius;
          fade("sphere", "flow", "darkness", at, { lifeS: 0.8, fromScale: 0.9, toScale: 0.6 });
          fade("sphere", "shell", "light", at, { lifeS: 0.8, fromScale: 1, toScale: 0.75 });
          fade("sphere", "shell", "darkness", at, { lifeS: 0.6, fromScale: 0.3, toScale: rM, alpha: 0.6 });
          fade("disc", "ring", "light", at, { lifeS: 0.6, fromScale: rM * 0.2, toScale: rM, onFloor: true });
          particles.burst("darkness", at, 40, 0.5, rM);
          break;
        }
      }
    },
    sparks(at) {
      particles.burst("sparks", at, SPARK_COUNT, 0.05);
    },
    parry(at) {
      fade("sphere", "shell", "light", at, { lifeS: 0.22, fromScale: 0.15, toScale: 0.9 });
      particles.burst("sparks", at, SPARK_COUNT * 3, 0.1, 1.6);
    },
    guardBroken(at) {
      fade("sphere", "shell", "none", at, { lifeS: 0.3, fromScale: 0.6, toScale: 1.4, alpha: 0.7 });
    },
    tick(dtS) {
      for (let i = fading.length - 1; i >= 0; i--) {
        const f = fading[i]!;
        f.ageS += dtS;
        const t = Math.min(1, f.ageS / f.lifeS);
        if (f.riseM !== undefined) {
          const up = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
          f.mesh.position.y = f.floorY! - f.mesh.scaling.y * 0.5 + up * f.riseM * f.mesh.scaling.y;
        } else {
          f.mesh.scaling.setAll(f.fromScale + (f.toScale - f.fromScale) * (1 - (1 - t) ** 3));
          if (f.flatten !== undefined) f.mesh.scaling.y *= f.flatten;
          f.mesh.visibility = f.alpha * (1 - t) ** 1.5;
        }
        if (t < 1) continue;
        shaders.give(f.mesh);
        fading.splice(i, 1);
      }
    },
    clear() {
      for (const f of fading) shaders.give(f.mesh);
      fading.length = 0;
    },
  };
}
