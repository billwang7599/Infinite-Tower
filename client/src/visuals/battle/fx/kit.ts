import type { Scene } from "@babylonjs/core/scene.js";
import {
  Body, Enemy, Health, Player, seededRandom, type ArenaLook, type Entity, type Vec3, type World,
} from "@infinite-tower/shared";
import { LocalPlayer } from "../../../modes/components.js";
import { createCards, type Cards } from "./cards.js";
import { CHARGE_CLOD_TIME, floorStyle, KICK_SHARE, type Kick } from "./floors.js";
import { fanOut } from "./motion.js";
import { CONTACT_LOOKS, type CardBurst, type ContactKind, type SparkBurst } from "./recipes.js";
import { createSkillFx, type SkillFx } from "./skillFx.js";
import { createSparks, type Sparks } from "./sparks.js";
import { fxFlag, fxNow, setFx } from "./tier.js";
import { charging, momentsOf, type Seen } from "./watch.js";

/** The fight effects past the low tier: contact, footwork, the kill and its essence (skills' extras: skillFx.ts). */
export interface FxKit {
  cards: Cards;
  sparks: Sparks;
  skills: SkillFx;
  /** The last frame's time step (s), for what's drawn at a rate. */
  dtS: number;
  /**
   * `way`: the cut's way through the contact (world, unit), for streaks and sparks; null: all round. `scale`: its
   * size (a hit on you is drawn smaller, so it marks the hit without covering your view).
   */
  contact(kind: ContactKind, at: Vec3, way: Vec3 | null, scale?: number): void;
  /** Bits knocked loose from a struck body (bits.ts). */
  spray(bits: { cards: CardBurst[]; sparks: SparkBurst | null }, at: Vec3, way: Vec3 | null): void;
  kick(look: ArenaLook | undefined, kick: Kick, feet: Vec3, way: Vec3 | null): void;
  /** Each frame, for each fighter: footwork, poise breaks and deaths from its state changing. */
  watch(world: World, e: Entity, at: Vec3, look: ArenaLook | undefined, dtS: number): void;
  forget(e: Entity): void;
  tick(dtS: number): void;
  clear(): void;
}

/** A dead foe gives up its essence as it dissolves (battle.ts: after 0.5 s, over 1 s), drifting to you. */
const ESSENCE = { count: 12, fromS: 0.45, overS: 0.9, lifeS: 0.85, colour: [1.1, 1.9, 2.3] as const, sizeM: 0.09 };
/** The flash and ring of a contact sit this far up from a body's centre when there's no struck point. */
const FLOOR_LIFT_M = 0.04;

