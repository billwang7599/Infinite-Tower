import { FIXED_DT } from "../core/time.js";

export const SKILL = {
  cost: { form: 8, element: 6, modifier: 3 },
  /**
   * A segment's words, past the first of a kind, weigh it down: each extra element, and each copy of a modifier,
   * adds its share of the segment's cost and wind-up, and each repeat adds `repeatGrowth` × the last one's (the
   * second Amplify +100%, the third +200%, ...). A modifier's first copy is about what it adds.
   */
  surcharge: {
    element: 0.8, amplify: 0.5, widen: 0.5, pierce: 0.5, split: 0.8, extend: 1, swift: 0.5, delay: 0, follow: 0.3,
  },
  repeatGrowth: 2,
  // Placeholder: each segment after the first multiplies the whole skill's cost by this.
  chainGrowth: 2,
  // A plain one-element cast winds up about as long as a heavy.
  releaseTime: { base: 0.7, perWord: 0.15 },
};

export const FORMS = ["bolt", "beam", "nova", "imbue", "self"] as const;
export type Form = (typeof FORMS)[number];

export const ELEMENTS = ["fire", "water", "earth", "air", "lightning", "light", "darkness"] as const;
export type SkillElement = (typeof ELEMENTS)[number];

export const OPPOSITE: Partial<Record<SkillElement, SkillElement>> = {
  fire: "water", water: "fire", earth: "air", air: "earth", light: "darkness", darkness: "light",
};

export const MODIFIER_FITS = {
  amplify: FORMS,
  widen: ["beam", "nova"],
  pierce: ["bolt", "beam"],
  split: ["bolt"],
  extend: ["beam", "nova", "imbue", "self"],
  swift: ["bolt", "beam", "imbue"],
  delay: FORMS,
  follow: ["bolt"],
} as const satisfies Record<string, readonly Form[]>;
export type Modifier = keyof typeof MODIFIER_FITS;
export const MODIFIERS = Object.keys(MODIFIER_FITS) as Modifier[];

export type Word = Form | SkillElement | Modifier;
export const WORDS: readonly Word[] = [...FORMS, ...ELEMENTS, ...MODIFIERS];

export interface Segment {
  form: Form;
  elements: readonly SkillElement[];
  modifiers: readonly Modifier[];
}

export interface Skill {
  segments: readonly [Segment, ...Segment[]];
}

export const SKILLBOOK_PAGES = 4;
export type Skillbook = readonly (Skill | null)[];
export const blankSkillbook = (): Skillbook => Array.from({ length: SKILLBOOK_PAGES }, () => null);
export const SAVE_IN_FIGHT_TIME = 2;

const sameWords = <T>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && a.every((word, i) => word === b[i]);

export const sameSkill = (a: Skill, b: Skill): boolean =>
  a.segments.length === b.segments.length && a.segments.every((s, i) => {
    const t = b.segments[i]!;
    return s.form === t.form && sameWords(s.elements, t.elements) && sameWords(s.modifiers, t.modifiers);
  });

export type Rejection = "not-learned" | "no-chaining" | "repeated" | "opposite" | "doesnt-fit";

export interface SkillProblem {
  segment: number;
  word: Word;
  /** Its index among the segment's words of its kind (the form is 0). */
  at: number;
  why: Rejection;
}

const isForm = (word: Word): word is Form => (FORMS as readonly Word[]).includes(word);
const isElement = (word: Word): word is SkillElement => (ELEMENTS as readonly Word[]).includes(word);

export type WordKind = "form" | "element" | "modifier";
export const wordKind = (word: Word): WordKind => (isForm(word) ? "form" : isElement(word) ? "element" : "modifier");

export const NEXT_WORDS: Record<WordKind | "start", readonly WordKind[]> = {
  start: ["form"], form: ["element"], element: ["element", "modifier", "form"], modifier: ["modifier", "form"],
};

