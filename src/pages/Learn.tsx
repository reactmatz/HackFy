import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Clock, GraduationCap, Layers, List, Lock, RotateCcw, ShieldCheck, Sparkles, Terminal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Markdown, Modal, Progress, SectionLabel, type Tone } from "../components/ui";
import { TRACKS, LOCKED_TRACK_ID, type Track } from "../content";
import { deckIdFor, seedLockedTrack } from "../lib/curriculum";
import { checkFlag, dropConsoleClue, FLAG_PREFIX, isUnlocked, unlock } from "../lib/vault";
import { getRead, isPageRead, isPartComplete, markRead, overallPercent, partPagesRead, readingFlow, resetRead, type Page } from "../lib/reading";
import { load, save } from "../lib/kv";

const LEVEL_TONE: Record<Track["level"], Tone> = {
  Foundation: "neutral", Core: "violet", Focus: "amber", Advanced: "violet", Locked: "neutral",
};
const CURSOR_KEY = "hackfy.cursor";

/** Learn — the HackFy curriculum, read as documentation page by page. A page counts as read only when
    you click **Next** at the end of it, which unlocks the following page. Flashcard review for each 20%
    part unlocks once every page in that part has been read. The web3 part stays flag-locked. */
export default function Learn({ onStudy }: { onStudy: (deckId: string) => void }) {
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const [read, setRead] = useState<Set<string>>(() => getRead());
  const [showVault, setShowVault] = useState(false);
  const flow = useMemo(() => readingFlow(unlocked), [unlocked]);
  const [cursor, setCursor] = useState<number>(() => load<number>(CURSOR_KEY, -1));
  const [started, setStarted] = useState<boolean>(() => load<number>(CURSOR_KEY, -1) >= 0);

  // The furthest page you're allowed to open: the first page you haven't finished reading yet.
  const allowedMax = useMemo(() => {
    const i = flow.findIndex((p) => !isPageRead(read, p.track.id, p.module.id));
    return i === -1 ? Math.max(0, flow.length - 1) : i;
  }, [flow, read]);

  useEffect(() => { if (cursor >= 0) save(CURSOR_KEY, cursor); }, [cursor]);

  // Navigation that cannot jump ahead of what you've unlocked (used by the table of contents & overview).
  const go = useCallback((i: number) => {
    setStarted(true);
    setCursor(Math.max(0, Math.min(allowedMax, i)));
  }, [allowedMax]);

  // Clicking Next finishes the current page (marking it read) and moves forward — the only way to unlock the next page.
  const onNext = useCallback(() => {
    const pg = flow[cursor];
    if (pg && !isPageRead(read, pg.track.id, pg.module.id)) setRead(markRead(pg.track.id, pg.module.id));
    const next = Math.min(flow.length - 1, cursor + 1);
    setStarted(true); setCursor(next);
  }, [flow, cursor, read]);

  const openTrackStart = (track: Track) => {
    const i = flow.findIndex((p) => p.track.id === track.id);
    if (i >= 0) go(i);
  };
  const onReset = useCallback(() => { resetRead(); setRead(new Set()); setCursor(0); save(CURSOR_KEY, 0); }, []);
  const onUnlocked = async () => { await seedLockedTrack(); setUnlocked(true); setShowVault(false); };

  if (!started || cursor < 0) {
    return (
      <>
        <Overview flow={flow} read={read} unlocked={unlocked} allowedMax={allowedMax}
          onRead={openTrackStart} onReview={(t) => onStudy(deckIdFor(t))} onLock={() => setShowVault(true)}
          onContinue={() => go(load<number>(CURSOR_KEY, 0))} />
        {showVault && <VaultModal onClose={() => setShowVault(false)} onUnlocked={onUnlocked} />}
      </>
    );
  }
  return (
    <>
      <Reader flow={flow} cursor={cursor} read={read} unlocked={unlocked} allowedMax={allowedMax}
        onGo={go} onNext={onNext} onHome={() => { setStarted(false); setCursor(-1); save(CURSOR_KEY, -1); }}
        onReset={onReset} onReview={(t) => onStudy(deckIdFor(t))} onLock={() => setShowVault(true)} />
      {showVault && <VaultModal onClose={() => setShowVault(false)} onUnlocked={onUnlocked} />}
    </>
  );
}

