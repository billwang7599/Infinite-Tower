import { SAVE_IN_FIGHT_TIME, skillOf, type Word } from "@infinite-tower/shared";
import { useMemo } from "react";
import { NO_FOCUS } from "../components/noFocus.js";
import { BUTTON } from "../components/styles.js";
import { useAction } from "../components/useAction.js";
import { useGame } from "../context.js";
import { useStore } from "../useStore.js";
import { NO_CHANT, skillText } from "./chant.js";
import { CHANT_BOTTOM_CSS, CHANT_LAYOUT, CHANT_SIZES } from "./chantLayout.js";
import { SkillBuilder } from "./SkillBuilder.js";

export function ChantPopup() {
  const { ui: { chant, skills, battle: hud }, input, actions: { castSkill: cast, saveSkill: save } } = useGame();
  const state = useStore(chant, (s) => s);
  const { open, words } = state;
  const writingPage = useStore(hud, (s) => s.writingPage);
  const knownWords = useStore(skills, (s) => s.known);
  const book = useStore(skills, (s) => s.book);
  const inHand = useStore(hud, (s) => s.skillbookInHand);
  const fighting = useStore(hud, (s) => s.result === "fighting");
  const known = useMemo(() => new Set<Word>(knownWords), [knownWords]);
  const skill = skillOf(words);

  const busy = writingPage !== null;
  const releaseNow = () => {
    if (!skill || busy) return;
    cast(skill);
    chant.set(NO_CHANT);
  };

  useAction(input, ["chant", "closeChant", "releaseChant"], (action, repeat) => {
    if (!open) {
      if (action !== "chant") return false;
      if (!repeat && fighting) chant.set({ open: true, kind: null });
      return;
    }
    if (action === "releaseChant") releaseNow();
    else if (!repeat) chant.set({ open: false });
  });

  if (!open) return null;
  const { topShare, widthShare, maxWidthPx } = CHANT_LAYOUT, { padXPx, padYPx } = CHANT_SIZES;
  return (
    <section
      id="chant" aria-label="Chant"
      className={
        "pointer-events-auto absolute left-1/2 -translate-x-1/2 animate-carve-in overflow-y-auto cut-14 engraved "
        + "font-normal motion-reduce:animate-none"
      }
      style={{
        bottom: CHANT_BOTTOM_CSS, maxHeight: `calc(${(1 - topShare) * 100}% - ${CHANT_BOTTOM_CSS})`,
        width: `min(${maxWidthPx}px, ${widthShare * 100}%)`, padding: `${padYPx}px ${padXPx}px`,
      }}
    >
      <SkillBuilder
        chant={state} known={known} input={input} busy={busy} change={(to) => chant.set(to)} compact
        beside={
          <button
            type="button" id="chant-release" {...NO_FOCUS} disabled={!skill || busy} onClick={releaseNow}
            className={`pointer-events-auto shrink-0 ${BUTTON.primary}`}
          >
            Release
          </button>
        }
      />
      {inHand && book.length > 0 && (
        <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
          {book.map((written, page) => (
            <button
              type="button" key={page} {...NO_FOCUS} data-page={page} disabled={!skill || busy}
              title={written ? skillText(written) : "Blank"} onClick={() => skill && save(page, skill)}
              className={`pointer-events-auto ${BUTTON.plain}`}
            >
              Write on page {page + 1}
            </button>
          ))}
        </div>
      )}
      {busy && (
        <div id="chant-writing" className="mt-3 text-center text-xs text-bone/70">
          Writing on page {writingPage + 1}…
          <div className="mt-1 h-1.5 carved">
            <div
              className="h-full origin-left animate-page-fill bg-cinnabar"
              style={{ animationDuration: `${SAVE_IN_FIGHT_TIME}s` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
