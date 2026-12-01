// Local store for MantisQuiz. The quiz UI was lifted from Junio.r, where these calls hit a C#
// host; here they run fully in the browser against localStorage, so there is no backend.
// Mirrors the import validation of Junio.r's desktop/Junior.Core/Quizzes.cs.

import type { CardNote, CardState, Deck, DeckProgress, DeckSummary, QuizCard } from "./quizzes";

const K = { decks: "mantis.decks", progress: "mantis.progress", notes: "mantis.notes" } as const;
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_CARDS = 2000;

type StoredDeck = Deck & { importedAt: string };
type Decks = Record<string, StoredDeck>;
type AllProgress = Record<string, DeckProgress>;
type AllNotes = Record<string, Record<string, CardNote>>;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error("Couldn't save — the browser storage may be full or blocked.");
  }
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// ------------------------------------------------------------------ import validation

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "deck";

function uniqueId(wanted: string, taken: Set<string>): string {
  const base = slug(wanted);
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  taken.add(id);
  return id;
}

/** Strip a leading/trailing ``` code fence if the file was pasted fenced; otherwise return as-is. */
function unwrap(text: string): string {
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) return t;
  const m = /^```[\w]*\s*\n([\s\S]*?)\n```$/.exec(t);
  return m ? m[1] : t;
}

const str = (v: unknown) => (typeof v === "string" ? v : "").trim();

function answerIndex(answer: unknown, options: string[], n: number): number {
  if (typeof answer === "number" && Number.isInteger(answer)) {
    if (answer >= 0 && answer < options.length) return answer;
    throw new Error(`Card ${n}: "answer" is ${answer}, but the options go from 0 to ${options.length - 1}.`);
  }
  if (typeof answer === "string") {
    const text = answer.trim();
    const exact = options.findIndex((o) => o.toLowerCase() === text.toLowerCase());
    if (exact >= 0) return exact;
    const parsed = Number(text);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < options.length) return parsed;
    if (/^[a-z]$/i.test(text)) {
      const letter = text.toLowerCase().charCodeAt(0) - 97;
      if (letter >= 0 && letter < options.length) return letter;
    }
  }
  throw new Error(`Card ${n}: a choice card needs "answer": the 0-based index of the right option.`);
}

function parseDeck(json: string): StoredDeck {
  if (!json.trim()) throw new Error("The file is empty.");
  if (new Blob([json]).size > MAX_BYTES) throw new Error("The quiz file is larger than 4 MB.");

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(unwrap(json)) as Record<string, unknown>;
  } catch (e) {
    throw new Error(`This is not a valid quiz JSON: ${errorText(e).split(".")[0]}.`);
  }
  if (!raw || typeof raw !== "object") throw new Error("The file has no quiz.");

  const title = str(raw.title);
  if (!title) throw new Error('The quiz needs a "title".');
  const rawCards = raw.cards;
  if (!Array.isArray(rawCards) || rawCards.length === 0)
    throw new Error('The quiz needs at least one card in "cards".');
  if (rawCards.length > MAX_CARDS) throw new Error(`A quiz can have up to ${MAX_CARDS} cards.`);

  const ids = new Set<string>();
  const cards: QuizCard[] = rawCards.map((rc, i) => {
    const c = (rc ?? {}) as Record<string, unknown>;
    const n = i + 1;
    const front = str(c.front);
    if (!front) throw new Error(`Card ${n}: needs a "front" (the question).`);
    const options = (Array.isArray(c.options) ? c.options : []).map((o) => str(o)).filter(Boolean);
    const typeRaw = str(c.type).toLowerCase();
    const type: QuizCard["type"] =
      typeRaw === "flip" ? "flip" : typeRaw === "choice" ? "choice" : typeRaw === "" ? (options.length >= 2 ? "choice" : "flip") : (() => {
        throw new Error(`Card ${n}: unknown type "${typeRaw}" (use flip or choice).`);
      })();
    const id = uniqueId(str(c.id) || `card-${n}`, ids);
    const topic = str(c.topic);
    const explanation = str(c.explanation);

    if (type === "choice") {
      if (options.length < 2 || options.length > 6) throw new Error(`Card ${n}: a choice card needs 2 to 6 "options".`);
      return { id, type, topic, front, back: "", options, answer: answerIndex(c.answer, options, n), explanation };
    }
    const back = str(c.back) || (typeof c.answer === "string" ? c.answer.trim() : "");
    if (!back) throw new Error(`Card ${n}: a flip card needs a "back" (the answer).`);
    return { id, type, topic, front, back, options: [], answer: 0, explanation };
  });

  const tags = Array.isArray(raw.tags) ? raw.tags.map((t) => String(t)).filter(Boolean) : [];
  const deckId = slug(str(raw.id) || title);
  return { id: deckId, title, description: str(raw.description), tags, cards, importedAt: new Date().toISOString() };
}