/** null for no words, or words out of NEXT_WORDS' order. */
export function skillOf(words: readonly Word[]): Skill | null {
  const segments: { form: Form; elements: SkillElement[]; modifiers: Modifier[] }[] = [];
  let last: WordKind | "start" = "start";
  for (const word of words) {
    const kind = wordKind(word);
    if (!NEXT_WORDS[last].includes(kind)) return null;
    last = kind;
    if (isForm(word)) segments.push({ form: word, elements: [], modifiers: [] });
    else if (isElement(word)) segments.at(-1)!.elements.push(word);
    else segments.at(-1)!.modifiers.push(word);
  }
  const [first, ...rest] = segments;
  return first ? { segments: [first, ...rest] } : null;
}

export const wordsOf = (skill: Skill): Word[] => skill.segments.flatMap((s) => [s.form, ...s.elements, ...s.modifiers]);

// `segment` holds only words already accepted; a Form word fills the segment's form box.
export function validateWord(
  word: Word, segment: Segment, segmentIndex: number, known: ReadonlySet<Word>,
): Rejection | null {
  if (!known.has(word)) return "not-learned";
  if (isForm(word)) {
    const formsKnown = FORMS.filter((form) => known.has(form)).length;
    return segmentIndex > 0 && formsKnown < 2 ? "no-chaining" : null;
  }
  if (isElement(word)) {
    if (segment.elements.includes(word)) return "repeated";
    const opposite = OPPOSITE[word];
    return opposite && segment.elements.includes(opposite) ? "opposite" : null;
  }
  return (MODIFIER_FITS[word] as readonly Form[]).includes(segment.form) ? null : "doesnt-fit";
}

export function validateSkill(skill: Skill, known: ReadonlySet<Word>): SkillProblem[] {
  const problems: SkillProblem[] = [];
  skill.segments.forEach((full, segment) => {
    const accepted = { form: full.form, elements: [] as SkillElement[], modifiers: [] as Modifier[] };
    const judge = <W extends Word>(word: W, at: number, keep: W[] | null) => {
      const why = validateWord(word, accepted, segment, known);
      if (why) problems.push({ segment, word, at, why });
      else keep?.push(word);
    };
    judge(full.form, 0, null);
    full.elements.forEach((element, at) => judge(element, at, accepted.elements));
    full.modifiers.forEach((modifier, at) => judge(modifier, at, accepted.modifiers));
  });
  return problems;
}

/** 1 + the surcharges of a segment's extra words: what its cost and wind-up are multiplied by. */
export function segmentWeight({ elements, modifiers }: Segment): number {
  const { surcharge, repeatGrowth } = SKILL;
  const copies = new Map<keyof typeof surcharge, number>([["element", Math.max(0, elements.length - 1)]]);
  for (const modifier of modifiers) copies.set(modifier, (copies.get(modifier) ?? 0) + 1);
  let weight = 1;
  for (const [kind, n] of copies) {
    if (n > 0 && surcharge[kind] > 0) weight += surcharge[kind] * (repeatGrowth ** n - 1) / (repeatGrowth - 1);
  }
  return weight;
}

/** One segment's own cost, before the chain's growth: what a held Beam pays a second, too. */
export function segmentCost(segment: Segment): number {
  const { cost } = SKILL;
  const words = cost.form + segment.elements.length * cost.element + segment.modifiers.length * cost.modifier;
  return words * segmentWeight(segment);
}

export function skillCost(skill: Skill, scale = 1): number {
  const words = skill.segments.reduce((sum, segment) => sum + segmentCost(segment), 0);
  return words * SKILL.chainGrowth ** (skill.segments.length - 1) * scale;
}

/** Weighed as the cost is: by word, each segment's words by its weight, and the chain's growth on the whole. */
export function releaseTime(skill: Skill): number {
  const { base, perWord } = SKILL.releaseTime;
  const words = skill.segments.reduce(
    (sum, segment) => sum + (1 + segment.elements.length + segment.modifiers.length) * segmentWeight(segment), 0,
  );
  const time = (base * segmentWeight(skill.segments[0]) + perWord * words) * SKILL.chainGrowth ** (skill.segments.length - 1);
  // Up to a whole fight step, so it's released on the step it says.
  return Math.ceil(time / FIXED_DT - 1e-6) * FIXED_DT;
}
