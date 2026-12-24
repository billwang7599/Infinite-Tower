import type { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { Lighting } from "./blobs.js";

/**
 * Where the light at a spot comes from: the sun's or moon's way and each near lamp's, by how bright each is there. The
 * sky's own light comes from all round, so it only shortens the way.
 */
export function lightWayAt(at: Vec3, { skyBrightness, direct, lamps }: Lighting, out: Vector3): Vector3 {
  const { toLight } = direct, sun = toLight.y > 0 ? direct.brightness : 0;
  const flat = Math.hypot(toLight.x, toLight.y, toLight.z) || 1;
  let total = skyBrightness + sun;
  out.set((toLight.x / flat) * sun, (toLight.y / flat) * sun, (toLight.z / flat) * sun);
  for (const { at: lamp, brightness, rangeM } of lamps) {
    const x = lamp.x - at.x, y = lamp.y - at.y, z = lamp.z - at.z, far = Math.hypot(x, y, z) || 1e-3;
    const lit = brightness * Math.max(0, 1 - far / rangeM);
    if (lit <= 0) continue;
    total += lit;
    out.set(out.x + (x / far) * lit, out.y + (y / far) * lit, out.z + (z / far) * lit);
  }
  return total > 0 ? out.scaleInPlace(1 / total) : out;
}
