import { ExternalLink, GitBranch, Link2, Play, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Card } from "../components/ui";
import { bookmarks, fetchLinkMeta, normalizeUrl, safeHost, uid, type Bookmark } from "../lib/store";

/** Bookmarks tab: paste an article link, it's fetched and laid out as a clickable preview card. */
export default function Bookmarks() {
  const [list, setList] = useState<Bookmark[]>(() => bookmarks.all());
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persist = (next: Bookmark[]) => {
    setList(next);
    bookmarks.save(next);
  };

  const add = async () => {
    const raw = url.trim();
    if (!raw || loading) return;
    let href: string;
    try {
      href = new URL(normalizeUrl(raw)).toString();
    } catch {
      setError("That doesn't look like a valid link.");
      return;
    }
    setError(null);
    setLoading(true);
    const meta = await fetchLinkMeta(href);
    setLoading(false);
    persist([
      { id: uid(), url: href, title: meta.title, description: meta.description, image: meta.image, site: meta.site || safeHost(href), savedAt: new Date().toISOString(), kind: meta.kind, author: meta.author, stars: meta.stars, lang: meta.lang },
      ...list,
    ]);
    setUrl("");
  };

  const remove = (id: string) => persist(list.filter((b) => b.id !== id));

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-7 px-4 py-10 md:px-12 md:py-14">
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold tracking-[-0.4px] text-fg">Bookmarks</h1>
        <p className="max-w-[560px] text-[14px] leading-relaxed text-fg2">
          Paste a link to an article, a video tutorial, a lesson or a GitHub repo you want to keep. YouTube links pull in the thumbnail and channel; GitHub repos pull in stars, language and the description.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <div className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-line bg-elevated px-3 focus-within:border-violet/60">
            <Link2 size={16} className="shrink-0 text-muted" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="YouTube · GitHub repo · or any article link"
              className="h-full flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-muted"
            />
          </div>
          <Button variant="primary" icon={Plus} loading={loading} onClick={add} disabled={!url.trim()}>
            Save
          </Button>
        </div>
        {error && <span className="text-[12px] text-red">{error}</span>}
      </div>

      {list.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <Link2 size={28} className="text-faint" />
          <div className="font-semibold text-fg">No bookmarks yet</div>
          <div className="max-w-[360px] text-[13px] text-fg2">Paste an article link above to save it here.</div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((b) => (
            <div key={b.id} className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-panel transition hover:border-violet/50">
              {b.kind === "github" ? (
                <a href={b.url} target="_blank" rel="noopener noreferrer" className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
                    <GitBranch size={13} className="shrink-0" />
                    <span className="truncate">{b.site}</span>
                    <ExternalLink size={11} className="shrink-0" />
                  </div>
                  <div className="font-semibold text-fg group-hover:text-violet-soft">
                    {b.author && <span className="font-normal text-fg2">{b.author}/</span>}{b.title.includes("/") ? b.title.split("/").slice(1).join("/") : b.title}
                  </div>
                  {b.description && <div className="line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-fg2">{b.description}</div>}
                  {(b.stars != null || b.lang) && (
                    <div className="mt-1 flex items-center gap-3 text-[11.5px] text-muted">
                      {b.lang && <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-violet" />{b.lang}</span>}
                      {b.stars != null && <span className="flex items-center gap-1"><Star size={12} />{b.stars >= 1000 ? `${(b.stars / 1000).toFixed(1)}k` : b.stars}</span>}
                    </div>
                  )}
                </a>
              ) : (
              <a href={b.url} target="_blank" rel="noopener noreferrer" className="flex flex-1 flex-col">
                {b.image ? (
                  <div className={`relative w-full overflow-hidden bg-elevated ${b.kind === "youtube" ? "aspect-video" : "aspect-[16/8]"}`}>
                    <img src={b.image} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" onError={(e) => (e.currentTarget.style.display = "none")} />
                    {b.kind === "youtube" && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-canvas/70 backdrop-blur-sm transition group-hover:bg-violet/90">
                          <Play size={18} className="ml-0.5 text-chalk" fill="currentColor" />
                        </span>
                      </span>
                    )}
                  </div>
                ) : null}
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
                    {b.kind === "youtube" && <Play size={11} className="shrink-0 text-red" fill="currentColor" />}
                    <span className="truncate">{b.author || b.site}</span>
                    <ExternalLink size={11} className="shrink-0" />
                  </div>
                  <div className="line-clamp-2 font-semibold text-fg group-hover:text-violet-soft">{b.title}</div>
                  {b.kind !== "youtube" && b.description && <div className="line-clamp-3 text-[12.5px] leading-relaxed text-fg2">{b.description}</div>}
                </div>
              </a>
              )}
              <button
                onClick={() => remove(b.id)}
                className="absolute top-2 right-2 rounded-md bg-canvas/70 p-1.5 text-fg2 opacity-0 backdrop-blur-sm transition hover:text-red group-hover:opacity-100"
                aria-label="Remove bookmark"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
