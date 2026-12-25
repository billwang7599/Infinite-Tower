import { useStageSize } from "../hud/layout.js";
import type { Store } from "../store.js";
import { NO_FOCUS } from "../components/noFocus.js";
import { useStore } from "../useStore.js";
import { placeNotices } from "./placement.js";
import type { Notice, NoticesState } from "./state.js";
import { useFadeOut } from "./useFadeOut.js";

const SHOW_MS = 8000;
/** The card's edge on the corner's side, fading out toward the middle. */
const FROM_RIGHT = "border-r-3 border-cinnabar bg-linear-to-r from-transparent via-stone/88 via-24% to-stone/88 pr-1.5 pl-10";
const FROM_LEFT = "border-l-3 border-cinnabar bg-linear-to-l from-transparent via-stone/88 via-24% to-stone/88 pl-3 pr-6";
const FADE_MS = 500;

type Dismiss = (id: number) => void;

interface NoticesProps {
  notices: Store<NoticesState>;
  dismiss: Dismiss;
  /** The open side panel's width as shown, or null: the stack moves clear of it (placement.ts). */
  panelWidthPx: number | null;
  /** The Interact prompt is up (bottom centre): the stack rises above it. */
  promptUp: boolean;
  /** The right end of the conversation on screen, or null. */
  talkRightPx: number | null;
  /** A screen covers the corner: the stack hides, and none times out until it's let go. */
  held: boolean;
}

/** Stacked in a corner (placement.ts), newest at the bottom. Only their × takes clicks. */
export function Notices({ notices, dismiss, panelWidthPx, promptUp, talkRightPx, held }: NoticesProps) {
  const items = useStore(notices, (s) => s.items);
  const { corner, widthPx, ...at } = placeNotices({ view: useStageSize(), panelWidthPx, promptUp, talkRightPx });
  const fromLeft = corner === "topLeft";
  return (
    <div
      id="notices" data-corner={corner}
      style={{ ...at, width: widthPx }}
      className={`pointer-events-none absolute flex flex-col ${fromLeft ? "items-start" : "items-end"} ${
        held ? "invisible" : ""
      }`}
    >
      {items.map((n) => (
        <NoticeRow key={n.id} notice={n} dismiss={dismiss} held={held} fromLeft={fromLeft} />
      ))}
    </div>
  );
}

/**
 * Fades in, holds, then fades out while its row collapses (so the ones above settle down) and dismisses itself. The
 * ×, or being pushed out by newer ones (`leaving`), skips to the fade out.
 */
interface RowProps {
  notice: Notice;
  dismiss: Dismiss;
  held: boolean;
  /** In the top-left corner: it slides in from the left, edged on the left. */
  fromLeft: boolean;
}

function NoticeRow({ notice, dismiss, held, fromLeft }: RowProps) {
  const { leaving, leave } = useFadeOut(notice.id, dismiss, SHOW_MS, FADE_MS, notice.leaving, held, notice.revision);
  const slide = fromLeft
    ? { start: "starting:-translate-x-8", out: "-translate-x-4" }
    : { start: "starting:translate-x-8", out: "translate-x-4" };
  return (
    // grid-rows 1fr -> 0fr collapses the row smoothly; starting: is the first frame, so it also fades / grows in.
    <div
      data-notice
      style={{ transitionDuration: `${FADE_MS}ms` }}
      className={`grid max-w-full transition-all ease-out starting:grid-rows-[0fr] ${slide.start} starting:opacity-0 ${
        leaving ? `grid-rows-[0fr] ${slide.out} opacity-0` : "grid-rows-[1fr] translate-x-0 opacity-100"
      }`}
    >
      {/* overflow-hidden for the collapse; the gap above is inside it, so that collapses too */}
      <div className="min-h-0 overflow-hidden">
        <div
          className={`mt-2 flex items-start gap-2 py-1.5 text-bone ${fromLeft ? FROM_LEFT : FROM_RIGHT}`}
        >
          <span className="min-w-0 text-[15px]/snug font-normal tracking-[0.04em] wrap-break-word text-shadow-hud">
            {notice.text}
          </span>
          <button
            type="button" aria-label="Dismiss" {...NO_FOCUS} onClick={leave}
            className={
              "pointer-events-auto flex size-5 shrink-0 cursor-pointer items-center justify-center text-sm/none "
              + "text-bone/60 transition-colors hover:text-cinnabar"
            }
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}
