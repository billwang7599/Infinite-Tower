# AGENTS.md

Infinite Tower is a browser RPG shared with everyone online: souls-like fights in small 3D arenas, an HD-2D overworld
(pixel-sprite people on 3D ground), a world of Tower floors. A TypeScript monorepo: `shared/` (code both sides run),
`server/` (Node, authoritative, hexagonal), `client/` (Vite, Babylon.js, React) and `art-lab/` (a dev tool for
drawing art, never shipped).

**Read [plan/vision.md](plan/vision.md) first**: it's Bill's picture of the whole game, and every task should fit it.
Then [ARCHITECTURE.md](ARCHITECTURE.md) before changing code you haven't worked in, and [ART.md](ART.md) for anything
drawn. Bill's rules for every project are in `~/.pi/agent/AGENTS.md`; this file has only what's specific to this repo.

## Who decides

Bill trusts agents to decide on their own. Ask him only about big, game-defining mechanics (what the game is about,
not how a number is tuned), with the options. Keep no log of small choices: the code, tests and PR description hold
them. A new decision of Bill's goes in plan/vision.md, or the plan that owns its topic, once.

The world as it stands is a test world ("the starter stuff is just to test things"): its regions, items and numbers
may be changed freely.

## The docs

- [plan/vision.md](plan/vision.md): the whole game's picture, what's decided, next and open.
- [plan/](plan/README.md): one file per area, its decisions in detail and its open questions.
- [README.md](README.md): what the game is, how to run and host it.
- [ARCHITECTURE.md](ARCHITECTURE.md): how the pieces fit and talk, the rules, the folders, recipes for adding things.
- [FORMULAS.md](FORMULAS.md): the shape of each gameplay calculation and the file that owns its numbers.
- [ART.md](ART.md): the art direction, the art lab and Blender; its Image assets table is a CC0 licence ledger.
- [SOUNDS.md](SOUNDS.md): a CC0 licence ledger; every sound or music file added or removed changes its row.

Docs are overviews. Update one only when the big picture, a rule or a decision changes. Never add file listings,
tuning numbers, test names or counts, or change logs: they belong in the code, the tests and the PR description.

## Rules that hold everywhere

- **The server decides**; the client asks and draws. Core plus outlets, one owner each for keys, drawing, sound and
  what the player is told (ARCHITECTURE.md, "Rules"). Ask before adding a package core may import.
- Strict TypeScript, ESM with `.js` imports, `import type`; unused names fail typecheck (prefix a kept one with `_`).
- Files stay small and single-purpose (roughly under 200 lines): a folder per mode, enemy or screen; UI used by more
  than one screen in `ui/components/`. Follow the naming of the folder you're in.
- React components are PascalCase `.tsx` files that export only components (constants go in a `.ts` beside them).
  Tailwind v4 classes are written out in full; theme tokens are in `client/src/ui/styles.css`.
- **Game time is seconds** (a name ending in Time, Delay or Duration is seconds); milliseconds say `Ms`, and a name
  says what kind of number it holds (`lungeSpeed`, `staminaRegenPerSec`).
- **Words**: the **overworld** is the map you walk, a **battle** a fight, the **arena** where it happens. **Gear** is
  anything equipped. A **skill** is built from **words** (a form, elements, modifiers); a **skill sequence** is one
  string of words; **building** is chanting or quick-casting it, **release** is when it fires, a **cast** the whole
  lifecycle. Avoid "channel".
- Assets are CC0 only and logged; prefer procedural.

## Commands and the database

The commands are in the README ("Running it"); run them from the root (the workspaces have no typecheck of their own).

Settings come from `.env` (git-ignored, copied from `.env.example`). A new one goes in `.env.example` with a working
dev value and is read in `server/src/env.ts` (or `loadEnv` in `client/vite.config.ts` for the dev proxy). Never
commit `.env` or put a database address in code. Dev cheats need `CHEATS=1` (`.env.example` sets it; production never
does): F1 opens the admin panel, `/help` in chat lists the cheats.

Database (Drizzle): query with the builder, `` sql`...` `` only where it can't express something. After changing
`schema.ts`, always run `db:generate`, read the SQL and commit it with `migrations/meta/` (typecheck passes without
it, but the database never gets the change). A data change drizzle-kit can't work out: `db:generate -- --custom`.
Never edit a merged migration or `meta/`; after rebasing onto a new migration, drop yours (`npx drizzle-kit drop` in
`server/`) and generate it again. "Relation ... already exists" on start means the database came from another
branch: `db:reset`. Before launch, while no real player's data exists, the migrations get squashed into one.

## Tests and done

- Tests mirror `src/` in each workspace's `test/` (`node:test` through tsx, each with its own tsconfig). Server core
  is tested through its ports with the fakes in `server/test/fixtures/`, the HTTP API with `app.inject()`. Fake time
  and chance with node:test's mocks (mock `Math.random` before an `Overworld` is made); step fights by hand (await
  `initPhysics()` first). Tests check mechanics, never who wins a fight.
- Done means `npm test`, `npm run typecheck` and `npm run build` pass (CI runs them on every PR into `main`), the docs
  still match, and it's tried in a headless browser: log in as test3 or test2 through `/api/login`, open `/?debug`,
  and use the debug handles (`window.encounter(...)`, `window.cast(...)`, `window.audio()`) or F1. What has no unit
  tests (drawing, React screens, how a fight feels, the Postgres stores) is always tried in a browser.

## Never

- Never log in as test1 on Bill's dev server: it's his, and a second login kicks him out.
- Never touch Bill's dev servers (:8787 and :5173, in the main checkout): saving a server file there restarts his.
- Never commit `.env`, secrets or `.bookmarks`.
- Never merge a red PR: GitHub won't block it on this repo, so check CI yourself.
- PRs are squash-merged. Read inline review comments with
  `gh api repos/billwang7599/Infinite-Tower/pulls/<n>/comments`, and resolve each thread after fixing it.

## Worktrees and subagents

- Worktree: `git worktree add /tmp/it-<branch> -b <branch> <base>`, then `npm ci` (never symlink `node_modules`:
  `@infinite-tower/shared` would resolve to the other checkout).
- One that runs the game gets its own database (`docker compose exec -T db createdb -U infinite_tower it_<name>`), its
  own `.env` (`npm run env:init`, then `DATABASE_URL` and `PORT`) and its own ports (`npm run dev -w` each workspace),
  and drops the database after (`dropdb`).
- Whichever of two PRs merges second rebases and fixes the doc conflicts.
