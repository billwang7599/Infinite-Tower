import type { PersonPose, PosedJoint } from "../person/pose.js";
import { carry, forSide, type HeldSample } from "./heldClip.js";

/**
 * Adds a held clip's moment (`k` of it) to a person's pose, for the sword hand on `side`: its joints on top of the
 * body's, and its carry on the sword and on the other hand when that holds something or the hilt (a free hand hangs
 * as it was); a raised shield is carried alone.
 */
export function heldOnPerson(p: PersonPose, sample: HeldSample, side: 1 | -1, k = 1): void {
  const s = forSide(sample, side);
  for (const [name, r] of Object.entries(s.joints) as [PosedJoint, PersonPose["joints"][PosedJoint]][]) {
    const j = p.joints[name];
    p.joints[name] = { x: j.x + r.x * k, y: j.y + r.y * k, z: j.z + r.z * k };
  }
  const withOff = !!p.off || !!p.held?.block || p.gripped;
  const moved = carry({ hand: p.hand, blade: p.blade, edge: p.edge, offHand: withOff ? p.offHand : null, off: p.off },
    s, k, p.held?.block === "shield");
  p.hand = moved.hand;
  p.blade = moved.blade;
  p.edge = moved.edge;
  if (moved.offHand) p.offHand = moved.offHand;
  p.off = moved.off;
}