export function createFx(scene: Scene, floorY: (at: Vec3) => number): FxKit {
  const flag = import.meta.env.DEV ? fxFlag(location.search) : null;
  if (flag) setFx({ tier: flag, pin: true });
  const cards = createCards(scene, () => fxNow().maxCards), sparks = createSparks(scene);
  const rand = seededRandom(23);
  const seen = new Map<Entity, Seen & { clodS: number }>();

  const throwCards = (b: CardBurst, at: Vec3, way: Vec3 | null, share: number, onTop: boolean, scale = 1) => {
    const count = Math.max(b.count === 1 ? 1 : 0, Math.round(b.count * share));
    const flying = b.speedMps !== undefined;
    const dirs = flying ? fanOut(count, rand, way && b.matte ? null : way) : [];
    const flash = fxNow().flashShare;
    for (let i = 0; i < count; i++) {
      const d = dirs[i], speed = (b.speedMps ?? 0) * (0.6 + 0.4 * rand());
      const glowing = !b.matte;
      cards.spawn({
        shape: b.shape, colour: b.colour, matte: b.matte, flat: b.flat, onTop: onTop && glowing && !b.flat,
        at: b.flat ? { x: at.x, y: floorY(at) + FLOOR_LIFT_M, z: at.z } : at,
        fromM: b.fromM * scale * (0.8 + 0.4 * rand()), toM: b.toM * scale, lifeS: b.lifeS * (flying ? 0.7 + 0.5 * rand() : 1),
        along: way ?? undefined, stretch: b.stretch, alpha: glowing ? flash : 1,
        vel: d && { x: d.x * speed, y: d.y * speed, z: d.z * speed }, gravityMps2: b.gravityMps2,
        spin: b.shape === "shard" || b.shape === "star" || b.shape === "puff" ? rand() * Math.PI * 2 : 0,
        floorY: flying ? floorY(at) + 0.02 : null,
      });
    }
  };

  const kit: FxKit = {
    cards, sparks, skills: createSkillFx(cards, rand), dtS: 0,
    contact(kind, at, way, scale = 1) {
      const fx = fxNow();
      if (!fx.contact) return;
      const look = CONTACT_LOOKS[kind];
      for (const b of look.cards) throwCards(b, at, way, 1, true, scale);
      if (look.sparks) sparks.burst(look.sparks, at, way, fx.sparkShare);
    },
    spray(bits, at, way) {
      const fx = fxNow();
      if (!fx.contact) return;
      for (const b of bits.cards) throwCards(b, at, way, 1, false);
      if (bits.sparks) sparks.burst(bits.sparks, at, way, fx.sparkShare);
    },
    kick(look, kick, feet, way) {
      if (!fxNow().footwork) return;
      const style = floorStyle(look), share = KICK_SHARE[kick], back = way && { x: -way.x, y: 0, z: -way.z };
      const y = floorY(feet) + 0.08, at = { x: feet.x, y, z: feet.z };
      throwCards({ ...style.puff, fromM: style.puff.fromM * share, toM: style.puff.toM * share }, at, back, share, false);
      if (style.bits) throwCards(style.bits, at, back, share, false);
      if (style.ripple && kick !== "charge") throwCards(style.ripple, at, null, 1, false);
    },
    watch(world, e, at, look, dtS) {
      const enemy = world.get(e, Enemy), player = world.get(e, Player), health = world.get(e, Health);
      const now = {
        action: player?.action ?? null, state: enemy?.state ?? null, grounded: player?.grounded ?? null,
        alive: (health?.hp ?? 1) > 0, clodS: 0,
      };
      const was = seen.get(e) ?? null;
      now.clodS = was?.clodS ?? 0;
      seen.set(e, now);
      const body = world.get(e, Body);
      if (!body) return;
      const feet = { x: at.x, y: at.y - body.centerHeight, z: at.z };
      const v = body.vel, speed = Math.hypot(v.x, v.z), way = speed > 0.1 ? { x: v.x / speed, y: 0, z: v.z / speed } : null;
      for (const m of momentsOf(was, now)) {
        if (m === "death") {
          if (!enemy) continue;
          kit.contact("kill", at, null);
          const taker = world.first(LocalPlayer, Body)?.[2].pos;
          if (taker && fxNow().contact) essence(at, taker);
        } else if (m === "poiseBreak") kit.contact("poiseBreak", at, null);
        else kit.kick(look, m, feet, way);
      }
      if (charging(now)) {
        now.clodS -= dtS;
        if (now.clodS <= 0) {
          now.clodS = CHARGE_CLOD_TIME;
          kit.kick(look, "charge", feet, way);
        }
      }
    },
    forget: (e) => void seen.delete(e),
    tick(dtS) {
      kit.dtS = dtS;
      cards.tick(dtS);
      sparks.tick(dtS);
    },
    clear() {
      cards.clear();
      sparks.clear();
      seen.clear();
    },
  };

  const essence = (from: Vec3, to: Vec3) => {
    const E = ESSENCE;
    for (let i = 0; i < E.count; i++) {
      const sway = (rand() - 0.5) * 1.2;
      cards.spawn({
        shape: "dot", colour: E.colour, fromM: E.sizeM * 1.4, toM: E.sizeM * 0.6, lifeS: E.lifeS,
        at: { x: from.x + (rand() - 0.5) * 0.6, y: from.y + (rand() - 0.3) * 0.6, z: from.z + (rand() - 0.5) * 0.6 },
        delayS: E.fromS + (i / E.count) * E.overS, home: to, vel: { x: sway, y: 0, z: -sway }, onTop: true,
      });
    }
  };

  // Dev: `window.fx.kit.contact("perfect", at, null)` shows any contact on cue; `window.fx.setFx({ tier })`.
  if (import.meta.env.DEV) Object.assign(window, { fx: { kit, setFx, fxNow } });
  cards.warm();
  sparks.burst({ count: 1, colour: [0, 0, 0], speedMps: 0, spreadRad: 0, lifeS: 0.05 }, { x: 0, y: -500, z: 0 }, null, 1);
  return kit;
}
