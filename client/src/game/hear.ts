import { say } from "../ui/notifications/say.js";
import type { UiState } from "../ui/state.js";
import { NPC_LOOKS } from "../visuals/visuals.js";
import type { Joined } from "../net/net.js";
import type { Faces } from "./faces.js";

export function hear({ net, welcome }: Joined, ui: UiState, faces: Faces): void {
  ui.askWhoYouAre(welcome.character);
  /** Counts conversations, and what calls off one that's about to open. */
  let talks = 0;
  net.on("encounter", () => {
    talks++;
    ui.fightCameFirst();
  });
  ui.skills.set({ known: welcome.knownWords, book: welcome.skillbook });
  ui.chat.set({ open: false, focused: false, lines: welcome.chat });
  ui.questbook.set({ open: false, quests: welcome.questbook });
  net.on("questbook", ({ quests, news }) => {
    ui.questbook.set({ quests });
    for (const told of news) say(ui.notifications, { kind: "quest", news: told });
  });
  net.on("chat", ({ line }) => ui.hearChat([line]));
  net.on("chatRefused", ({ reason }) => say(ui.notifications, { kind: "chatRefused", reason }));
  net.on("challengeNews", ({ news }) => {
    if (news.kind === "received") ui.challenge.set({ from: news.from });
    else if (news.kind === "expired" || news.kind === "cancelled") ui.challenge.set({ from: null });
    say(ui.notifications, { kind: "challenge", news });
  });
  net.on("joinRefused", ({ reason }) => say(ui.notifications, { kind: "joinRefused", reason }));
  net.on("dialogue", ({ npc, trace, lines, offer }) => {
    const { name } = NPC_LOOKS[npc];
    const asked = ++talks;
    if (trace) return ui.openDialogue(`${name}'s bedroll`, null, lines);
    const open = (face: HTMLImageElement | null) => ui.openDialogue(name, npc, lines, offer, face);
    const face = faces.get(npc);
    if (face) return open(face);
    // Its picture is still on the way. Something else may have begun by the time it's here.
    void faces.wait(npc).then((late) => {
      if (asked === talks && ui.screen.get().mode === "overworld") open(late);
    });
  });
  net.on("shop", ({ shop }) => ui.showShop(shop));
  net.on("trade", (msg) => {
    ui.traded(msg.news, msg.shop);
    say(ui.notifications, { kind: "trade", news: msg.news });
  });
  net.on("rested", () => say(ui.notifications, { kind: "rested" }));
  net.on("padBound", ({ already }) => say(ui.notifications, { kind: "padBound", already }));
  net.on("itemUsed", ({ item }) => say(ui.notifications, { kind: "itemUsed", item }));
  net.on("core", ({ core, brokeThrough }) => {
    if (brokeThrough) say(ui.notifications, { kind: "breakthrough", core });
  });
  net.on("faith", ({ gained, blessed }) => say(ui.notifications, { kind: "faith", gained, blessed }));
  net.on("healed", () => say(ui.notifications, { kind: "healed" }));
  net.on("given", ({ item, count, left, from }) =>
    say(ui.notifications, { kind: "given", item, count, left, ...(from === undefined ? {} : { from }) }));
  net.on("gave", ({ to, item, count, left }) => say(ui.notifications, { kind: "gave", to, item, count, left }));
  net.on("giveRefused", ({ to }) => say(ui.notifications, { kind: "giveRefused", to }));
  net.on("invulnerable", (msg) => ui.admin.set({ invulnerable: msg.on }));
  net.on("keepInventory", (msg) => ui.admin.set({ keepInventory: msg.on }));
  net.on("pace", (msg) => ui.admin.set({ pace: msg.pace }));
  net.on("noQuest", () => say(ui.notifications, { kind: "noQuest" }));
  net.on("skillbook", (msg) => ui.skills.set({ book: msg.skillbook }));
}
