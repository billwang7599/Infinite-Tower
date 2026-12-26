import { PACE_NAMES } from "@infinite-tower/shared";
import { NO_FOCUS } from "../../components/noFocus.js";
import { useGame } from "../../context.js";
import { useStore } from "../../useStore.js";
import { outletOf } from "./admin.js";
import { choosePace } from "./pace.js";

/** The dev sword pace's choice, in the panel's own chips; it applies from the next fight started. */
export function PaceChips({ chip, chipOn }: { chip: string; chipOn: string }) {
  const game = useGame();
  const pace = useStore(game.ui.admin, (s) => s.pace);
  return PACE_NAMES.map((name) => (
    <button key={name} type="button" data-pace={name} {...NO_FOCUS} className={name === pace ? chipOn : chip}
      onClick={() => choosePace(outletOf(game), name)}>
      {name}
    </button>
  ));
}
