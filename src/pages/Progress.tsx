import { Award, Flame, FlaskConical, GraduationCap, Layers, Lock, Sparkles, Target, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, Progress as Bar, SectionLabel } from "../components/ui";
import { TRACKS, toCards, LOCKED_TRACK_ID } from "../content";
import { deckIdFor } from "../lib/curriculum";
import { api } from "../lib/api";
import { stats, type DeckProgress, type QuizCard } from "../lib/quizzes";
import { ctfStats } from "../ctf/engine";
import { isUnlocked } from "../lib/vault";
import { currentStreak, load, markActivity, todayISO } from "../lib/kv";

export default function ProgressPage({ onGo }: { onGo: (tab: string) => void }) {
  const [progress, setProgress] = useState<Record<string, DeckProgress>>({});
  const [allCards, setAllCards] = useState<QuizCard[]>([]);
  useEffect(() => {
    api.listQuizzes().then(async (r) => {
      setProgress(r.progress);
      const cards: QuizCard[] = [];
      for (const d of r.decks) {
        try { const deck = await api.getQuiz(d.id); cards.push(...deck.cards); } catch { /* ignore */ }
      }
      setAllCards(cards);
    });
  }, []);

  const ctf = ctfStats();
  const streak = currentStreak();
  const unlocked = isUnlocked();

  // curriculum mastery
  const trackRows = TRACKS.filter((t) => t.id !== LOCKED_TRACK_ID || unlocked).map((t) => {
    const ids = toCards(t).map((c) => c.id);
    const st = stats(ids, progress[deckIdFor(t)]);
    return { id: t.id, title: t.title, mastered: st.mastered, total: st.total };
  });
  const totMastered = trackRows.reduce((n, r) => n + r.mastered, 0);
  const totCards = trackRows.reduce((n, r) => n + r.total, 0);

  const reportDrafted = useMemo(() => {
    const d = load<{ summary?: string }>("mantis.report.draft", {});
    return !!(d.summary && d.summary.length > 10);
  }, []);
  const programs = useMemo(() => load<unknown[]>("mantis.programs", []).length, []);

  const achievements = [
    { id: "first-card", icon: Layers, title: "First steps", desc: "Master your first card", done: totMastered >= 1 },
    { id: "ten-cards", icon: GraduationCap, title: "Getting serious", desc: "Master 10 cards", done: totMastered >= 10 },
    { id: "fifty-cards", icon: Award, title: "Committed", desc: "Master 50 cards", done: totMastered >= 50 },
    { id: "first-flag", icon: FlaskConical, title: "First blood", desc: "Capture your first flag", done: ctf.solved >= 1 },
    { id: "lab-clear", icon: Trophy, title: "Lab slayer", desc: "Clear a full lab", done: ctf.labsDone >= 1 },
    { id: "all-labs", icon: Target, title: "No stone unturned", desc: "Clear every lab", done: ctf.labsDone >= ctf.labs && ctf.labs > 0 },
    { id: "streak", icon: Flame, title: "On fire", desc: "3-day study streak", done: streak >= 3 },
    { id: "web3", icon: Lock, title: "Deep end", desc: "Unlock the web3 track", done: unlocked },
    { id: "report", icon: Sparkles, title: "First writeup", desc: "Draft a bug report", done: reportDrafted },
    { id: "tracker", icon: Target, title: "On the hunt", desc: "Track a program", done: programs >= 1 },
  ];
  const unlockedCount = achievements.filter((a) => a.done).length;

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-9 md:px-10 md:py-12">
      <div className="chalk flex flex-wrap items-center gap-5 p-6 shadow-ui">
        <div className="flex-1">
          <SectionLabel>Your progress</SectionLabel>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.4px] text-chalk">Keep the streak, capture the flags.</h1>
        </div>
        <Stat icon={Flame} label="Day streak" value={streak} tone="text-amber" />
        <Stat icon={GraduationCap} label="Cards mastered" value={totMastered} tone="text-violet-soft" />
        <Stat icon={Trophy} label="CTF points" value={ctf.points} tone="text-green" />
        <Stat icon={Award} label="Badges" value={`${unlockedCount}/${achievements.length}`} tone="text-chalk" />
      </div>

      <Daily cards={allCards} onGo={onGo} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2"><GraduationCap size={16} className="text-violet-soft" /><span className="flex-1 text-[15px] font-semibold text-chalk">Curriculum mastery</span><Button size="sm" variant="ghost" onClick={() => onGo("learn")}>Learn →</Button></div>
          {trackRows.map((t) => (
            <div key={t.id} className="flex items-center gap-3">
              <span className="w-40 shrink-0 truncate text-[13px] text-fg2">{t.title}</span>
              <Bar value={t.total ? t.mastered / t.total : 0} tone="bg-violet" />
              <span className="w-12 shrink-0 text-right font-mono text-[12px] text-fg2">{t.mastered}/{t.total}</span>
            </div>
          ))}
          <p className="text-[11.5px] text-muted">{totMastered} of {totCards} cards mastered across the path.</p>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2"><FlaskConical size={16} className="text-violet-soft" /><span className="flex-1 text-[15px] font-semibold text-chalk">CTF</span><Button size="sm" variant="ghost" onClick={() => onGo("ctf")}>Labs →</Button></div>
          <div className="flex items-baseline gap-2"><span className="text-[32px] font-bold text-chalk">{ctf.solved}</span><span className="text-[13px] text-muted">/ {ctf.total} flags · {ctf.labsDone}/{ctf.labs} labs cleared</span></div>
          <Bar value={ctf.total ? ctf.solved / ctf.total : 0} tone="bg-green" />
          <p className="text-[11.5px] text-muted">{ctf.points} points earned.</p>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <SectionLabel>Achievements</SectionLabel>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((a) => {
            const Icon = a.icon;
            return (
              <div key={a.id} className={`chalk-soft flex items-center gap-3 p-3.5 ${a.done ? "" : "opacity-55"}`}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${a.done ? "bg-violet/18 text-violet-soft" : "bg-elevated text-muted"}`}><Icon size={18} /></span>
                <div className="min-w-0"><p className="text-[13px] font-semibold text-chalk">{a.title}</p><p className="truncate text-[11.5px] text-fg2">{a.desc}</p></div>
                {a.done && <Badge tone="green" className="ml-auto">✓</Badge>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Flame; label: string; value: number | string; tone: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 px-3">
      <Icon size={16} className={tone} />
      <span className="text-[22px] font-bold text-chalk">{value}</span>
      <span className="text-[11px] text-muted">{label}</span>
    </div>
  );
}

function Daily({ cards, onGo }: { cards: QuizCard[]; onGo: (t: string) => void }) {
  const today = todayISO();
  const [done, setDone] = useState<boolean>(() => load<string>("mantis.dailyDone", "") === today);
  const [revealed, setRevealed] = useState(false);
  const card = useMemo(() => {
    if (!cards.length) return null;
    let h = 0; for (const ch of today) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return cards[Math.abs(h) % cards.length];
  }, [cards, today]);
  if (!card) return null;
  const complete = () => { setDone(true); localStorage.setItem("mantis.dailyDone", JSON.stringify(today)); markActivity(2); };
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center gap-2">
        <Sparkles size={16} className="text-amber" /><span className="flex-1 text-[15px] font-semibold text-chalk">Daily challenge</span>
        {done ? <Badge tone="green">done today</Badge> : <Badge tone="amber">+2</Badge>}
      </div>
      <p className="text-[14px] text-fg">{card.front}</p>
      {revealed && <div className="rounded-lg bg-elevated/60 p-3 text-[13px] text-fg2">{card.type === "choice" ? card.options[card.answer] : card.back}{card.explanation ? ` — ${card.explanation}` : ""}</div>}
      <div className="flex gap-2">
        {!revealed ? <Button size="sm" variant="secondary" onClick={() => setRevealed(true)}>Reveal answer</Button>
          : !done ? <Button size="sm" variant="primary" onClick={complete}>Got it — mark done</Button>
          : <Button size="sm" variant="ghost" onClick={() => onGo("learn")}>Study more →</Button>}
      </div>
    </Card>
  );
}
