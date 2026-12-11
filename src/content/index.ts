import type { Track } from "./types";
import { foundations } from "./foundations";
import { recon } from "./recon";
import { webAccess } from "./web1";
import { webAuth } from "./web2";
import { web3 } from "./web3";

export type { Track, Module } from "./types";
export { toCards } from "./types";

// Order defines the learning path, ending at the locked advanced track.
export const TRACKS: Track[] = [foundations, recon, webAccess, webAuth, web3];

export const LOCKED_TRACK_ID = "web3";

export const curriculumStats = () => {
  let modules = 0;
  let cards = 0;
  let minutes = 0;
  for (const t of TRACKS) {
    for (const m of t.modules) {
      modules++;
      cards += m.cards.length;
      minutes += m.minutes;
    }
  }
  return { tracks: TRACKS.length, modules, cards, minutes };
};