// --------------------------------------------------------------- overview

function Overview({ flow, read, unlocked, allowedMax, onRead, onReview, onLock, onContinue }: {
  flow: Page[]; read: Set<string>; unlocked: boolean; allowedMax: number;
  onRead: (t: Track) => void; onReview: (t: Track) => void; onLock: () => void; onContinue: () => void;
}) {
  const totals = useMemo(() => {
    let modules = 0, cards = 0, minutes = 0;
    for (const t of TRACKS) for (const m of t.modules) { modules++; cards += m.cards.length; minutes += m.minutes; }
    return { modules, cards, minutes };
  }, []);
  const pct = overallPercent(read);
  const anyRead = read.size > 0;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
    <div className="mx-auto flex max-w-[1060px] flex-col gap-8 px-4 py-9 md:px-10 md:py-12">
      <div className="chalk flex flex-col gap-4 p-6 shadow-ui md:p-8">
        <div className="flex items-center gap-2"><Terminal size={18} className="text-violet-soft" /><SectionLabel>The hacker path · documentation</SectionLabel></div>
        <h1 className="max-w-[720px] text-[27px] leading-tight font-bold tracking-[-0.5px] text-chalk md:text-[31px]">
          Read the field manual. Then prove you kept it.
        </h1>
        <p className="max-w-[660px] text-[14.5px] leading-relaxed text-fg2">
          Five parts, from web fundamentals to the bugs that pay. Read each part page by page — this is your
          study source. A page unlocks the next only when you reach the end and hit Next. Finish a part and its
          flashcards open for active-recall review. The final part, smart-contract hacking, stays locked until you capture the flag.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge tone="neutral"><Layers size={12} /> 5 parts</Badge>
          <Badge tone="neutral"><BookOpen size={12} /> {totals.modules} pages</Badge>
          <Badge tone="neutral"><GraduationCap size={12} /> {totals.cards} review cards</Badge>
          <Badge tone="neutral"><Clock size={12} /> ~{Math.round(totals.minutes / 60)} h</Badge>
          {unlocked ? <Badge tone="violet"><ShieldCheck size={12} /> web3 unlocked</Badge> : <Badge tone="amber"><Lock size={12} /> web3 locked</Badge>}
        </div>
        <div className="mt-1 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px] text-muted"><span>Curriculum progress</span><span>{Math.round(pct * 100)}%</span></div>
          <Progress value={pct} tone="bg-violet" />
        </div>
        <div className="pt-1">
          <Button variant="primary" size="lg" icon={anyRead ? ArrowRight : Sparkles} onClick={onContinue}>{anyRead ? "Continue reading" : "Start reading"}</Button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {TRACKS.map((track, i) => {
          const flagLocked = track.id === LOCKED_TRACK_ID && !unlocked;
          const firstIdx = flow.findIndex((p) => p.track.id === track.id);
          const reachable = firstIdx >= 0 && firstIdx <= allowedMax;
          const done = partPagesRead(track, read);
          const complete = isPartComplete(track, read);
          const share = Math.round(100 / TRACKS.length);
          return (
            <div key={track.id} className={`chalk flex flex-col gap-3 p-5 shadow-ui md:flex-row md:items-center md:gap-5 ${!flagLocked && !reachable ? "opacity-60" : ""}`}>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet/15 font-mono text-[15px] font-bold text-violet-soft">{i + 1}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[17px] font-bold tracking-[-0.3px] text-chalk">{track.title}</h2>
                  <Badge tone={flagLocked ? "amber" : LEVEL_TONE[track.level]}>{flagLocked ? "Locked" : track.level}</Badge>
                  <span className="font-mono text-[11px] text-muted">· {share}%</span>
                </div>
                <p className="mt-1 max-w-[560px] text-[13px] leading-relaxed text-fg2">{track.tagline}</p>
                {!flagLocked && (
                  <div className="mt-2.5 flex items-center gap-3">
                    <Progress value={track.modules.length ? done / track.modules.length : 0} tone={complete ? "bg-green" : "bg-violet"} />
                    <span className="shrink-0 font-mono text-[11px] text-muted">{done}/{track.modules.length} pages</span>
                  </div>
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                {flagLocked ? (
                  <Button variant="secondary" size="sm" icon={Lock} onClick={onLock}>Unlock</Button>
                ) : !reachable ? (
                  <Button variant="ghost" size="sm" icon={Lock} disabled title="Finish the previous part first">Locked</Button>
                ) : (
                  <>
                    <Button variant={complete ? "secondary" : "primary"} size="sm" icon={BookOpen} onClick={() => onRead(track)}>{done > 0 ? (complete ? "Reread" : "Continue") : "Read"}</Button>
                    <Button variant={complete ? "primary" : "ghost"} size="sm" icon={complete ? Sparkles : Lock} disabled={!complete} onClick={() => complete && onReview(track)}>Review</Button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-center text-[12px] text-muted">Each page unlocks the next when you hit Next. Review opens once you've read every page in a part — flashcards are for recall, not first contact.</p>
    </div>
    </div>
  );
}

// ----------------------------------------------------------------- reader

function Reader({ flow, cursor, read, unlocked, allowedMax, onGo, onNext, onHome, onReset, onReview, onLock }: {
  flow: Page[]; cursor: number; read: Set<string>; unlocked: boolean; allowedMax: number;
  onGo: (i: number) => void; onNext: () => void; onHome: () => void; onReset: () => void; onReview: (t: Track) => void; onLock: () => void;
}) {
  const [toc, setToc] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pg = flow[cursor];
  const complete = isPartComplete(pg.track, read);
  const lastInPart = pg.pageInPart === pg.partPages - 1;
  const atEnd = cursor === flow.length - 1;
  const nextLockedPart = atEnd && !unlocked && TRACKS.some((t) => t.id === LOCKED_TRACK_ID);

  // Scroll the reading pane back to the top whenever the page changes.
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0, behavior: "auto" }); }, [cursor]);

  return (
    <div className="flex min-h-0 flex-1">
      <Toc flow={flow} cursor={cursor} read={read} unlocked={unlocked} allowedMax={allowedMax} open={toc} onClose={() => setToc(false)}
        onGo={(i) => { onGo(i); setToc(false); }} onHome={onHome} onReset={onReset} onReview={onReview} onLock={onLock} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* reader top bar */}
        <div className="flex items-center gap-2 border-b border-line bg-panel px-4 py-2.5">
          <button onClick={() => setToc(true)} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] text-fg2 hover:bg-elevated lg:hidden"><List size={15} /> Contents</button>
          <div className="hidden items-center gap-2 text-[12px] text-muted lg:flex">
            <Badge tone="violet">{pg.partIndex + 1}. {pg.track.title}</Badge>
            <span>page {pg.pageInPart + 1} of {pg.partPages}</span>
          </div>
          <span className="ml-auto flex items-center gap-1 text-[11.5px] text-muted"><Clock size={12} /> {pg.module.minutes} min</span>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <article className="mx-auto max-w-[760px] px-5 py-7 md:px-8 md:py-10">
            <div className="mb-5 flex flex-col gap-2">
              <span className="font-mono text-[11px] tracking-wide text-muted uppercase">{pg.track.title} · {pg.pageInPart + 1}/{pg.partPages}</span>
              <h1 className="text-[25px] font-bold tracking-[-0.4px] text-chalk">{pg.module.title}</h1>
              <Progress value={partPagesRead(pg.track, read) / pg.partPages} tone={complete ? "bg-green" : "bg-violet"} />
            </div>
            <div className="md text-[14.5px] leading-[1.75] text-fg"><Markdown text={pg.module.lesson} /></div>

            {/* end-of-part review callout */}
            {lastInPart && (
              <div className={`mt-8 flex flex-col gap-2 rounded-2xl border p-5 ${complete ? "border-green/40 bg-green/[0.06]" : "border-line bg-panel/60"}`}>
                <div className="flex items-center gap-2">
                  {complete ? <Check size={16} className="text-green" /> : <Lock size={16} className="text-muted" />}
                  <span className="text-[14px] font-semibold text-chalk">Part {pg.partIndex + 1} — review time</span>
                </div>
                <p className="text-[13px] leading-relaxed text-fg2">
                  {complete
                    ? "You've read every page in this part. Lock it in with active recall — the flashcards cover exactly what you just read."
                    : "Hit Next below to finish this page. Once every page in the part is read, its flashcards unlock."}
                </p>
                <div className="pt-1">
                  <Button variant="primary" icon={Sparkles} disabled={!complete} onClick={() => onReview(pg.track)}>Review Part {pg.partIndex + 1} · {pg.track.modules.reduce((n, m) => n + m.cards.length, 0)} cards</Button>
                </div>
              </div>
            )}

            {nextLockedPart && (
              <button onClick={onLock} className="mt-8 flex w-full items-center gap-3 rounded-2xl border border-gold/40 bg-canvas/60 p-5 text-left transition hover:bg-chalk/[0.04]">
                <Lock size={22} className="text-gold" />
                <div>
                  <p className="text-[14px] font-semibold text-chalk">The final part is locked</p>
                  <p className="text-[12.5px] text-fg2">Solidity, blockchain & smart contracts — capture the flag to open it.</p>
                </div>
              </button>
            )}
          </article>
        </div>

        {/* footer nav */}
        <div className="flex items-center gap-3 border-t border-line bg-panel px-4 py-3">
          <Button variant="ghost" size="sm" icon={ArrowLeft} disabled={cursor === 0} onClick={() => onGo(cursor - 1)}>Prev</Button>
          <span className="mx-auto font-mono text-[11.5px] text-muted">{cursor + 1} / {flow.length}</span>
          <Button variant="primary" size="sm" onClick={() => (atEnd ? (nextLockedPart ? onLock() : onHome()) : onNext())}>
            {atEnd ? (nextLockedPart ? "Unlock final part" : "Finish") : "Next"} <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  );
}

function Toc({ flow, cursor, read, unlocked, allowedMax, open, onClose, onGo, onHome, onReset, onReview, onLock }: {
  flow: Page[]; cursor: number; read: Set<string>; unlocked: boolean; allowedMax: number; open: boolean;
  onClose: () => void; onGo: (i: number) => void; onHome: () => void; onReset: () => void; onReview: (t: Track) => void; onLock: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-canvas/70 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-line bg-panel transition-transform lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <button onClick={onHome} className="flex items-center gap-1.5 text-[12.5px] font-medium text-fg2 hover:text-fg"><ArrowLeft size={14} /> Overview</button>
          {confirmReset ? (
            <div className="ml-auto flex items-center gap-1">
              <button onClick={() => { onReset(); setConfirmReset(false); }} className="rounded-md bg-red/15 px-2 py-1 text-[11.5px] font-medium text-red hover:bg-red/25">Reset all</button>
              <button onClick={() => setConfirmReset(false)} className="rounded-md px-1.5 py-1 text-[11.5px] text-muted hover:bg-elevated">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmReset(true)} title="Reset reading progress" className="ml-auto rounded-md p-1 text-muted hover:bg-elevated hover:text-fg2"><RotateCcw size={14} /></button>
          )}
          <button onClick={onClose} className="rounded-md p-1 text-fg2 hover:bg-elevated lg:hidden"><X size={16} /></button>
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto px-3 py-4">
          {TRACKS.map((track, partIndex) => {
            const flagLocked = track.id === LOCKED_TRACK_ID && !unlocked;
            const complete = isPartComplete(track, read);
            return (
              <div key={track.id} className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 px-2 pb-0.5">
                  <span className="font-mono text-[10px] text-muted">PART {partIndex + 1}</span>
                  <span className="truncate text-[12px] font-semibold text-chalk">{track.title}</span>
                  {flagLocked && <Lock size={11} className="ml-auto text-gold" />}
                  {complete && !flagLocked && <Check size={12} className="ml-auto text-green" />}
                </div>
                {flagLocked ? (
                  <button onClick={onLock} className="mx-1 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-muted hover:bg-elevated">
                    <Lock size={12} className="text-gold" /> Capture the flag to read
                  </button>
                ) : (
                  <>
                    {track.modules.map((m) => {
                      const idx = flow.findIndex((p) => p.track.id === track.id && p.module.id === m.id);
                      const active = idx === cursor;
                      const r = isPageRead(read, track.id, m.id);
                      const reachable = idx >= 0 && idx <= allowedMax;
                      return (
                        <button key={m.id} onClick={() => reachable && onGo(idx)} disabled={!reachable}
                          className={`mx-1 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${active ? "bg-violet/20 text-violet-soft" : reachable ? "text-fg2 hover:bg-elevated hover:text-fg" : "cursor-not-allowed text-muted/70"}`}>
                          {r ? <Check size={13} className="shrink-0 text-green" /> : reachable ? <ChevronRight size={13} className="shrink-0 text-muted" /> : <Lock size={12} className="shrink-0 text-muted/70" />}
                          <span className="truncate">{m.title}</span>
                        </button>
                      );
                    })}
                    <button onClick={() => complete && onReview(track)} disabled={!complete}
                      className={`mx-1 mt-0.5 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium transition ${complete ? "text-violet-soft hover:bg-elevated" : "cursor-not-allowed text-muted"}`}>
                      {complete ? <Sparkles size={12} /> : <Lock size={12} />} Review flashcards
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}

// ------------------------------------------------------------------ vault

function VaultModal({ onClose, onUnlocked }: { onClose: () => void; onUnlocked: () => void }) {
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "wrong" | "ok">("idle");
  const [hint, setHint] = useState(0);
  useEffect(() => { dropConsoleClue(); }, []);

  const submit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (await checkFlag(value)) { setState("ok"); unlock(value); setTimeout(onUnlocked, 900); }
    else setState("wrong");
  }, [value, onUnlocked]);

  const hints = [
    "Recon first: open /robots.txt on this site. Crawlers are told to skip the vault — that's where to look.",
    "Open DevTools (F12) → Console. The moment this modal opened, the vault ciphertext was printed there.",
    "It's base64 of the flag written backwards. In the console: atob(\"<ciphertext>\") gives the reversed flag; reverse it to read HACKFY{…}.",
  ];

  return (
    <Modal onClose={onClose} width="max-w-[520px]" label="Capture the flag">
      <div className="flex flex-col items-center gap-3 border-b border-line px-6 py-6 text-center">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] ${state === "ok" ? "border-green/70" : "border-gold/70"} bg-canvas shadow-ui`}>
          {state === "ok" ? <ShieldCheck size={26} className="text-green" /> : <Lock size={26} className="text-gold" />}
        </span>
        <h2 className="text-[17px] font-bold tracking-[-0.3px] text-chalk">{state === "ok" ? "Flag accepted — welcome to the deep end." : "Advanced part locked"}</h2>
        <p className="max-w-[380px] text-[13px] leading-relaxed text-fg2">
          {state === "ok"
            ? "Solidity, blockchain & smart-contract hacking is now open. Read it when bug bounty is already paying."
            : "Solidity, blockchain & smart contracts is the final part. It's earned: find the flag hidden in this app to open it."}
        </p>
      </div>
      {state !== "ok" && (
        <form onSubmit={submit} className="flex flex-col gap-3 px-6 py-5">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 shadow-ui focus-within:border-violet">
            <span className="font-mono text-[13px] text-muted">{FLAG_PREFIX}</span>
            <input autoFocus value={value} onChange={(e) => { setValue(e.target.value); setState("idle"); }}
              placeholder="paste the full flag" className="h-11 flex-1 bg-transparent font-mono text-[13px] text-fg outline-none placeholder:text-muted" />
          </div>
          {state === "wrong" && <p className="text-[12.5px] text-red">Not the flag. Keep digging — or reveal a hint below.</p>}
          <Button type="submit" variant="primary" size="lg" icon={Terminal} disabled={!value.trim()}>Submit flag</Button>
          <div className="mt-1 rounded-xl border border-line bg-panel/60 p-3">
            <div className="flex items-center justify-between">
              <SectionLabel>Hints ({hint}/{hints.length})</SectionLabel>
              {hint < hints.length ? <button type="button" onClick={() => setHint((h) => h + 1)} className="text-[12px] font-medium text-violet-soft hover:underline">Reveal next hint</button>
                : <span className="text-[11.5px] text-muted">all hints shown</span>}
            </div>
            <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-4 text-[12.5px] leading-snug text-fg2">
              {hints.slice(0, hint).map((h, i) => <li key={i}>{h}</li>)}
            </ol>
          </div>
        </form>
      )}
    </Modal>
  );
}
