import { MusicDirector, type MusicTuning } from "@/audio/music-director";
import musicData from "@/data/music.json";

import { getMixer } from "./session-mixer";

/** A copy, because the tuning panel changes it. */
export const musicTuning: MusicTuning = structuredClone(musicData);

let music: MusicDirector | null = null;

/** The music of the page. It lives as long as the mixer, so a new match does not load the files again. */
export const getMusic = (): MusicDirector => {
  if (!music) {
    const mixer = getMixer();
    music = new MusicDirector(mixer.context, mixer.music, musicTuning);
  }
  return music;
};
