# Skills

Status: **mostly built**. Bill's design, condensed (his own doc isn't in the repo). A skill is a chain of words
cast in fights. Built: the grammar (`shared/src/skills/skill.ts`), every Form, element, modifier and reaction, the
words each player knows, chanting, the skillbook's pages and quick-cast, any fighter's skills (`Skilled`), the Goblin
Warlock that casts, and the effects' looks. The numbers are in `SKILL_EFFECTS` (`shared/src/skills/effects.ts`); the
formulas in FORMULAS.md, "Skills"; the words for talking about skills in AGENTS.md ("Words").

## Decided by Bill

- **Grammar.** A skill is one or more segments, each a Form, then elements, then modifiers. Each segment fires when
  the one before completes. A skill is data, not parsed text. Nothing about skills is magic-only: they make magic,
  enhance yourself or anything else (they were called spells).
- **Forms**: Bolt (a projectile), Beam (a held stream), Nova (a burst round its origin), Imbue (carried on your next
  hits), Self (you only, for now). Summon is out for now.
- **Elements** are a set: Fire, Water, Earth, Air, Lightning, Light, Darkness, each its own damage type with a status
  (Burning, Wet, Rooted, Pushed, Shocked, Marked, Cursed). Opposites (Fire and Water, Earth and Air, Light and
  Darkness) can't share a segment, but may be in different ones.
- **Reactions** on whoever a skill hits, players in duels too, each with a cooldown per target: Conduct (Lightning on
  Wet), Doused (Fire on Wet, Water on Burning), Fanned (Air on Burning), Eclipse (Darkness on Marked).
- **Modifiers** change their whole segment, in order, each applied to the shot built so far: Amplify, Widen, Pierce,
  Split, Extend (only ever "lasts longer"; on a Nova a lingering cloud, like Minecraft's lingering potion), Swift,
  Delay, Follow (homing: skills may home, weapons don't). A repeat is a full step, no diminishing returns; repeats
  will cost more stamina later. Which fit which Form: Amplify any; Widen Beam and Nova; Pierce Bolt and Beam; Split
  Bolt; Extend Beam, Nova, Imbue and Self; Swift Bolt, Beam and Imbue.
- **Split** splits a Bolt, and each further Split splits the split ones again (2ⁿ Bolts, each smaller and weaker);
  they start round you and fly in to meet a point ahead, so they don't spawn in a line.
- **No caps** on modifiers or segments, in the rules, the builder or the wire: stamina is the only limit (plus guards
  on the server's work). Cost grows exponentially with the segments. No mana, no cooldowns.
- **Casting** takes a release time by word count; stamina is paid at release. You move slower while winding up; a
  dodge cancels it, and so does a hit that staggers you. Your own skills never hurt you. A Beam is held and paid as it
  runs.
- **Skill damage** scales with skillpower (it may become soul power later, for the lore).
- **Lock-on stays, so skills are balanced on the defender's side**: a Bolt flies at where the target is, never where
  it's going; Follow turns slowly enough for a late dodge; the Kobold sometimes steps aside from a Bolt winding up at
  it. The wind-up, the slower walk and the cost keep skills from being spammed. Skills ignore dodge i-frames, hurt
  invulnerability and blocks, for now.
- **Aim**: skills aim as the bow does (one aim): at the locked target, or at the crosshair unlocked. Follow homes onto
  the locked enemy, or unlocked the one nearest the aim's line.
- **Fights only.** Anyone may chant, with no book, and quick-cast: players, enemies, other players. Others' chant words
  show in a small popup in front of them while they chant; your own is the big popup. Interrupts are the same for
  every chanter. One cast at a time per fighter for now (maybe two later).
- **Chanting** opens a big popup in the middle: a carousel of squares filled one word at a time (a Form, then
  elements, modifiers or a Form; a Form starts the next segment, the filled squares sliding left). Words are clicked,
  searched (Tab), or picked in two steps: 1 Form, 2 Element, 3 Modifier, then that kind's words by number. Its keys are
  a layer of their own, so 1-4 don't cast there. The fight goes on and you can't move; only a stagger cancels it; a
  dodge closes it and keeps the squares. A chanted skill costs the same as a saved one and is for that cast only.
- **The skillbook** is an item held in a hand. It only saves skills for quick-cast: 4 pages, keys 1-4 (rebindable).
  Writing a page in a fight is like chanting (standing still, a stagger cancels it, it takes time). Pages and words
  are saved and checked by the server, and kept on death.
- **Words** are learned per player and saved. A new player knows none. Words are found (ruins, old
  books), bought or taught by characters, never picked up by hearing someone chant them. Not built yet.
- **Word books** (not built): a found word is an item. Reading it teaches the word and uses it up; unread, it can be
  sold, given or wagered, and drops on death like anything carried. With absolute mastery of a word (its mastery
  ceiling) a player can write it into a new book, at a cost in money or materials. **Exclusive** words, the rarest,
  can never be written; that their found books can still be traded unread is a draft.

## Drafts (the agents', changeable)

- Every number, in `SKILL_EFFECTS`.
- Self per element: Empowered (Fire), cleansing heal (Water), Warded (Earth), Hasted (Air), Charged (Lightning), a
  Light shield, Siphoning (Darkness). Fused Self buffs for some pairs (Bill asked for "buff skills with a timer"):
  Frenzy, Renewal, Bulwark, Bloodrage.
- One status system for statuses, buffs and debuffs; a status may be permanent, which is how inscriptions and
  blessings plug in.
- Imbue imbues your own sword; a share of a hit scales its damage and poise, statuses go on in full.
- Which modifiers fit which Form beyond Bill's list (Delay fits every Form, Follow only Bolt); a repeated element is
  refused; Lightning has no opposite.

## Open

- Which words are found, bought or taught, and where; which are exclusive; what writing one costs.
- How much repeated modifiers cost more.
- Clouds: Bill said they last until the fight ends; the game has them fade after a while (a draft).
- Whether a cast should block the next until its last effect ends.
- Multicast; boss AI that builds chants to suit the situation; statuses from enemies' own attacks.
- Statuses shown on their targets, and skill sounds.
