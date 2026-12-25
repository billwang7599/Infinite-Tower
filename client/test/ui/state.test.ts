import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { PLAYER_LOOK, type Character, type ShopView } from "@infinite-tower/shared";
import type { Mode } from "../../src/game/transition.js";
import { CHAT_LOG_LINES, inWorld, needsPointer, noticesHeld, UiState, whoHasTheKeys, type TitleState } from "../../src/ui/state.js";

describe("UiState screens", () => {
  test("settings open and close", () => {
    const ui = new UiState();
    ui.openSettings();
    assert.equal(ui.settingsScreen.get().open, true);
    ui.closeSettings();
    assert.equal(ui.settingsScreen.get().open, false);
  });

  test("who has no character makes one, one from before hair was a choice is asked for it, anyone else for nothing", () => {
    const asked = (character: Character | null) => {
      const ui = new UiState();
      ui.askWhoYouAre(character);
      return ui.creation.get();
    };
    assert.deepEqual(asked(null), { open: true, ask: "character" });
    assert.deepEqual(asked({ name: "Asuna", gender: "girl" }), { open: true, ask: "hair" });
    assert.equal(asked({ name: "Asuna", gender: "girl", hair: { style: "bob", color: "red" } }).open, false);
  });

  test("a fight you're in comes before your hair, which is asked for another time; a character is always made", () => {
    const ui = new UiState();
    ui.askWhoYouAre({ name: "Asuna", gender: "girl" });
    ui.fightCameFirst();
    assert.equal(ui.creation.get().open, false);
    ui.askWhoYouAre(null);
    ui.fightCameFirst();
    assert.equal(ui.creation.get().open, true);
  });

  test("the creation screen closes itself when it's done", () => {
    const ui = new UiState();
    ui.creation.set({ open: true });
    ui.closeCreation();
    assert.equal(ui.creation.get().open, false);
  });
});

describe("noticesHeld", () => {
  test("the corner's notices wait while a screen over the middle (the questbook, the settings) covers them", () => {
    const ui = new UiState();
    assert.equal(noticesHeld(ui), false);
    ui.toggleQuestbook();
    assert.equal(noticesHeld(ui), true);
    ui.closeQuestbook();
    ui.openSettings();
    assert.equal(noticesHeld(ui), true);
    ui.closeSettings();
    assert.equal(noticesHeld(ui), false);
  });
});

describe("UiState sessions", () => {
  test("a new session starts with the screens closed, the chat and questbook empty and no notices", () => {
    const ui = new UiState();
    ui.openSettings();
    ui.admin.set({ open: true, invulnerable: true });
    ui.challenge.set({ from: "Rival" });
    ui.hearChat([{ from: "Tester", text: "hi" }]);
    ui.questbook.set({ open: true, quests: [{ id: "q", title: "Q", half: "main", step: null, lore: [] }] });
    ui.ping.set({ ms: 40 });
    ui.screen.set({ fadeOpacity: 0.5 });
    ui.resetSession();
    const fresh = new UiState();
    for (const key of ["settingsScreen", "admin", "challenge", "chat", "questbook", "ping", "screen"] as const) {
      assert.deepEqual(ui[key].get(), fresh[key].get(), key);
    }
  });
});

describe("UiState side panels", () => {
  test("one at a time: a panel key opens its panel, again closes it, another switches", () => {
    const ui = new UiState();
    assert.equal(ui.panel.get().open, null);
    ui.togglePanel("inventory");
    assert.equal(ui.panel.get().open, "inventory");
    ui.togglePanel("character");
    assert.equal(ui.panel.get().open, "character");
    ui.togglePanel("character");
    assert.equal(ui.panel.get().open, null);
  });

  test("closing closes whichever is open", () => {
    const ui = new UiState();
    ui.togglePanel("inventory");
    ui.closePanel();
    assert.equal(ui.panel.get().open, null);
  });
});

