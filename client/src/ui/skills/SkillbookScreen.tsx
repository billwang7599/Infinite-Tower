import { releaseTime, skillCost, skillOf, wordsOf, type Word } from "@infinite-tower/shared";
import { useMemo, useState } from "react";
import { CloseButton } from "../components/CloseButton.js";
import { NO_FOCUS } from "../components/noFocus.js";
import { BUTTON, PANEL_HEAD, PANEL_TITLE } from "../components/styles.js";
import { useAction } from "../components/useAction.js";
import { useGame } from "../context.js";
import { useStore } from "../useStore.js";
import { NO_CHANT, skillText, type ChantState } from "./chant.js";
import { BOOK_SIZES as SIZE } from "./bookLayout.js";
import { SkillBuilder } from "./SkillBuilder.js";

const PAGE = "flex h-full w-full cursor-pointer flex-col border-l-3 bg-pit/50 px-2 py-1 text-left inset-ring "
  + "transition-colors duration-150";
const PAGE_IDLE = "border-bone/35 inset-ring-bone/16 hover:bg-bone/5";

export function SkillbookScreen({ writingPage = null }: { writingPage?: number | null }) {
  const { ui: { skills, skillbookScreen }, input, actions: { saveSkill: save } } = useGame();
  const close = () => skillbookScreen.set({ open: false });
  const book = useStore(skills, (s) => s.book);
  const knownWords = useStore(skills, (s) => s.known);
  const known = useMemo(() => new Set<Word>(knownWords), [knownWords]);
  const [page, setPage] = useState(0);
  const [chant, setChant] = useState<ChantState>({ ...NO_CHANT, words: book[0] ? wordsOf(book[0]) : [] });
  const skill = skillOf(chant.words);
  const write = () => { if (skill && writingPage === null) save(page, skill); };
  const turnTo = (to: number) => {
    setPage(to);
    setChant({ ...NO_CHANT, words: book[to] ? wordsOf(book[to]) : [] });
  };

  useAction(input, ["writePage", "closeSkillbook"], (action) => {
    if (action === "writePage") write();
    else close();
  });

  // The plate (engraved's ::before) covers the section, which never scrolls: on a screen too short for the book only
  // the middle scrolls, so the head and the foot with Write stay on the plate.
  return (
    <section
      id="skillbook" aria-label="Skillbook"
      className={
        "pointer-events-auto absolute top-1/2 left-1/2 flex w-[min(720px,90%)] -translate-x-1/2 -translate-y-1/2 "
        + "animate-carve-in flex-col cut-14 engraved px-7 font-normal motion-reduce:animate-none"
      }
      style={{ paddingBlock: SIZE.padYPx, maxHeight: `calc(100% - ${2 * SIZE.screenMarginPx}px)` }}
    >
      <header className={`shrink-0 ${PANEL_HEAD}`} style={{ height: SIZE.headPx, marginBottom: SIZE.headGapPx }}>
        <h2 className={PANEL_TITLE}>Skillbook</h2>
        <CloseButton close={close} />
      </header>
      <div id="skillbook-body" className="min-h-0 flex-1 overflow-y-auto">
        <ol className="grid grid-cols-4 gap-2" style={{ height: SIZE.pageRowPx, marginBottom: SIZE.pagesGapPx }}>
          {book.map((written, i) => (
            <li key={i}>
              <button
                type="button" {...NO_FOCUS} data-page={i} onClick={() => turnTo(i)}
                title={written ? skillText(written) : undefined}
                className={`${PAGE} ${i === page ? "border-cinnabar inset-ring-cinnabar/50" : PAGE_IDLE}`}
              >
                <span className="text-xs text-verdigris">Page {i + 1}</span>
                <span className="line-clamp-1 text-xs">{written ? skillText(written) : "Blank"}</span>
              </button>
            </li>
          ))}
        </ol>
        {known.size === 0
          ? (
            <div id="skillbook-empty" className="flex flex-col items-center gap-2 py-6 text-center">
              <span aria-hidden className="size-2 rotate-45 bg-cinnabar/60" />
              <p className="text-[15px] text-bone/80">You don't know any words yet.</p>
              <p className="max-w-sm text-[13px]/[18px] text-bone/50">
                A page holds one skill, written in words you know. Until then, every page stays blank.
              </p>
            </div>
          )
          : <SkillBuilder chant={chant} known={known} input={input} change={setChant} />}
      </div>
      <footer
        className="flex shrink-0 items-center justify-between gap-4"
        style={{ height: SIZE.footPx, marginTop: SIZE.footGapPx }}
      >
        <p id="skill-cost" className="text-xs font-normal text-bone/60 tabular-nums">
          {skill ? `${skillCost(skill)} stamina · ${releaseTime(skill).toFixed(1)} s to release`
            : known.size > 0 ? "Pick a Form" : ""}
        </p>
        <div className="flex items-center gap-3">
          {writingPage !== null && (
            <p id="skillbook-writing" className="text-xs text-bone/70">Writing on page {writingPage + 1}…</p>
          )}
          {known.size > 0 && <button
            type="button" id="skillbook-write" {...NO_FOCUS} disabled={!skill || writingPage !== null} onClick={write}
            className={`pointer-events-auto ${BUTTON.primary}`}
          >
            Write on page {page + 1}
          </button>}
        </div>
      </footer>
    </section>
  );
}
