import { BookOpen, Check, ChevronRight, Clock, GraduationCap, Layers, Lock, ShieldCheck, Sparkles, Terminal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Markdown, Modal, Progress, SectionLabel, type Tone } from "../components/ui";
import { TRACKS, LOCKED_TRACK_ID, toCards, type Module, type Track } from "../content";
import { api } from "../lib/api";
import { stats, type DeckProgress } from "../lib/quizzes";
import { deckIdFor, seedLockedTrack } from "../lib/curriculum";
import { checkFlag, dropConsoleClue, FLAG_PREFIX, isUnlocked, unlock } from "../lib/vault";

const LEVEL_TONE: Record<Track["level"], Tone> = {
  Foundation: "neutral",
  Core: "violet",
  Focus: "amber",
  Advanced: "violet",
  Locked: "neutral",
};

/** Learn — the built-in HackFy curriculum. Read lessons, study them with spaced repetition,
    and unlock the advanced web3 track by finding the flag. */
export default function Learn({ onStudy }: { onStudy: (deckId: string) => void }) {
  const [progress, setProgress] = useState<Record<string, DeckProgress>>({});
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const [reading, setReading] = useState<{ track: Track; module: Module } | null>(null);
  const [showVault, setShowVault] = useState(false);

  const refresh = useCallback(() => {
    api.listQuizzes().then((r) => setProgress(r.progress)).catch(() => {});
  }, []);
  useEffect(refresh, [refresh]);

  const onUnlocked = async () => {
    await seedLockedTrack();
    setUnlocked(true);
    setShowVault(false);
    refresh();
  };

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-10 px-4 py-9 md:px-10 md:py-12">
      <Hero unlocked={unlocked} />
      {TRACKS.map((track) => {
        const locked = track.id === LOCKED_TRACK_ID && !unlocked;
        return (
          <TrackSection
            key={track.id}
            track={track}
            locked={locked}
            progress={progress[deckIdFor(track)]}
            onRead={(module) => (locked ? setShowVault(true) : setReading({ track, module }))}
            onStudy={() => (locked ? setShowVault(true) : onStudy(deckIdFor(track)))}
            onLock={() => setShowVault(true)}
          />
        );
      })}
      {reading && <LessonModal track={reading.track} module={reading.module} onClose={() => setReading(null)} onStudy={() => { onStudy(deckIdFor(reading.track)); setReading(null); }} />}
      {showVault && <VaultModal onClose={() => setShowVault(false)} onUnlocked={onUnlocked} />}
    </div>
  );
}

function Hero({ unlocked }: { unlocked: boolean }) {
  const totals = useMemo(() => {
    let modules = 0, cards = 0, minutes = 0;
    for (const t of TRACKS) for (const m of t.modules) { modules++; cards += m.cards.length; minutes += m.minutes; }
    return { modules, cards, minutes };
  }, []);
  return (
    <div className="chalk flex flex-col gap-4 p-6 shadow-ui md:p-8">
      <div className="flex items-center gap-2">
        <Terminal size={18} className="text-violet-soft" />
        <SectionLabel>The hacker path</SectionLabel>
      </div>
      <h1 className="max-w-[720px] text-[27px] leading-tight font-bold tracking-[-0.5px] text-chalk md:text-[32px]">
        Become a pentester, red-teamer and bug hunter — one card at a time.
      </h1>
      <p className="max-w-[640px] text-[14.5px] leading-relaxed text-fg2">
        A guided deck from web fundamentals to the bugs that actually pay: IDOR, broken access control and
        business logic. Read a lesson, then drill it with spaced repetition. The final level — smart-contract
        hacking — stays locked until you capture the flag.
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        <Badge tone="neutral"><Layers size={12} /> {TRACKS.length} tracks</Badge>
        <Badge tone="neutral"><BookOpen size={12} /> {totals.modules} lessons</Badge>
        <Badge tone="neutral"><GraduationCap size={12} /> {totals.cards} cards</Badge>
        <Badge tone="neutral"><Clock size={12} /> ~{Math.round(totals.minutes / 60)} h of material</Badge>
        {unlocked ? <Badge tone="violet"><ShieldCheck size={12} /> Advanced track unlocked</Badge> : <Badge tone="amber"><Lock size={12} /> 1 track locked</Badge>}
      </div>
    </div>
  );
}

function TrackSection({ track, locked, progress, onRead, onStudy, onLock }: {
  track: Track; locked: boolean; progress: DeckProgress | undefined;
  onRead: (m: Module) => void; onStudy: () => void; onLock: () => void;
}) {
  const ids = useMemo(() => toCards(track).map((c) => c.id), [track]);
  const st = stats(ids, progress);
  const pct = st.total ? st.mastered / st.total : 0;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[20px] font-bold tracking-[-0.3px] text-chalk">{track.title}</h2>
            <Badge tone={locked ? "amber" : LEVEL_TONE[track.level]}>{locked ? "Locked" : track.level}</Badge>
            {locked && <Lock size={15} className="text-gold" />}
          </div>
          <p className="max-w-[640px] text-[13.5px] leading-relaxed text-fg2">{track.tagline}</p>
        </div>
        {!locked && (
          <div className="flex flex-col items-end gap-1.5">
            <Button variant="primary" size="sm" icon={Sparkles} onClick={onStudy}>Study track</Button>
            <span className="text-[11.5px] text-muted">{st.mastered}/{st.total} mastered · {st.due} due</span>
          </div>
        )}
      </div>
      {!locked && <Progress value={pct} tone="bg-violet" />}

      <div className={`relative grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${locked ? "" : ""}`}>
        {track.modules.map((m, i) => (
          <ModuleCard key={m.id} index={i + 1} module={m} locked={locked} progress={progress} onRead={() => onRead(m)} />
        ))}
        {locked && <LockOverlay onClick={onLock} />}
      </div>
    </section>
  );
}