describe("UiState questbook", () => {
  test("its key opens it and closes it again; closing closes it, and keeps what's in it", () => {
    const ui = new UiState();
    ui.questbook.set({ quests: [{ id: "q", title: "Q", half: "main", step: null, lore: [] }] });
    ui.toggleQuestbook();
    assert.equal(ui.questbook.get().open, true);
    ui.toggleQuestbook();
    assert.equal(ui.questbook.get().open, false);
    ui.toggleQuestbook();
    ui.closeQuestbook();
    assert.equal(ui.questbook.get().open, false);
    assert.equal(ui.questbook.get().quests.length, 1);
  });
});

describe("UiState chat", () => {
  const line = (i: number) => ({ from: "Tester", text: `line ${i}` });

  test("lines heard go to the end of the log, which keeps the last CHAT_LOG_LINES", () => {
    const ui = new UiState();
    ui.hearChat([line(0), line(1)]);
    ui.hearChat([line(2)]);
    assert.deepEqual(ui.chat.get().lines, [line(0), line(1), line(2)]);
    ui.hearChat(Array.from({ length: CHAT_LOG_LINES }, (_, i) => line(i + 3)));
    assert.equal(ui.chat.get().lines.length, CHAT_LOG_LINES);
    assert.deepEqual(ui.chat.get().lines[0], line(3));
  });
});

describe("UiState dialogue", () => {
  const LINES = ["one", "two", "three"];

  test("opens on its first line, goes on a line at a time, and closes after the last", () => {
    const ui = new UiState();
    ui.openDialogue("Hollis", PLAYER_LOOK, LINES);
    assert.deepEqual(ui.dialogue.get(), {
      open: true, name: "Hollis", look: PLAYER_LOOK, lines: LINES, line: 0, offer: null,
    });
    ui.nextLine();
    ui.nextLine();
    assert.equal(ui.dialogue.get().line, 2);
    assert.equal(ui.nextLine(), null, "no offer to take");
    assert.equal(ui.dialogue.get().open, false);
  });

  for (const kind of ["shop", "haircut"] as const) {
    test(`a ${kind} offer comes with the last line: going on past it closes the box and opens it; closing doesn't`, () => {
      const offer = { kind, name: "Garrick's Arms" };
      const ui = new UiState();
      ui.openDialogue("Garrick", PLAYER_LOOK, LINES, offer);
      assert.deepEqual([ui.nextLine(), ui.nextLine()], [null, null]);
      assert.equal(ui.nextLine(), offer);
      assert.equal(ui.dialogue.get().open, false);
      ui.openDialogue("Garrick", PLAYER_LOOK, LINES, offer);
      ui.closeDialogue();
      assert.equal(ui.dialogue.get().open, false);
    });
  }

  for (const offer of [
    { kind: "quest", quest: "q", title: "Q", step: "Do it" },
    { kind: "deliver", quest: "q", item: "boar-hide", count: 3 },
    { kind: "train", foe: "Training dummy" },
  ] as const) {
    test(`a ${offer.kind} offer isn't taken by going on: the box stays on its last line until its button or Not now`, () => {
      const ui = new UiState();
      ui.openDialogue("Hob", PLAYER_LOOK, LINES, offer);
      assert.deepEqual([ui.nextLine(), ui.nextLine()], [null, null]);
      assert.equal(ui.nextLine(), null, "going on past the last line doesn't take it");
      assert.equal(ui.nextLine(), null, "nor does going on again");
      assert.deepEqual([ui.dialogue.get().open, ui.dialogue.get().line], [true, 2]);
    });
  }

  test("closes at any line, and opens again from the first", () => {
    const ui = new UiState();
    ui.openDialogue("Hollis", PLAYER_LOOK, LINES);
    ui.nextLine();
    ui.closeDialogue();
    assert.equal(ui.dialogue.get().open, false);
    ui.openDialogue("Hollis", PLAYER_LOOK, LINES);
    assert.equal(ui.dialogue.get().line, 0);
  });
});

