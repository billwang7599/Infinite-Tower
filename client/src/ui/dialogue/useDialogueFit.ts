import { useEffect, useState } from "react";
import { eyeRowOf } from "../../gfx/portraits/pictures.js";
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

/** Also as the window moves to another screen, which needn't resize it. */
function usePixelRatio(): number {
  const [ratio, setRatio] = useState(devicePixelRatio);
  useEffect(() => {
    const query = matchMedia(`(resolution: ${ratio}dppx)`);
    const changed = () => setRatio(devicePixelRatio);
    query.addEventListener("change", changed);
    return () => query.removeEventListener("change", changed);
  }, [ratio]);
  return ratio;
}
