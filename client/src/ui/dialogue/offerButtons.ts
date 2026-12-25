import type { DialogueOffer } from "@infinite-tower/shared";

export const OFFER_BUTTONS: Record<DialogueOffer["kind"], string> = {
  quest: "Accept", deliver: "Hand over", shop: "Trade", haircut: "Choose a cut", train: "Begin",
};
