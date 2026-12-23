import styles from "./SoundSettings.module.css";
import { useSoundStore } from "./stores/sound-store";

interface VolumeSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

const VolumeSlider = ({ label, value, onChange }: VolumeSliderProps) => (
  <label className={styles.volume}>
    {label}
    <input
      type="range"
      min={0}
      max={1}
      step={0.05}
      value={value}
      onChange={(event) => onChange(event.target.valueAsNumber)}
    />
  </label>
);

export const SoundSettings = () => {
  const musicVolume = useSoundStore((state) => state.musicVolume);
  const sfxVolume = useSoundStore((state) => state.sfxVolume);
  const setMusicVolume = useSoundStore((state) => state.setMusicVolume);
  const setSfxVolume = useSoundStore((state) => state.setSfxVolume);

  return (
    <div className={styles.settings}>
      <VolumeSlider
        label="Music"
        value={musicVolume}
        onChange={setMusicVolume}
      />
      <VolumeSlider label="Effects" value={sfxVolume} onChange={setSfxVolume} />
    </div>
  );
};
