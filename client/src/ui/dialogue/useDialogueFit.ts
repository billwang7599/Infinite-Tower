import { eyeRowOf } from "../../gfx/portraits/pictures.js";
import { usePixelRatio } from "../components/usePixelRatio.js";
import { useGame } from "../context.js";
import { useStageSize } from "../hud/layout.js";
import { useStore } from "../useStore.js";
import { fitDialogue, type DialogueFit } from "./fit.js";

/** Where the conversation on screen is, or null with none. */
export function useDialogueFit(): DialogueFit | null {
  const { ui } = useGame();
  const talking = useStore(ui.dialogue, (s) => s.open);
  const eyeRow = useStore(ui.dialogue, (s) => eyeRowOf(s.npc));
  const panelWidthPx = useStore(ui.panel, (s) => (s.open ? s.widthPx : null));
  const view = useStageSize(), pixelRatio = usePixelRatio();
  return talking ? fitDialogue({ view, pixelRatio, panelWidthPx, eyeRow }) : null;
}