describe("UiState shops", () => {
  const HAIR = { style: "bob", color: "red" } as const;
  const STALL: ShopView = { name: "Food stall", stock: [], buys: {} };
  const BARBER: ShopView = { name: "Barber", stock: [], buys: {}, haircut: { price: 5 } };
  const setup = (character: Character = { name: "Asuna", gender: "girl", hair: HAIR }) => {
    const ui = new UiState();
    ui.title.set({ phase: "playing" });
    ui.you.set({ character });
    return ui;
  };

  test("a stall opens beside the bag, once", () => {
    const ui = setup();
    ui.showShop(STALL);
    ui.showShop(STALL);
    assert.deepEqual([ui.shop.get().view, ui.panel.get().open], [STALL, "inventory"]);
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["overworld", "bag"]);
  });

  test("the barber has a screen of its own, over the world and with its keys, until it closes", () => {
    const ui = setup();
    ui.showShop(BARBER);
    assert.equal(ui.panel.get().open, null);
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["overworld", "barber"]);
    assert.ok(ui.keyStores.includes(ui.shop));
    ui.openSettings();
    assert.equal(whoHasTheKeys(ui, "overworld").at(-1), "settings");
    ui.closeSettings();
    ui.showShop(null);
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["overworld"]);
  });

  test("who hasn't picked their hair yet is asked that, free, instead of being sold a haircut", () => {
    const ui = setup({ name: "Asuna", gender: "girl" });
    ui.showShop(BARBER);
    assert.equal(ui.shop.get().view, null);
    assert.deepEqual(ui.creation.get(), { open: true, ask: "hair" });
  });

  test("a haircut's change left on the cloth opens the bag, so it can be picked up", () => {
    for (const onCloth of [false, true]) {
      const ui = setup();
      ui.showShop(BARBER);
      ui.traded({ kind: "haircut", price: 5, onCloth }, BARBER);
      ui.showShop(null);
      assert.equal(ui.panel.get().open, onCloth ? "inventory" : null);
    }
  });
});

describe("needsPointer", () => {
  test("the character panel and a duel challenge have buttons to click while the world keeps the keys", () => {
    const ui = new UiState();
    assert.equal(needsPointer(ui), false);
    ui.togglePanel("character");
    assert.equal(needsPointer(ui), true);
    ui.closePanel();
    ui.challenge.set({ from: "Rue" });
    assert.equal(needsPointer(ui), true);
    assert.ok(ui.keyStores.includes(ui.challenge) && ui.keyStores.includes(ui.panel));
  });
});

