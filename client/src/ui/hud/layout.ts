import { useEffect, useState } from "react";
import { COMPASS } from "./compassMarks.js";

export interface Size {
  width: number;
  height: number;
}

export const MARGIN_PX = 16;

export const CORE_CARD_LEFT_PX = 16;
/** The widest the core card gets (it shrinks on short screens: vitals.ts). */
export const CORE_CARD_WIDTH_PX = 128;

/** The Rest button, bottom centre, by a campfire (OverworldHud.tsx). */
export const REST_BUTTON_BOTTOM_PX = 32;
export const REST_BUTTON_HEIGHT_PX = 46;

/** The HP and stamina bars' width (PlayerBars.tsx): wider on wide screens, so they read at a glance. */
export const vitalsWidthPx = (viewWidth: number): number => (viewWidth >= 1600 ? 360 : 300);

/** The top-left status block (name, bars, effects), from the stage's left edge (left-4). */
export const statusOf = (view: Size) => ({ right: 16 + vitalsWidthPx(view.width), bottom: 88 });
const PANEL_TOP_PX = 56;

// The region's name, the ping and the four buttons: 518 px measured with "Highmere: Castle Ward".
export const TOP_RIGHT = { top: 12, bottom: 12 + 36, widthPx: 530 };

export function fitCompass(view: Size): { top: number } {
  const status = statusOf(view);
  const left = (view.width - COMPASS.widthPx) / 2, right = left + COMPASS.widthPx;
  const clearOfStatus = left >= status.right + MARGIN_PX;
  if (clearOfStatus && right <= view.width - TOP_RIGHT.widthPx - 2 * MARGIN_PX) {
    return { top: TOP_RIGHT.top + (TOP_RIGHT.bottom - TOP_RIGHT.top - COMPASS.heightPx) / 2 };
  }
  return { top: (clearOfStatus ? TOP_RIGHT.bottom : Math.max(status.bottom, TOP_RIGHT.bottom)) + MARGIN_PX / 2 };
}

// The room that shrinks the panel least wins; the first on a tie.
const panelRooms = (view: Size) => {
  const status = statusOf(view);
  return [
    { top: PANEL_TOP_PX, left: status.right + MARGIN_PX },
    { top: status.bottom + MARGIN_PX / 2, left: CORE_CARD_LEFT_PX + CORE_CARD_WIDTH_PX + MARGIN_PX },
  ];
};

interface PanelFit {
  top: number;
  right: number;
  scale: number;
}

export function fitPanel(panel: Size, view: Size): PanelFit {
  let best: PanelFit | null = null;
  for (const room of panelRooms(view)) {
    const width = view.width - room.left - MARGIN_PX, height = view.height - room.top - MARGIN_PX;
    const scale = Math.max(0, Math.min(1, width / panel.width, height / panel.height));
    if (!best || scale > best.scale) best = { top: room.top, right: MARGIN_PX, scale };
  }
  return best!;
}

/** The foe's bar at its widest (BattleHud.tsx), and the narrowest it's still worth moving to. */
export const FOE_BAR_WIDTH_PX = 640;
const FOE_BAR_MIN_WIDTH_PX = 240;

/**
 * With a side panel open (it stands on the right, over the bar's own place), the foe's bar goes into the room left
 * of it, past the core card; null keeps it in its own place, bottom centre.
 */
export function fitFoeBar(view: Size, panelWidthPx: number | null): { left: number; widthPx: number } | null {
  if (panelWidthPx === null) return null;
  const from = CORE_CARD_LEFT_PX + CORE_CARD_WIDTH_PX + MARGIN_PX, to = view.width - panelWidthPx - 2 * MARGIN_PX;
  const widthPx = Math.min(FOE_BAR_WIDTH_PX, to - from);
  return widthPx < FOE_BAR_MIN_WIDTH_PX ? null : { left: from + (to - from - widthPx) / 2, widthPx };
}

export const stacksGrids = (view: Size): boolean => view.height > view.width;

const stageSize = (): Size => {
  const stage = document.getElementById("stage");
  return { width: stage?.clientWidth ?? innerWidth, height: stage?.clientHeight ?? innerHeight };
};

export function useStageSize(): Size {
  const [size, setSize] = useState(stageSize);
  useEffect(() => {
    const stage = document.getElementById("stage");
    if (!stage) return;
    const observer = new ResizeObserver(() => setSize(stageSize()));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  return size;
}
