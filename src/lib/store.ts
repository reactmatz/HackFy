// Local stores for the Roadmap, Bookmarks and Notes tabs. Everything lives in the browser's
// localStorage, same as the quiz data — no backend. Each store is a small typed wrapper around a key.

export type RoadmapItem = { id: string; text: string; done: boolean };
export type Roadmap = { id: string; title: string; description: string; items: RoadmapItem[]; createdAt: string };

export type Bookmark = {
  id: string;
  url: string;
  title: string;
  description: string;
  image: string;
  site: string;
  savedAt: string;
};

export type Note = { id: string; title: string; body: string; updatedAt: string };

const K = {
  roadmaps: "mantis.roadmaps",
  bookmarks: "mantis.bookmarks",
  notes: "mantis.pageNotes", // "mantis.notes" is already taken by per-card quiz notes
} as const;

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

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
    /* storage full or blocked — fail quietly, the UI keeps its in-memory copy */
  }
}

// --------------------------------------------------------------- roadmaps
export const roadmaps = {
  all: (): Roadmap[] => read<Roadmap[]>(K.roadmaps, []).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  save: (list: Roadmap[]) => write(K.roadmaps, list),
};

// --------------------------------------------------------------- bookmarks
export const bookmarks = {
  all: (): Bookmark[] => read<Bookmark[]>(K.bookmarks, []).sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
  save: (list: Bookmark[]) => write(K.bookmarks, list),
};

// --------------------------------------------------------------- notes
export const notes = {
  all: (): Note[] => read<Note[]>(K.notes, []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  save: (list: Note[]) => write(K.notes, list),
};

/** Progress of a roadmap, 0..1. Empty roadmap counts as 0. */
export const progressOf = (r: Roadmap): number =>
  r.items.length ? r.items.filter((i) => i.done).length / r.items.length : 0;

/**
 * Fetch a link's title + preview text client-side via Microlink's free metadata API
 * (no key, static-host friendly). Falls back to the bare hostname if it can't be reached.
 */
export async function fetchLinkMeta(url: string): Promise<{ title: string; description: string; image: string; site: string }> {
  const site = safeHost(url);
  try {
    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as {
      status?: string;
      data?: { title?: string; description?: string; image?: { url?: string }; logo?: { url?: string }; publisher?: string };
    };
    if (json.status !== "success" || !json.data) throw new Error("no data");
    const d = json.data;
    return {
      title: (d.title || "").trim() || site,
      description: (d.description || "").trim(),
      image: d.image?.url || d.logo?.url || "",
      site: (d.publisher || site).trim(),
    };
  } catch {
    return { title: site, description: "", image: "", site };
  }
}

export function safeHost(url: string): string {
  try {
    return new URL(normalizeUrl(url)).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Accept links pasted without a scheme ("example.com/x" → "https://example.com/x"). */
export function normalizeUrl(url: string): string {
  const t = url.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}
