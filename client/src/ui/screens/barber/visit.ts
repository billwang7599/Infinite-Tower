import { formatPrice, sameHair, type Hair } from "@infinite-tower/shared";

/** Whether the barber would take this, and the line that says why not. The server has the last word. */
export function cutOffer(now: Hair, picked: Hair, price: number, money: number): { ready: boolean; note: string } {
  if (money < price) return { ready: false, note: `You're ${formatPrice(price - money)} short.` };
  if (sameHair(now, picked)) return { ready: false, note: "That's how you wear it now." };
  return { ready: true, note: "Style and colour together." };
}
