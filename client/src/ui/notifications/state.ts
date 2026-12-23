/** The stores of the notices in the corner. Game code goes through `say`, not these. */
import { Store } from "../store.js";
import type { GameEvent } from "./say.js";

export interface Notice {
  /** Unique per notice: the React key, and what dismissing goes by (the text can repeat). */
  id: number;
  text: string;
  /** Pushed out by newer ones: it fades out, then the UI dismisses it. */
  leaving: boolean;
  /** Goes up when a notice of its kind is added to it, so its time on screen starts over. */
  revision: number;
  /** Its kind and how many things it tells of, when notices of one kind combine. */
  group?: { key: string; count: number };
}

/**
 * Notices of one kind (a full bag) combine while one shows: the one on screen is told the total and keeps its place.
 * `text` words the total; the first of a kind shows its own, more exact, line.
 */
export interface NoticeGroup {
  key: string;
  count: number;
  text: (total: number) => string;
}

export interface NoticesState {
  /** Oldest first. */
  items: readonly Notice[];
}

export class Notifications {
  readonly notices = new Store<NoticesState>({ items: [] });
  readonly said = new Store<{ event: GameEvent | null }>({ event: null });

  /** Notices showing at once; one more and the oldest starts leaving. */
  static readonly MAX_NOTICES = 5;
  /** Notices listed, leaving ones too, so they can't pile up if nothing dismisses them. */
  private static readonly MAX_NOTICE_ROWS = 2 * Notifications.MAX_NOTICES;
  private nextNoticeId = 1;

  /** Past MAX_NOTICES the oldest showing one is marked leaving. One of a `group` showing already is added to. */
  notify(text: string, group?: NoticeGroup): void {
    const current = this.notices.get().items;
    const same = group && current.find((n) => !n.leaving && n.group?.key === group.key);
    if (group && same) {
      const count = same.group!.count + group.count;
      const combined = { ...same, text: group.text(count), group: { key: group.key, count }, revision: same.revision + 1 };
      this.notices.set({ items: current.map((n) => (n === same ? combined : n)) });
      return;
    }
    const kind = group && { key: group.key, count: group.count };
    const notice: Notice = { id: this.nextNoticeId++, text, leaving: false, revision: 0, ...(kind && { group: kind }) };
    const items = [...current, notice];
    const showing = items.filter((n) => !n.leaving);
    const oldest = showing.length > Notifications.MAX_NOTICES ? showing[0] : undefined;
    const next = items.map((n) => (n === oldest ? { ...n, leaving: true } : n));
    this.notices.set({ items: next.slice(-Notifications.MAX_NOTICE_ROWS) });
  }

  /** Takes every notice down (leaving the world). */
  clear(): void {
    this.notices.set({ items: [] });
  }

  /** Arrows so they can be passed as props unbound. */
  readonly dismissNotice = (id: number): void => {
    this.notices.set({ items: this.notices.get().items.filter((n) => n.id !== id) });
  };
}