describe("whoHasTheKeys", () => {
  const playing = (mode: Mode = "overworld") => {
    const ui = new UiState();
    ui.title.set({ phase: "playing" });
    return { ui, mode };
  };

  test("the title has them until it has cleared off a game, and again as it comes back", () => {
    const ui = new UiState();
    assert.deepEqual(whoHasTheKeys(ui, null), ["title"]);
    for (const phase of ["menu", "loading", "entering", "returning"] as const) {
      ui.title.set({ phase });
      assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["title"], phase);
    }
    ui.creation.set({ open: true });
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["title"], "the white still under the title");
  });

  test("with nothing over it, the world has them: the overworld or the arena", () => {
    assert.deepEqual(whoHasTheKeys(playing().ui, "overworld"), ["overworld"]);
    assert.deepEqual(whoHasTheKeys(playing().ui, "battle"), ["battle"]);
  });

  test("the open bag is over the overworld: you stand still while it's open", () => {
    const { ui, mode } = playing();
    ui.togglePanel("inventory");
    assert.deepEqual(whoHasTheKeys(ui, mode), ["overworld", "bag"]);
  });

  test("the character panel only shows things: the world keeps the keys", () => {
    const { ui, mode } = playing();
    ui.togglePanel("character");
    assert.deepEqual(whoHasTheKeys(ui, mode), ["overworld"]);
  });

  test("Settings is over the bag and the world, in either mode", () => {
    const { ui } = playing("overworld");
    ui.togglePanel("inventory");
    ui.openSettings();
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["overworld", "bag", "settings"]);
    const battle = playing("battle").ui;
    battle.togglePanel("inventory");
    battle.openSettings();
    assert.deepEqual(whoHasTheKeys(battle, "battle"), ["battle", "battleBag", "settings"]);
  });

  test("the admin panel is over the world and its screens, in either mode; Settings goes over it", () => {
    const { ui } = playing("overworld");
    ui.togglePanel("inventory");
    ui.admin.set({ open: true });
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["overworld", "bag", "admin"]);
    ui.openSettings();
    assert.deepEqual(whoHasTheKeys(ui, "overworld"), ["overworld", "bag", "admin", "settings"]);
    const battle = playing("battle").ui;
    battle.admin.set({ open: true });
    assert.deepEqual(whoHasTheKeys(battle, "battle"), ["battle", "admin"]);
  });

  test("the chant popup is over the arena: you stand still while it's open; Settings goes over it", () => {
    const { ui } = playing("battle");
    ui.chant.set({ open: true });
    assert.deepEqual(whoHasTheKeys(ui, "battle"), ["battle", "chant"]);
    ui.openSettings();
    assert.deepEqual(whoHasTheKeys(ui, "battle"), ["battle", "chant", "settings"]);
  });

  test("in the arena the bag opens over the fight, the skillbook over it, and both go when the bag does", () => {
    const { ui } = playing("battle");
    ui.togglePanel("inventory");
    assert.deepEqual(whoHasTheKeys(ui, "battle"), ["battle", "battleBag"]);
    ui.skillbookScreen.set({ open: true });
    assert.deepEqual(whoHasTheKeys(ui, "battle"), ["battle", "battleBag", "skillbook"]);
    ui.togglePanel("inventory");
    assert.deepEqual(whoHasTheKeys(ui, "battle"), ["battle"]);
    assert.equal(ui.skillbookScreen.get().open, false);
  });

  test("the skillbook opens over the bag, and goes when the bag does", () => {
    const { ui, mode } = playing();
    ui.togglePanel("inventory");
    ui.skillbookScreen.set({ open: true });
    assert.deepEqual(whoHasTheKeys(ui, mode), ["overworld", "bag", "skillbook"]);
    ui.togglePanel("inventory");
    assert.equal(ui.skillbookScreen.get().open, false);
    assert.deepEqual(whoHasTheKeys(ui, mode), ["overworld"]);
  });

  test("the chat goes over the overworld or the arena while its box has focus; Settings goes over it", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { ui } = playing(mode);
      ui.chat.set({ open: true, focused: true });
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode, "chat"]);
      ui.openSettings();
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode, "chat", "settings"]);
    }
  });

  test("the chat open with its box unfocused (a click on the game) leaves the keys to the world", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { ui } = playing(mode);
      ui.chat.set({ open: true, focused: true });
      ui.chat.set({ focused: false });
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode]);
      assert.equal(ui.chat.get().open, true, "the log stays");
    }
  });

  test("talking is over the world, in either mode: you stand still while it's open; Settings goes over it", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { ui } = playing(mode);
      ui.openDialogue("Hollis", PLAYER_LOOK, ["hello"]);
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode, "dialogue"]);
      ui.openSettings();
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode, "dialogue", "settings"]);
    }
  });

  test("the questbook is over the world, in either mode: you stand still while it's open; Settings over it", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { ui } = playing(mode);
      ui.toggleQuestbook();
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode, "questbook"]);
      ui.openSettings();
      assert.deepEqual(whoHasTheKeys(ui, mode), [mode, "questbook", "settings"]);
    }
  });

  test("character creation is over everything once the title has cleared onto it", () => {
    const { ui, mode } = playing();
    ui.creation.set({ open: true });
    ui.openSettings();
    assert.equal(whoHasTheKeys(ui, mode).at(-1), "creation");
  });
});

describe("inWorld", () => {
  const PHASES: readonly TitleState["phase"][] = [
    "checking", "menu", "signingIn", "connecting", "loading", "failed", "entering", "playing", "returning",
  ];

  test("HUDs and key-taking screens wait for the title to clear, and go as it comes back", () => {
    for (const phase of PHASES.filter((p) => p !== "playing")) {
      assert.equal(inWorld("overworld", phase), false, phase);
      assert.equal(inWorld("battle", phase), false, phase);
    }
  });

  test("once the title is gone, the overworld and the arena are both in the world", () => {
    assert.equal(inWorld("overworld", "playing"), true);
    assert.equal(inWorld("battle", "playing"), true);
  });

  test("no game running is never in the world", () => {
    for (const phase of PHASES) assert.equal(inWorld(null, phase), false, phase);
  });
});