function ModuleCard({ index, module, locked, progress, onRead }: {
  index: number; module: Module; locked: boolean; progress: DeckProgress | undefined; onRead: () => void;
}) {
  const ids = module.cards.map((_, i) => `${module.id}-${i + 1}`);
  const mastered = ids.filter((id) => (progress?.[id]?.box ?? 0) >= 4).length;
  return (
    <button
      onClick={onRead}
      className="group chalk flex flex-col gap-3 p-4 text-left shadow-ui transition hover:border-chalk/90 hover:bg-chalk/[0.06]"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] text-muted">{String(index).padStart(2, "0")}</span>
        {locked ? <Lock size={14} className="text-gold" /> : mastered === ids.length ? <Check size={14} className="text-green" /> : <ChevronRight size={14} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-fg" />}
      </div>
      <div className={locked ? "locked-blur" : ""}>
        <h3 className="text-[14.5px] font-semibold text-chalk">{module.title}</h3>
        <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-fg2">{firstLine(module.lesson)}</p>
      </div>
      <div className="mt-auto flex items-center gap-3 text-[11px] text-muted">
        <span className="flex items-center gap-1"><Clock size={11} /> {module.minutes} min</span>
        <span className="flex items-center gap-1"><Layers size={11} /> {module.cards.length} cards</span>
        {!locked && mastered > 0 && <span className="text-green">{mastered}/{ids.length} mastered</span>}
      </div>
    </button>
  );
}

function LockOverlay({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl" aria-label="Unlock this track">
      <span className="flex h-16 w-16 items-center justify-center rounded-full border-[1.5px] border-gold/70 bg-canvas/60 shadow-ui-lg backdrop-blur-[2px] transition hover:scale-105">
        <Lock size={28} className="text-gold" />
      </span>
      <span className="chalk bg-canvas/70 px-3 py-1.5 text-[12.5px] font-medium text-chalk backdrop-blur-[2px]">Capture the flag to unlock</span>
    </button>
  );
}

function LessonModal({ track, module, onClose, onStudy }: { track: Track; module: Module; onClose: () => void; onStudy: () => void }) {
  return (
    <Modal onClose={onClose} width="max-w-[760px]" label={module.title}>
      <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
        <Badge tone="violet">{track.title}</Badge>
        <span className="truncate text-[13px] font-semibold text-chalk">{module.title}</span>
        <span className="ml-auto flex items-center gap-1 text-[11.5px] text-muted"><Clock size={12} /> {module.minutes} min</span>
        <button onClick={onClose} className="ml-1 rounded-md p-1 text-muted hover:bg-elevated hover:text-fg"><X size={16} /></button>
      </div>
      <div className="max-h-[66vh] overflow-y-auto px-5 py-5 md:px-7">
        <div className="md text-[14px] leading-relaxed text-fg"><Markdown text={module.lesson} /></div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5">
        <span className="text-[12px] text-muted">{module.cards.length} flashcards drill this lesson</span>
        <Button variant="primary" icon={Sparkles} onClick={onStudy}>Study these cards</Button>
      </div>
    </Modal>
  );
}

function VaultModal({ onClose, onUnlocked }: { onClose: () => void; onUnlocked: () => void }) {
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "wrong" | "ok">("idle");
  const [hint, setHint] = useState(0);

  useEffect(() => { dropConsoleClue(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await checkFlag(value)) {
      setState("ok");
      unlock(value);
      setTimeout(onUnlocked, 900);
    } else {
      setState("wrong");
    }
  };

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
        <h2 className="text-[17px] font-bold tracking-[-0.3px] text-chalk">{state === "ok" ? "Flag accepted — welcome to the deep end." : "Advanced track locked"}</h2>
        <p className="max-w-[380px] text-[13px] leading-relaxed text-fg2">
          {state === "ok"
            ? "Solidity, blockchain & smart-contract hacking is now open. Study it when bug bounty is already paying."
            : "Solidity, blockchain & smart contracts is the final level. It's earned: find the flag hidden in this app to open it."}
        </p>
      </div>
      {state !== "ok" && (
        <form onSubmit={submit} className="flex flex-col gap-3 px-6 py-5">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 shadow-ui focus-within:border-violet">
            <span className="font-mono text-[13px] text-muted">{FLAG_PREFIX}</span>
            <input
              autoFocus
              value={value.startsWith(FLAG_PREFIX) ? value : value}
              onChange={(e) => { setValue(e.target.value); setState("idle"); }}
              placeholder="paste the full flag"
              className="h-11 flex-1 bg-transparent font-mono text-[13px] text-fg outline-none placeholder:text-muted"
            />
          </div>
          {state === "wrong" && <p className="text-[12.5px] text-red">Not the flag. Keep digging — or reveal a hint below.</p>}
          <Button type="submit" variant="primary" size="lg" icon={Terminal} disabled={!value.trim()}>Submit flag</Button>

          <div className="mt-1 rounded-xl border border-line bg-panel/60 p-3">
            <div className="flex items-center justify-between">
              <SectionLabel>Hints ({hint}/{hints.length})</SectionLabel>
              {hint < hints.length ? (
                <button type="button" onClick={() => setHint((h) => h + 1)} className="text-[12px] font-medium text-violet-soft hover:underline">Reveal next hint</button>
              ) : (
                <span className="text-[11.5px] text-muted">all hints shown</span>
              )}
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

const firstLine = (md: string) => {
  const line = md.replace(/\r/g, "").split("\n").map((l) => l.trim()).find((l) => l && !l.startsWith("#") && !l.startsWith("```"));
  return (line || "").replace(/[*`_>#-]/g, "").slice(0, 120);
};
