// Tracks which curriculum pages the user has read, so flashcard review unlocks per 20% part.
// The curriculum is the study source (read page by page); flashcards are active-recall review
// of a part, enabled only once every page in that part has been read.
import { TRACKS, LOCKED_TRACK_ID, type Track, type Module } from "../content";
import { isUnlocked } from "./vault";
import { load, save } from "./kv";

const READ_KEY = "hackfy.read.v1";

export const pageKey = (trackId: string, moduleId: string) => `${trackId}/${moduleId}`;

/** Clear all read progress — re-locks every page past the first and every part's flashcards. */
export function resetRead(): void {
  save(READ_KEY, []);
}

export function getRead(): Set<string> {
  return new Set(load<string[]>(READ_KEY, []));
}
export function markRead(trackId: string, moduleId: string): Set<string> {
  const s = getRead();
  s.add(pageKey(trackId, moduleId));
  save(READ_KEY, [...s]);
  return s;
}

export const isPageRead = (read: Set<string>, trackId: string, moduleId: string) => read.has(pageKey(trackId, moduleId));

export function partPagesRead(track: Track, read: Set<string>): number {
  return track.modules.filter((m) => read.has(pageKey(track.id, m.id))).length;
}
export function isPartComplete(track: Track, read: Set<string>): boolean {
  return track.modules.length > 0 && track.modules.every((m) => read.has(pageKey(track.id, m.id)));
}

/** Overall curriculum completion as a 0..1 fraction, where each of the 5 parts is worth an equal share. */
export function overallPercent(read: Set<string>): number {
  const n = TRACKS.length || 1;
  let sum = 0;
  for (const t of TRACKS) sum += (t.modules.length ? partPagesRead(t, read) / t.modules.length : 0) / n;
  return sum;
}

/** Ordered reading flow: every page of every readable part. The locked part is excluded until unlocked. */
export interface Page { track: Track; module: Module; partIndex: number; pageInPart: number; partPages: number; }
export function readingFlow(unlocked = isUnlocked()): Page[] {
  const pages: Page[] = [];
  TRACKS.forEach((track, partIndex) => {
    if (track.id === LOCKED_TRACK_ID && !unlocked) return;
    track.modules.forEach((module, pageInPart) =>
      pages.push({ track, module, partIndex, pageInPart, partPages: track.modules.length }),
    );
  });
  return pages;
}

/** A track's review deck is unlocked once the whole part has been read. */
export function reviewUnlocked(track: Track, read = getRead()): boolean {
  return isPartComplete(track, read);
}
