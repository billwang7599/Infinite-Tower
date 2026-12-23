/**
 * Reading a string of swings (the Kobold Swordsman's, plan/combat-v2.md): what a player does against a spammer. It
 * watches only what it could see, its target's wind-ups starting, never their keys: swings in a row, each begun soon
 * after the last ended, make a string. Once a string is long enough it may read it (not every time), and from then on, while
 * the string lasts, it holds its guard instead of starting chains, and each further swing it has watched for a
 * reaction time it meets with a perfect block, whose counter (the riposte) the player can block, parry or dodge.
 * A pause, a defence or a single swing ends the string, and with it the read. Only repeating is spam: a swing of
 * another kind (light, heavy, stab) or on another line (side to side, up and down) than the last starts a new string,
 * so a player who mixes their swings up is never read.
 */
import type { Entity, World } from "../../../core/ecs.js";
import { toSteps } from "../../../core/time.js";
import { Wielder, type EnemyData, type SwingData, type WeaponAttackData } from "../../components.js";
import { roll } from "./common.js";

/** Before the weapon system's own step: counts what it has seen and sets up the block. */
export function readString(
  world: World, enemy: EnemyData, attack: WeaponAttackData, target: Entity | null, started: boolean, dt: number,
): void {
  const read = attack.def.read;
  if (!read) return;
  const swing = target === null ? null : world.get(target, Wielder)?.swing;
  // The gap is from one swing's end to the next one's start, counted only while it's within reach: a walk back in
  // after being pushed out is no pause.
  const inReach = enemy.sense.dist < attack.def.triggerDist;
  attack.sinceSeen = swing ? 0 : attack.sinceSeen + (inReach ? dt : 0);
  if (attack.seen > 0 && attack.sinceSeen > read.gapTime) {
    Object.assign(attack, { seen: 0, stringTime: 0, readAt: 0, reading: false, lastSeen: "" });
  }
  if (attack.seen > 0) attack.stringTime += dt;
  if (!swing) return;
  if (started) {
    const pattern = patternOf(swing);
    if (attack.seen > 0 && pattern !== attack.lastSeen) {
      Object.assign(attack, { seen: 0, stringTime: 0, readAt: 0, reading: false });
    }
    attack.lastSeen = pattern;
    attack.seen++;
    // Once a string: long enough by count and by time, it reads it or lets it be.
    if (attack.readAt === 0 && attack.seen >= read.after && attack.stringTime >= read.minTime) {
      attack.readAt = attack.seen;
      attack.reading = roll(enemy) < read.chance;
    }
  }
  // Seen for its reaction time, and still to land: a swing of a string it has read is met with a perfect block.
  if (attack.reading && attack.seen > attack.readAt && swing.step === toSteps(read.reactTime) && swing.step < swing.liveAt) {
    attack.perfectBlockRead = true;
  }
}


/** A swing's kind and line: left-right and right-left share one, top-bottom and bottom-top the other. */
function patternOf(swing: SwingData): string {
  return `${swing.attack}:${swing.way === "lr" || swing.way === "rl" ? "side" : "line"}`;
}
