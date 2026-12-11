// Local stores for the Roadmap, Bookmarks and Notes tabs. Everything lives in the browser's
// localStorage, same as the quiz data — no backend. Each store is a small typed wrapper around a key.

// A roadmap is readable content split into modules. Each module has a title, a Markdown body
// you read, and its own done flag — ticking a module is what advances the progress bar.
export type Module = { id: string; title: string; body: string; done: boolean };
export type Roadmap = { id: string; title: string; description: string; modules: Module[]; createdAt: string };

export type Bookmark = {
  id: string;
  url: string;
  title: string;
  description: string;
  image: string;
  site: string;
  savedAt: string;
  kind?: "youtube" | "github" | "link";
  author?: string;
  stars?: number;
  lang?: string;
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
/** Accept old roadmaps (flat `items`) saved before modules existed. */
function migrateRoadmap(r: Roadmap & { items?: { id?: string; text?: string; done?: boolean }[] }): Roadmap {
  if (Array.isArray(r.modules)) return r;
  const modules: Module[] = Array.isArray(r.items)
    ? r.items.map((it) => ({ id: it.id || uid(), title: (it.text || "").trim(), body: "", done: !!it.done }))
    : [];
  return { id: r.id, title: r.title, description: r.description || "", modules, createdAt: r.createdAt };
}

export const roadmaps = {
  all: (): Roadmap[] =>
    read<Roadmap[]>(K.roadmaps, []).map(migrateRoadmap).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  save: (list: Roadmap[]) => write(K.roadmaps, list),
};

/**
 * Turn a Markdown roadmap (e.g. one written with Claude) into modules. The document's `#` title
 * becomes the roadmap title; each `##` section becomes a module whose body is the text under it.
 * If the doc only uses `#` headings, those become the modules instead.
 */
export function parseMarkdownRoadmap(md: string): { title: string; description: string; modules: Module[] } {
  const text = md.replace(/\r\n/g, "\n").replace(/\t/g, "  ").trim();
  const lines = text.split("\n");
  const hasH2 = lines.some((l) => /^##\s+\S/.test(l));
  const headRe = hasH2 ? /^##\s+(.+?)\s*#*\s*$/ : /^#\s+(.+?)\s*#*\s*$/;

  const pre: string[] = [];
  const segs: { title: string; body: string[] }[] = [];
  let cur: { title: string; body: string[] } | null = null;
  for (const line of lines) {
    const m = headRe.exec(line);
    if (m) {
      cur = { title: m[1].trim(), body: [] };
      segs.push(cur);
    } else if (cur) cur.body.push(line);
    else pre.push(line);
  }

  let title = "";
  let descLines: string[];
  const h1i = pre.findIndex((l) => /^#\s+\S/.test(l));
  if (h1i >= 0) {
    title = pre[h1i].replace(/^#\s+/, "").replace(/\s*#*\s*$/, "").trim();
    descLines = pre.filter((_, i) => i !== h1i);
  } else descLines = pre.slice();

  // `#`-only docs: the first section is really the title + intro, not a module.
  if (!hasH2 && !title && segs.length) {
    const first = segs.shift()!;
    title = first.title;
    descLines = first.body;
  }
  if (!title) title = "Imported roadmap";

  const description = stripByline(descLines).join("\n").trim();
  let modules: Module[] = segs.map((s) => ({ id: uid(), title: s.title, body: s.body.join("\n").trim(), done: false }));

  // No headings at all → keep the text as one readable module so the import isn't empty.
  if (modules.length === 0) {
    const body = stripByline(lines.filter((l) => !/^#\s+/.test(l))).join("\n").trim();
    if (body) modules = [{ id: uid(), title: "Overview", body, done: false }];
  }
  return { title, description, modules };
}

/** Drop a leading byline line like "2026-11-30 · Author" that doc exports add under the title. */
function stripByline(lines: string[]): string[] {
  const out = lines.slice();
  while (out.length && !out[0].trim()) out.shift();
  if (out.length && /·/.test(out[0]) && out[0].length < 80 && /\d{4}|@|\bby\b/i.test(out[0])) out.shift();
  return out;
}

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

/** Progress of a roadmap, 0..1 — the share of its modules marked done. */
export const progressOf = (r: Roadmap): number =>
  r.modules.length ? r.modules.filter((m) => m.done).length / r.modules.length : 0;

/**
 * Fetch a link's title + preview text client-side via Microlink's free metadata API
 * (no key, static-host friendly). Falls back to the bare hostname if it can't be reached.
 */
export type LinkMeta = { title: string; description: string; image: string; site: string; kind?: "youtube" | "github" | "link"; author?: string; stars?: number; lang?: string };

const GH_RESERVED = new Set(["features", "about", "pricing", "sponsors", "marketplace", "topics", "collections", "trending", "explore", "settings", "notifications", "orgs", "users", "login", "join", "new", "organizations", "apps", "dashboard", "search", "watching", "stars"]);

/** Pull {owner, repo} out of a github.com repository URL (ignoring profiles and feature pages). */
export function parseGitHubRepo(url: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(normalizeUrl(url));
    if (u.hostname.replace(/^www\./, "").toLowerCase() !== "github.com") return null;
    const seg = u.pathname.split("/").filter(Boolean);
    if (seg.length < 2 || GH_RESERVED.has(seg[0].toLowerCase())) return null;
    return { owner: seg[0], repo: seg[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}

/** GitHub repo: pull name, description, stars and language from the public API (CORS-enabled, no key). */
async function fetchGitHubMeta(owner: string, repo: string): Promise<LinkMeta> {
  const full = `${owner}/${repo}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers: { Accept: "application/vnd.github+json" } });
    if (res.ok) {
      const j = (await res.json()) as { full_name?: string; description?: string; stargazers_count?: number; language?: string; owner?: { avatar_url?: string } };
      return {
        title: j.full_name || full,
        description: (j.description || "").trim(),
        image: j.owner?.avatar_url || "",
        site: "GitHub",
        kind: "github",
        author: owner,
        stars: typeof j.stargazers_count === "number" ? j.stargazers_count : undefined,
        lang: j.language || undefined,
      };
    }
  } catch { /* offline / rate-limited — fall through to a minimal card */ }
  return { title: full, description: "", image: "", site: "GitHub", kind: "github", author: owner };
}

/** Pull a YouTube video id out of any of its URL shapes (watch, youtu.be, shorts, embed, live). */
export function parseYouTubeId(url: string): string | null {
  try {
    const u = new URL(normalizeUrl(url));
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      if (u.pathname === "/watch") return u.searchParams.get("v");
      const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
      if (m) return m[2];
    }
    return null;
  } catch {
    return null;
  }
}

/** YouTube: thumbnail is built locally from the id (always works); title/channel via oEmbed, best-effort. */
async function fetchYouTubeMeta(id: string): Promise<LinkMeta> {
  const fallbackImg = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const watch = `https://www.youtube.com/watch?v=${id}`;
  try {
    const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(watch)}`);
    if (res.ok) {
      const j = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string; error?: string };
      if (j && j.title && !j.error) {
        return { title: j.title.trim(), description: j.author_name ? `by ${j.author_name}` : "", image: j.thumbnail_url || fallbackImg, site: "YouTube", kind: "youtube", author: j.author_name || "" };
      }
    }
  } catch { /* offline / blocked — fall through to the local thumbnail */ }
  return { title: "YouTube video", description: "", image: fallbackImg, site: "YouTube", kind: "youtube", author: "" };
}

export async function fetchLinkMeta(url: string): Promise<LinkMeta> {
  const ytId = parseYouTubeId(url);
  if (ytId) return fetchYouTubeMeta(ytId);
  const gh = parseGitHubRepo(url);
  if (gh) return fetchGitHubMeta(gh.owner, gh.repo);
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
