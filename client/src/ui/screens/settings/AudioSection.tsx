import { VOLUME, VOLUMES, type AudioSettings, type VolumeName } from "../../../settings/audio.js";
import { useStore } from "../../useStore.js";
import { SettingGroup, SettingRow } from "./SettingRow.js";
import { Slider } from "./Slider.js";

const LABELS: Record<VolumeName, { label: string; hint: string }> = {
  master: { label: "Master volume", hint: "Every sound" },
  effects: { label: "Effects", hint: "Fighting, footsteps, items and clicks" },
  ambient: { label: "Ambient", hint: "Water and campfires" },
  music: { label: "Music", hint: "Title, regions and fights" },
};

export function AudioSection({ audio }: { audio: AudioSettings }) {
  return (
    <SettingGroup id="audio-settings" title="Sound">
      {VOLUMES.map((name) => <VolumeRow key={name} audio={audio} name={name} />)}
    </SettingGroup>
  );
}

function VolumeRow({ audio, name }: { audio: AudioSettings; name: VolumeName }) {
  const volume = useStore(audio, (s) => s[name]);
  const id = `volume-${name}`;
  return (
    <SettingRow htmlFor={id} label={LABELS[name].label} hint={LABELS[name].hint}>
      <Slider
        id={id} min={VOLUME.min} max={VOLUME.max} step={VOLUME.step} value={volume}
        set={(v) => audio.setVolume(name, v)} isDefault={audio.isDefault(name)}
        reset={() => audio.setVolume(name, VOLUME.defaults[name])}
      />
    </SettingRow>
  );
}
