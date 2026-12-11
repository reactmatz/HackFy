// Built-in HackFy curriculum. Each module has a lesson (Markdown) and cards in the same
// format as imported quiz decks, so the existing spaced-repetition engine studies them.
import type { QuizCard } from "../lib/quizzes";

export type RawCard = ["f", string, string, string?] | ["c", string, string[], number, string?];

export interface Module {
  id: string;
  title: string;
  minutes: number;
  lesson: string;
  cards: RawCard[];
}

export interface Track {
  id: string;
  title: string;
  tagline: string;
  level: "Foundation" | "Core" | "Focus" | "Advanced" | "Locked";
  modules: Module[];
}

export function toCards(track: Track): QuizCard[] {
  return track.modules.flatMap((m) =>
    m.cards.map((c, i): QuizCard => {
      const id = `${m.id}-${i + 1}`;
      if (c[0] === "f") return { id, type: "flip", topic: m.title, front: c[1], back: c[2], options: [], answer: 0, explanation: c[3] ?? "" };
      return { id, type: "choice", topic: m.title, front: c[1], back: "", options: c[2], answer: c[3], explanation: c[4] ?? "" };
    }),
  );
}
