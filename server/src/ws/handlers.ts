/** Each (already validated) client message, as a call on the player's session. */
import type { Handlers } from "@infinite-tower/shared";
import type { GameSession } from "../core/game/session.js";
import type { SessionMsg } from "./connection.js";

export const handlers: Handlers<SessionMsg, GameSession> = {
  input: (msg, s) => s.input(msg.seq, msg.moveX, msg.moveZ, msg.look),
  battleInput: (msg, s) => s.battleInput(msg.upTo, msg.inputs),
  battleResync: (_msg, s) => s.battleResync(),
  leaveBattle: (_msg, s) => s.leaveBattle(),
  settings: (msg, s) => s.setSettings(msg.settings),
  character: (msg, s) => s.setCharacter(msg.character),
  hair: (msg, s) => s.setHair(msg.hair),
  rest: (_msg, s) => s.rest(),
  bindPad: (_msg, s) => s.bindPad(),
  useItem: (msg, s) => s.useItem(msg.at),
  moveItem: (msg, s) => s.moveItem(msg.from, msg.to, msg.turned),
  closeBag: (_msg, s) => s.closeBag(),
  openPile: (_msg, s) => s.openPile(),
  talk: (_msg, s) => s.talk(),
  train: (_msg, s) => s.train(),
  acceptQuest: (msg, s) => s.acceptQuest(msg.quest),
  deliver: (msg, s) => s.deliver(msg.quest),
  saveSkill: (msg, s) => s.saveSkill(msg.page, msg.skill),
  cheat: (msg, s) => s.cheat(msg.cheat),
  challenge: (_msg, s) => s.challenge(),
  answerChallenge: (msg, s) => s.answerChallenge(msg.accept),
  joinBattle: (_msg, s) => s.joinBattle(),
  chat: (msg, s) => s.chat(msg.text),
  statPoint: (msg, s) => s.statPoint(msg.stat, msg.add),
  openShop: (_msg, s) => s.openShop(),
  buy: (msg, s) => s.buy(msg.item),
  sell: (msg, s) => s.sell(msg.at, msg.count),
  exchange: (msg, s) => s.exchange(msg.from, msg.to),
  carve: (msg, s) => s.carve(msg.at),
  uncarve: (msg, s) => s.uncarve(msg.inscription),
  haircut: (msg, s) => s.haircut(msg.hair),
};
