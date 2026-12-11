import { BookMarked, Bookmark, FlaskConical, GraduationCap, LayoutDashboard, Layers, Menu, Route, StickyNote, Swords, Target, X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Wordmark } from "./components/Logo";
import Arsenal from "./pages/Arsenal";
import Bookmarks from "./pages/Bookmarks";
import Bounty from "./pages/Bounty";
import Ctf from "./pages/Ctf";
import Learn from "./pages/Learn";
import Notes from "./pages/Notes";
import ProgressPage from "./pages/Progress";
import Quiz from "./pages/Quiz";
import Reference from "./pages/Reference";
import Roadmaps from "./pages/Roadmap";
import { seedCurriculum } from "./lib/curriculum";

type Tab = "dashboard" | "learn" | "ctf" | "quiz" | "bounty" | "arsenal" | "reference" | "roadmap" | "bookmarks" | "notes";
const NAV: Array<{ group: string | null; items: Array<{ id: Tab; label: string; icon: LucideIcon }> }> = [
  { group: null, items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  { group: "Learn", items: [{ id: "learn", label: "Curriculum", icon: GraduationCap }, { id: "quiz", label: "Flashcards", icon: Layers }] },
  { group: "Practice", items: [{ id: "ctf", label: "CTF Labs", icon: FlaskConical }] },
  { group: "Bug bounty", items: [{ id: "bounty", label: "Workspace", icon: Target }, { id: "arsenal", label: "Arsenal", icon: Swords }, { id: "reference", label: "Reference", icon: BookMarked }] },
  { group: "Workspace", items: [{ id: "roadmap", label: "Roadmaps", icon: Route }, { id: "bookmarks", label: "Bookmarks", icon: Bookmark }, { id: "notes", label: "Notes", icon: StickyNote }] },
];

export default function App() {
  const [tab, setTab] = useState<Tab>(() => {
    try { return (localStorage.getItem("mantis.tab") as Tab) || "dashboard"; } catch { return "dashboard"; }
  });
  const [openDeckId, setOpenDeckId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => { seedCurriculum(); }, []);

  const go = (t: string) => {
    setTab(t as Tab);
    setDrawer(false);
    try { localStorage.setItem("mantis.tab", t); } catch { /* ignore */ }
  };
  const study = (deckId: string) => { setOpenDeckId(deckId); go("quiz"); };

  // Slim top bar used only by the Quiz tab (deck title + session controls); nav lives in the sidebar.
  const quizBar = (center: ReactNode = null, right: ReactNode = null) => (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-panel px-4 shadow-ui">
      <button onClick={() => setDrawer(true)} className="rounded-md p-1.5 text-fg2 hover:bg-elevated lg:hidden"><Menu size={16} /></button>
      <div className="flex min-w-0 flex-1 items-center justify-center">{center}</div>
      {right}
    </header>
  );

  return (
    <div className="flex h-full">
      <Sidebar tab={tab} onTab={go} open={drawer} onClose={() => setDrawer(false)} />
      <main className="flex min-w-0 flex-1 flex-col">
        {tab === "quiz" ? (
          <Quiz header={quizBar} active openDeckId={openDeckId} onOpened={() => setOpenDeckId(null)} />
        ) : (
          <>
            <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-panel px-4 shadow-ui lg:hidden">
              <button onClick={() => setDrawer(true)} className="rounded-md p-1.5 text-fg2 hover:bg-elevated"><Menu size={16} /></button>
              <Wordmark height={18} />
            </header>
            <div className={tab === "learn" ? "flex min-h-0 flex-1" : "min-h-0 flex-1 overflow-y-auto"}>
              {tab === "dashboard" && <ProgressPage onGo={go} />}
              {tab === "learn" && <Learn onStudy={study} />}
              {tab === "ctf" && <Ctf />}
              {tab === "bounty" && <Bounty />}
              {tab === "arsenal" && <Arsenal />}
              {tab === "reference" && <Reference />}
              {tab === "roadmap" && <Roadmaps />}
              {tab === "bookmarks" && <Bookmarks />}
              {tab === "notes" && <Notes />}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Sidebar({ tab, onTab, open, onClose }: { tab: Tab; onTab: (t: string) => void; open: boolean; onClose: () => void }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-canvas/70 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col gap-1 border-r border-line bg-panel px-3 py-3.5 shadow-ui-lg transition-transform lg:static lg:translate-x-0 lg:shadow-none ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-2 flex items-center justify-between px-1.5">
          <Wordmark height={20} />
          <button onClick={onClose} className="rounded-md p-1 text-fg2 hover:bg-elevated lg:hidden"><X size={16} /></button>
        </div>
        <nav className="flex flex-col gap-0.5 overflow-y-auto">
          {NAV.map((sec, i) => (
            <div key={i} className="flex flex-col gap-0.5">
              {sec.group && <p className="mt-3 px-2.5 pb-0.5 font-mono text-[10px] tracking-wide text-muted uppercase">{sec.group}</p>}
              {sec.items.map((it) => {
                const active = it.id === tab;
                const Icon = it.icon;
                return (
                  <button key={it.id} onClick={() => onTab(it.id)}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition ${active ? "bg-violet/20 text-violet-soft shadow-ui" : "text-fg2 hover:bg-elevated hover:text-fg"}`}>
                    <Icon size={16} /><span>{it.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="mt-auto px-2.5 pt-3">
          <p className="text-[10.5px] leading-snug text-muted">Local-first · no account. Everything stays in this browser.</p>
        </div>
      </aside>
    </>
  );
}
