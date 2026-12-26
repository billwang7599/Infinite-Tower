/**
 * The settings, over the game. Esc or the overworld HUD's button opens them; Esc, ✕ or Resume closes them. The game
 * keeps running underneath (a fight doesn't pause) but gets no input meanwhile.
 */
import { useState } from "react";
import { Tabs } from "../../components/Tabs.js";
import type { HudSettings } from "../../../settings/hud.js";
import { Modal } from "../../components/Modal.js";
import { BUTTON } from "../../components/styles.js";
import { useAction } from "../../components/useAction.js";
import { useGame } from "../../context.js";
import { useStore } from "../../useStore.js";
import { AudioSection } from "./AudioSection.js";
import { CameraSection } from "./CameraSection.js";
import { GraphicsSection } from "./GraphicsSection.js";
import { KeyBindingsList } from "./KeyBindingsList.js";
import { SettingGroup, SettingRow } from "./SettingRow.js";
import { FOCUS_RING } from "./styles.js";

const TABS = [
  { id: "controls", label: "Controls" }, { id: "display", label: "Display" }, { id: "sound", label: "Sound" },
  { id: "keys", label: "Keys" },
] as const;
type Tab = (typeof TABS)[number]["id"];
/** The tab last looked at, kept while the page is open, so settings reopen where they were left. */
let lastTab: Tab = "controls";

export function SettingsScreen() {
  const { ui, input, actions: { returnToTitle } } = useGame();
  const { settingsScreen: screen, openSettings: open, closeSettings: close } = ui;
  const isOpen = useStore(screen, (s) => s.open);

  useAction(input, ["menu"], (_action, repeat) => {
    if (repeat) return false;
    if (isOpen) close();
    else open();
  });

  if (!isOpen) return null;
  return (
    <Modal id="settings" title="Settings" width="w-[min(640px,92vw)]" height="h-[min(620px,88vh)]" close={close}>
      <SettingsBody />
      <Footer close={close} returnToTitle={returnToTitle} />
    </Modal>
  );
}

function SettingsBody() {
  const { settings, input } = useGame();
  const [tab, setTab] = useState<Tab>(lastTab);
  const pick = (next: Tab) => { lastTab = next; setTab(next); };
  return (
    <>
      <Tabs id="settings-tabs" tabs={TABS} picked={tab} pick={pick} className="mx-7 border-b border-bone/10" />
      <div
        id="settings-tabs-panel" role="tabpanel" aria-labelledby={`settings-tabs-${tab}`} key={tab}
        className="min-h-0 flex-1 animate-fade-in overflow-y-auto px-7 pt-3 pb-4 motion-reduce:animate-none"
      >
        {tab === "controls" && <CameraSection camera={settings.camera} mouse={settings.mouse} />}
        {tab === "display" && (
          <>
            <GraphicsSection graphics={settings.graphics} />
            <HudSection hud={settings.hud} />
          </>
        )}
        {tab === "sound" && <AudioSection audio={settings.audio} />}
        {tab === "keys" && <KeyBindingsList bindings={settings.bindings} input={input} />}
      </div>
    </>
  );
}

function HudSection({ hud }: { hud: HudSettings }) {
  const showPing = useStore(hud, (s) => s.showPing);
  return (
    <SettingGroup id="hud-settings" title="HUD">
      <SettingRow htmlFor="show-ping" label="Show ping" hint="The round trip to the server, in the top-right corner">
        <input
          id="show-ping" type="checkbox" checked={showPing} onChange={(e) => hud.setShowPing(e.currentTarget.checked)}
          className={`shrink-0 cursor-pointer ${FOCUS_RING}`}
        />
      </SettingRow>
    </SettingGroup>
  );
}

/** Return to title asks once more, so a stray click doesn't end the session. */
function Footer({ close, returnToTitle }: { close: () => void; returnToTitle: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <footer className="mx-7 mb-3 flex items-center justify-between gap-4 border-t border-bone/13 py-4">
      {confirming ? (
        <>
          <span className="text-sm text-bone/75">Leave the world and go back to the title?</span>
          <span className="flex gap-2">
            <button type="button" autoFocus onClick={() => setConfirming(false)} className={BUTTON.plain}>Stay</button>
            <button type="button" id="settings-leave" onClick={returnToTitle} className={BUTTON.danger}>
              Leave
            </button>
          </span>
        </>
      ) : (
        <>
          <button type="button" id="settings-return" onClick={() => setConfirming(true)} className={BUTTON.danger}>
            Return to title
          </button>
          <button type="button" autoFocus onClick={close} className={BUTTON.primary}>
            Resume
          </button>
        </>
      )}
    </footer>
  );
}
