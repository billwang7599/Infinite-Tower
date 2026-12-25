import type { Npc } from "./index.js";

export const BARBER: Npc = {
  stops: [
    {
      region: "market-ward",
      at: { x: -6.5, z: 7.5 },
      heading: "south",
      talk: [
        {
          lines: [
            "Perrin Shearman. My father sheared cloth for the castle; I shear whoever sits still.",
            "You avatars all come through the door in the same skin, so it's the hair folk know you by. Cut, colour or "
              + "both, it's the one price.",
          ],
          offer: { shop: "barber" },
        },
      ],
    },
  ],
};
