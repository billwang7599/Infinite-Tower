import {
  carriedCounts, emptyEquipment, itemDef, stow, stowedCounts, type Bag, type DialogueOffer, type EnemyId,
  type Equipment, type ItemCounts, type ItemId, type NpcId, type Stowed, type WorldLayout,
} from "@infinite-tower/shared";
import { QUESTS, type Quests } from "../content/quests.js";
import { BARBER_SHOP, SHOPS, type ShopId } from "../content/shops.js";
import { ENEMIES } from "../enemies/index.js";
import { NPCS, type Hands, type Npc, type Stop, type Talk, type Trace } from "../npcs/index.js";
import type { GameSession } from "./session.js";
import { DUMMY_SPOTS } from "./training.js";
import { holds, progressStory, stepOn, type Story } from "./story.js";

export interface Placed {
  npcs: { npc: NpcId; stop: Stop }[];
  traces: { npc: NpcId; trace: Trace }[];
}

export const stopFor = (story: Story, npc: Npc, quests: Quests = QUESTS): Stop | null =>
  npc.stops.find((stop) => holds(stop.when, story, quests)) ?? null;

export function placedOn(story: Story, npcs: Partial<Record<NpcId, Npc>> = NPCS, quests: Quests = QUESTS): Placed {
  const placed: Placed = { npcs: [], traces: [] };
  for (const [npc, def] of Object.entries(npcs) as [NpcId, Npc][]) {
    const stop = stopFor(story, def, quests);
    if (!stop) continue;
    placed.npcs.push({ npc, stop });
    for (const left of def.stops.slice(def.stops.indexOf(stop) + 1)) {
      if (left.trace) placed.traces.push({ npc, trace: left.trace });
    }
  }
  return placed;
}

/** Kept until they next walk into another region, so an NPC who moves on mid-visit is still there to say goodbye. */
export function placeFor(session: GameSession): Pick<WorldLayout, "npcs" | "traces"> {
  session.placed = placedOn(session.story);
  return {
    npcs: session.placed.npcs.map(({ npc, stop }) => ({ npc, at: stop.at, heading: stop.heading })),
    traces: session.placed.traces.map(({ trace }) => trace.at),
  };
}

/** What a talk looks at: the story, and what the player carries and holds. */
type Held = Stowed & { equipment?: Equipment; cloth?: Bag };

const isWeapon = (item: ItemId | null): boolean => item !== null && itemDef(item).weapon !== undefined;

/** "empty" here means a weapon carried, but none in hand. */
function handsOf({ equipment = emptyEquipment(), ...stowed }: Held): Hands {
  if (isWeapon(equipment.rightHand) || isWeapon(equipment.leftHand)) return "armed";
  const carried = Object.keys(carriedCounts({ ...stowed, equipment })) as ItemId[];
  return carried.some(isWeapon) ? "empty" : "weaponless";
}

function handsHold(hands: Hands | undefined, held: Held): boolean {
  if (hands === undefined) return true;
  const now = handsOf(held);
  return hands === "empty" ? now !== "armed" : hands === now;
}

const saidNow = (talk: readonly Talk[], story: Story, held: Held, quests: Quests = QUESTS): Talk | undefined =>
  talk.find((t) => holds(t.when, story, quests) && handsHold(t.hands, held));

export function dialogueOf(
  talk: readonly Talk[], story: Story, held: Held, quests: Quests = QUESTS,
): { lines: readonly string[]; offer: DialogueOffer | null; gives?: ItemCounts } | null {
  const said = saidNow(talk, story, held, quests);
  if (!said) return null;
  const gives = said.gives ? { gives: said.gives } : {};
  return { lines: said.lines, offer: offerOf(said.offer, story, held, quests), ...gives };
}

/** Dummies are set up in a row, so the offer counts them ("3 Training dummies"). */
function foeNamed(foe: EnemyId): string {
  const { name, dummy } = ENEMIES[foe].def;
  return dummy ? `${DUMMY_SPOTS.length} ${name.replace(/y$/, "ies")}` : name;
}

function offerOf(offer: Talk["offer"], story: Story, stowed: Stowed, quests: Quests): DialogueOffer | null {
  if (!offer) return null;
  if ("shop" in offer) return { kind: offer.shop === BARBER_SHOP ? "haircut" : "shop", name: SHOPS[offer.shop].name };
  if ("train" in offer) return { kind: "train", foe: foeNamed(offer.train) };
  if ("start" in offer) {
    const quest = quests[offer.start], first = quest?.steps[0];
    if (!quest || !first || !holds({ canStart: offer.start }, story, quests)) return null;
    return { kind: "quest", quest: offer.start, title: quest.title, step: first.text };
  }
  const task = stepOn(story, offer.deliver, quests)?.task;
  if (task?.kind !== "deliver" || (stowedCounts(stowed)[task.item] ?? 0) < task.count) return null;
  return { kind: "deliver", quest: offer.deliver, item: task.item, count: task.count };
}

