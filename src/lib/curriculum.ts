// Bridges the built-in HackFy curriculum into the existing quiz engine: each track becomes a deck
// in the quiz store, so lessons are studied with the same spaced-repetition (Leitner) scheduling.
// The locked advanced track is only seeded once its flag is found.

import { api } from "./api";
import { TRACKS, toCards, LOCKED_TRACK_ID, type Track } from "../content";
import { isUnlocked } from "./vault";

export const deckIdFor = (track: Track | string) => `hackfy-${typeof track === "string" ? track : track.id}`;

function deckJson(track: Track): string {
  const cards = toCards(track).map((c) =>
    c.type === "choice"
      ? { id: c.id, type: "choice", topic: c.topic, front: c.front, options: c.options, answer: c.answer, explanation: c.explanation }
      : { id: c.id, type: "flip", topic: c.topic, front: c.front, back: c.back, explanation: c.explanation },
  );
  return JSON.stringify({
    id: deckIdFor(track),
    title: track.title,
    description: track.tagline,
    tags: ["hackfy", track.level.toLowerCase()],
    cards,
  });
}

/**
 * Make sure every unlocked track exists as a deck. Re-importing keeps the same deck/card ids, so
 * the user's spaced-repetition progress and notes survive content updates. Safe to call on boot.
 */
export async function seedCurriculum(): Promise<void> {
  const unlocked = isUnlocked();
  for (const track of TRACKS) {
    if (track.id === LOCKED_TRACK_ID && !unlocked) continue;
    try {
      await api.importQuiz(deckJson(track));
    } catch {
      /* ignore a single bad seed; the rest still load */
    }
  }
}

/** Called right after the flag is accepted. */
export async function seedLockedTrack(): Promise<void> {
  const track = TRACKS.find((t) => t.id === LOCKED_TRACK_ID);
  if (track) {
    try {
      await api.importQuiz(deckJson(track));
    } catch {
      /* ignore */
    }
  }
}

const OPEN_KEY = "mantis.openDeck";
export const requestOpenDeck = (deckId: string) => {
  try {
    localStorage.setItem(OPEN_KEY, deckId);
  } catch {
    /* ignore */
  }
};
export const takeOpenDeckRequest = (): string | null => {
  try {
    const v = localStorage.getItem(OPEN_KEY);
    if (v) localStorage.removeItem(OPEN_KEY);
    return v;
  } catch {
    return null;
  }
};
