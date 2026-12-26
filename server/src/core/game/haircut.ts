import { coinsFor, sameHair, type Hair } from "@infinite-tower/shared";
import { BARBER_SHOP, HAIRCUT_PRICE } from "../content/shops.js";
import type { GameSession } from "./session.js";
import { done, pay, receive, trading } from "./shop.js";

/**
 * Paid for and worn at once, or neither. A character with no hair picked yet still has that free answer to give
 * (`setHair`), so it isn't sold one.
 */
export function cutHair(session: GameSession, hair: Hair): void {
  const now = session.character?.hair;
  if (trading(session) !== BARBER_SHOP || !now) return;
  const refuse = (reason: "sameHair" | "tooPoor" | "noRoom") => done(session, BARBER_SHOP, { kind: "refused", reason });
  if (sameHair(now, hair)) return refuse("sameHair");
  const paid = pay(session.gear, HAIRCUT_PRICE);
  if (!paid) return refuse("tooPoor");
  const got = receive(paid.gear, coinsFor(paid.change));
  if (!got) return refuse("noRoom");
  session.gear = got.gear;
  session.wearHair(hair);
  done(session, BARBER_SHOP, { kind: "haircut", price: HAIRCUT_PRICE, onCloth: got.onCloth });
  session.closeShop();
}