type Faced = { npc: NpcId; stop: Stop } | { npc: NpcId; trace: Trace };

function facing(session: GameSession): Faced | null {
  if (!session.inOverworld) return null;
  const { npcs, traces } = session.placed;
  const things: (Faced & { x: number; z: number })[] = [
    ...npcs.map((placed) => ({ ...placed, ...placed.stop.at })),
    ...traces.map((placed) => ({ ...placed, ...placed.trace.at })),
  ];
  return session.overworld.inView(session.me, things);
}

function rawOfferInView(session: GameSession): Talk["offer"] {
  const faced = facing(session);
  return faced && "stop" in faced ? saidNow(faced.stop.talk, session.story, session.gear)?.offer : undefined;
}

export function shopInView(session: GameSession): ShopId | null {
  const offer = rawOfferInView(session);
  return offer && "shop" in offer ? offer.shop : null;
}

export function trainingInView(session: GameSession): EnemyId | null {
  const offer = rawOfferInView(session);
  return offer && "train" in offer ? offer.train : null;
}

function offerInView(session: GameSession): DialogueOffer | null {
  const faced = facing(session);
  return faced && "stop" in faced ? dialogueOf(faced.stop.talk, session.story, session.gear)?.offer ?? null : null;
}

export function talkTo(session: GameSession): void {
  const faced = facing(session);
  if (faced && "trace" in faced) {
    session.link.send({ t: "dialogue", npc: faced.npc, trace: true, lines: faced.trace.lines, offer: null });
    return;
  }
  const said = faced && dialogueOf(faced.stop.talk, session.story, session.gear);
  if (!faced || !said) return;
  const talked = Object.keys(session.story.quests).filter((id) => {
    const task = stepOn(session.story, id)?.task;
    return task?.kind === "talk" && task.to === faced.npc;
  });
  progressStory(session, talked.map((id) => ({ advance: id })));
  if (said.gives) handOut(session, said.gives);
  const next = talked.length > 0 ? offeredNext(faced.stop.talk, said, session) : null;
  const { lines, offer } = said;
  const told = next ? { lines: [...lines, ...next.lines], offer: next.offer } : { lines, offer };
  session.link.send({ t: "dialogue", npc: faced.npc, trace: false, ...told });
}

/** Into the bag; what doesn't fit is dropped at their feet. */
function handOut(session: GameSession, items: ItemCounts): void {
  let gear = session.gear;
  const dropped: ItemCounts = {};
  for (const [item, count] of Object.entries(items) as [ItemId, number][]) {
    const packed = stow(gear, item, count);
    gear = packed.gear;
    if (packed.left > 0) dropped[item] = packed.left;
  }
  session.gear = gear;
  if (Object.keys(dropped).length > 0) session.overworld.dropPile(session.overworld.playerPos(session.me), dropped);
  session.save();
  session.link.send({ t: "gear", gear: session.gear });
}

/**
 * A talk that finished a step goes straight on into what the NPC says next, when that offers a quest or a handover,
 * so it isn't missed for want of a second talk.
 */
function offeredNext(talk: readonly Talk[], said: { lines: readonly string[] }, session: GameSession) {
  const next = dialogueOf(talk, session.story, session.gear);
  const offers = next?.offer?.kind === "quest" || next?.offer?.kind === "deliver";
  return next && offers && next.lines !== said.lines ? next : null;
}

/** Taken from the NPC its first step sends you to, that step is done there and then. */
export function takeQuest(session: GameSession, id: string): void {
  const offer = offerInView(session), faced = facing(session);
  if (offer?.kind !== "quest" || offer.quest !== id) return;
  const first = QUESTS[id]?.steps[0]?.task;
  const talked = first?.kind === "talk" && faced !== null && faced.npc === first.to;
  progressStory(session, talked ? [{ start: id }, { advance: id }] : [{ start: id }]);
}

export function handOver(session: GameSession, id: string): void {
  const offer = offerInView(session);
  if (offer?.kind === "deliver" && offer.quest === id) progressStory(session, [{ advance: id }]);
}
