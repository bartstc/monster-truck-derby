import { Mixer } from "@/audio/mixer";
import { useSoundStore } from "@/ui/stores/sound-store";

let mixer: Mixer | null = null;

/** The mixer of the page. The first call creates it, and then it follows the sound settings. */
export const getMixer = (): Mixer => {
  if (!mixer) {
    const created = new Mixer(useSoundStore.getState());
    useSoundStore.subscribe((levels) => created.setLevels(levels));
    mixer = created;
  }
  return mixer;
};