// ------------------------------------------------------------------ api (same shape Quiz.tsx expects)

export const api = {
  listQuizzes: async (): Promise<{ decks: DeckSummary[]; progress: AllProgress }> => {
    const decks = read<Decks>(K.decks, {});
    const progress = read<AllProgress>(K.progress, {});
    const list: DeckSummary[] = Object.values(decks)
      .map((d) => ({ id: d.id, title: d.title, description: d.description, tags: d.tags, cards: d.cards.length, importedAt: d.importedAt }))
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt));
    return { decks: list, progress };
  },

  getQuiz: async (id: string): Promise<Deck> => {
    const decks = read<Decks>(K.decks, {});
    const d = decks[id];
    if (!d) throw new Error("Quiz not found.");
    return d;
  },

  importQuiz: async (json: string): Promise<Deck> => {
    const deck = parseDeck(json);
    const decks = read<Decks>(K.decks, {});
    decks[deck.id] = deck; // re-importing the same id replaces it; cards that kept their id keep their progress
    write(K.decks, decks);
    return deck;
  },

  deleteQuiz: async (id: string): Promise<null> => {
    const decks = read<Decks>(K.decks, {});
    delete decks[id];
    write(K.decks, decks);
    const progress = read<AllProgress>(K.progress, {});
    delete progress[id];
    write(K.progress, progress);
    const notes = read<AllNotes>(K.notes, {});
    delete notes[id];
    write(K.notes, notes);
    return null;
  },

  saveQuizCard: async (deckId: string, cardId: string, s: { box: number; due: string; right: boolean }): Promise<CardState> => {
    const all = read<AllProgress>(K.progress, {});
    const p = all[deckId] ?? {};
    const prev = p[cardId];
    const state: CardState = {
      box: s.box,
      due: s.due,
      right: (prev?.right ?? 0) + (s.right ? 1 : 0),
      wrong: (prev?.wrong ?? 0) + (s.right ? 0 : 1),
    };
    p[cardId] = state;
    all[deckId] = p;
    write(K.progress, all);
    return state;
  },

  resetQuiz: async (deckId: string): Promise<null> => {
    const all = read<AllProgress>(K.progress, {});
    delete all[deckId];
    write(K.progress, all);
    return null;
  },

  quizNotes: async (deckId: string): Promise<Record<string, CardNote>> => {
    const all = read<AllNotes>(K.notes, {});
    return all[deckId] ?? {};
  },

  saveQuizNote: async (deckId: string, cardId: string, text: string): Promise<CardNote | null> => {
    const trimmed = (text ?? "").trim();
    if (trimmed.length > 20000) throw new Error("A note can have up to 20,000 characters.");
    const all = read<AllNotes>(K.notes, {});
    const cards = all[deckId] ?? {};
    let result: CardNote | null;
    if (!trimmed) {
      delete cards[cardId];
      result = null;
    } else {
      result = { text: trimmed, updatedAt: new Date().toISOString() };
      cards[cardId] = result;
    }
    all[deckId] = cards;
    write(K.notes, all);
    return result;
  },

  /** Export a deck as a JSON string for download (not in Junio.r; a web app has no file store). */
  exportQuiz: async (id: string): Promise<string> => {
    const decks = read<Decks>(K.decks, {});
    const d = decks[id];
    if (!d) throw new Error("Quiz not found.");
    const { importedAt: _importedAt, ...deck } = d;
    return JSON.stringify(deck, null, 2);
  },
};
