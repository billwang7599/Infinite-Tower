/** Class strings shared by more than one screen or panel. */

/** Each variant sets its own colours, so no two classes fight over one property. */
const BUTTON_BASE =
  "cut-6 clip-cut cursor-pointer px-4 py-[7px] text-xs font-semibold tracking-[0.22em] uppercase "
  + "transition-[background-color,color,filter,translate] duration-150 ease-out enabled:active:translate-y-px "
  + "disabled:cursor-default focus-visible:outline-none focus-visible:inset-ring-2";

export const BUTTON = {
  plain: `${BUTTON_BASE} disabled:opacity-35 bg-pit/55 text-bone inset-ring inset-ring-bone/35 enabled:hover:bg-bone/10 `
    + "focus-visible:inset-ring-bone",
  primary: `${BUTTON_BASE} bg-cinnabar text-seal-ink [text-shadow:none] enabled:hover:brightness-110 `
    + "enabled:active:brightness-90 disabled:bg-cinnabar/20 disabled:text-bone/65 "
    + "focus-visible:inset-ring-seal-ink/60",
  danger: `${BUTTON_BASE} disabled:opacity-35 bg-pit/55 text-error inset-ring inset-ring-error/55 enabled:hover:bg-error/10 `
    + "focus-visible:inset-ring-error",
};

export const TEXT_INPUT =
  "bg-pit/70 px-3 py-2 text-base text-bone inset-ring inset-ring-bone/25 placeholder:text-bone/40 "
  + "focus-visible:outline-none focus-visible:inset-ring-cinnabar/70";

export const PANEL_TITLE = "text-[17px]/6 font-semibold tracking-[0.3em] text-bone uppercase text-shadow-letterpress";
export const PANEL_HEAD = "flex items-center justify-between pb-2 shadow-[0_1px_0_#e8dfc855,0_2px_0_#0008]";

export const WELL = "bg-pit/65 inset-ring inset-ring-bone/22 inset-shadow-[0_2px_6px_#000]";

export const LABEL = "text-[11px] font-semibold tracking-[0.26em] text-verdigris uppercase";

/** A native select, dressed as a carved well. */
export const SELECT =
  "cursor-pointer bg-pit/70 px-2.5 py-1.5 text-[13px] text-bone inset-ring inset-ring-bone/25 transition-shadow "
  + "hover:inset-ring-bone/45 focus-visible:outline-none focus-visible:inset-ring-cinnabar/70";

/** The keyboard focus ring for controls that aren't buttons (sliders, checkboxes, tabs). */
export const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cinnabar";

/** One type scale for every screen: a title, a section label (LABEL), body text, a hint under it, and small print. */
export const TEXT = {
  body: "text-[15px]/6 text-bone",
  hint: "text-[13px]/[18px] text-bone/55",
  small: "text-xs text-bone/45",
} as const;

/** What the HUD's loose text stands on over the world, so it reads on the brightest noon sky as at night (a test works
 * out the contrast). A small stone plate for a line of its own, and a shade, softer at its edges, behind the bars. */
export const HUD_PLATE = "cut-6 clip-cut bg-stone/80";
export const HUD_SHADE = "bg-pit/75";
/** A quieter line on either. */
export const HUD_QUIET = "text-bone/80";
