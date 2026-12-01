import { Bookmark, Layers, Route, StickyNote, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Wordmark } from "./components/Logo";
import Bookmarks from "./pages/Bookmarks";
import Notes from "./pages/Notes";
import Quiz from "./pages/Quiz";
import Roadmaps from "./pages/Roadmap";

type Tab = "quiz" | "roadmap" | "bookmarks" | "notes";
const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "quiz", label: "Quiz", icon: Layers },
  { id: "roadmap", label: "Roadmaps", icon: Route },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
  { id: "notes", label: "Notes", icon: StickyNote },
];

export default function App() {
  const [tab, setTab] = useState<Tab>(() => {
    try {
      return (localStorage.getItem("mantis.tab") as Tab) || "quiz";
    } catch {
      return "quiz";
    }
  });
  const go = (t: Tab) => {
    setTab(t);
    try {
      localStorage.setItem("mantis.tab", t);
    } catch {
      /* ignore */
    }
  };

  // The quiz drives the center/right of the bar (deck title, session progress, End session),
  // so it gets the bar as a render-prop; the other tabs render the bar with nav only.
  const bar = (center: ReactNode = null, right: ReactNode = null) => (
    <TopBar tab={tab} onTab={go} center={center} right={right} />
  );

  return (
    <div className="flex h-full flex-col bg-canvas">
      {tab === "quiz" ? (
        <Quiz header={bar} active={true} />
      ) : (
        <>
          {bar()}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === "roadmap" && <Roadmaps />}
            {tab === "bookmarks" && <Bookmarks />}
            {tab === "notes" && <Notes />}
          </div>
        </>
      )}
    </div>
  );
}

function TopBar({ tab, onTab, center, right }: { tab: Tab; onTab: (t: Tab) => void; center: ReactNode; right: ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-panel pr-3 pl-4">
      <Wordmark height={20} />
      <nav className="ml-2 flex items-center gap-0.5">
        {TABS.map((t) => {
          const active = t.id === tab;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              aria-current={active ? "page" : undefined}
              className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition ${
                active ? "bg-violet/14 text-violet-soft" : "text-fg2 hover:bg-elevated hover:text-fg"
              }`}
            >
              <Icon size={15} />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-1 items-center justify-center">{center}</div>
      {right}
    </header>
  );
}
