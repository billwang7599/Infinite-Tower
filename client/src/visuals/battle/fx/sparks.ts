import { Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { glowTexture } from "../../textures.js";
import type { SparkBurst } from "./recipes.js";

/**
 * Directional sparks: streaks stretched along their flight, thrown mostly one way (along the cut, or out of a
 * block), falling. A few systems, reused; each burst sets its colour and way.
 */
const POOL = 6;
const CAPACITY = 80;
const SPARK_SIZE_M: [number, number] = [0.025, 0.055];

export interface Sparks {
  burst(spec: SparkBurst, at: Vec3, way: Vec3 | null, share: number): void;
  tick(dtS: number): void;
  clear(): void;
}

export function createSparks(scene: Scene): Sparks {
  const texture = glowTexture(scene);
  const systems = Array.from({ length: POOL }, (_, i) => {
    const s = new ParticleSystem(`fx-sparks-${i}`, CAPACITY, scene);
    s.particleTexture = texture;
    s.blendMode = ParticleSystem.BLENDMODE_ADD;
    s.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    [s.minSize, s.maxSize] = SPARK_SIZE_M;
    s.minScaleY = 3;
    s.maxScaleY = 6;
    s.gravity = new Vector3(0, -9, 0);
    s.updateSpeed = 1 / 60;
    s.emitter = new Vector3();
    s.manualEmitCount = 0;
    s.color1 = new Color4();
    s.color2 = new Color4();
    s.colorDead = new Color4(0, 0, 0, 0);
    return { s, leftS: 0 };
  });
  let next = 0;
  const d1 = new Vector3(), d2 = new Vector3();

  return {
    burst(spec, at, way, share) {
      const count = Math.round(spec.count * share);
      if (count <= 0) return;
      const slot = systems[next]!;
      next = (next + 1) % POOL;
      const { s } = slot;
      s.stop();
      s.reset();
      const [r, g, b] = spec.colour;
      s.color1.set(r, g, b, 1);
      s.color2.set(r * 0.8, g * 0.6, b * 0.5, 1);
      s.minLifeTime = spec.lifeS * 0.5;
      s.maxLifeTime = spec.lifeS;
      s.minEmitPower = spec.speedMps * 0.5;
      s.maxEmitPower = spec.speedMps;
      const w = way ?? { x: 0, y: 0.6, z: 0 }, k = spec.spreadRad;
      d1.set(w.x - k, w.y - k * 0.5 + 0.2, w.z - k);
      d2.set(w.x + k, w.y + k + 0.2, w.z + k);
      s.createDirectedSphereEmitter(0.04, d1, d2);
      (s.emitter as Vector3).set(at.x, at.y, at.z);
      s.manualEmitCount = count;
      s.start();
      slot.leftS = spec.lifeS + 0.1;
    },
    tick(dtS) {
      for (const slot of systems) {
        if (slot.leftS <= 0) continue;
        slot.leftS -= dtS;
        if (slot.leftS <= 0) slot.s.stop();
      }
    },
    clear() {
      for (const slot of systems) {
        slot.s.stop();
        slot.s.reset();
        slot.leftS = 0;
      }
    },
  };
}
