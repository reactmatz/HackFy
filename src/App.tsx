import type { ReactNode } from "react";
import { Wordmark } from "./components/Logo";
import Quiz from "./pages/Quiz";

/** Standalone shell: a slim top bar plus the quiz. The quiz manages its own library/deck/session. */
export default function App() {
  const header = (center: ReactNode = null, right: ReactNode = null) => (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-panel pr-3 pl-4">
      <Wordmark height={20} />
      <div className="flex min-w-0 flex-1 items-center justify-center">{center}</div>
      {right}
    </header>
  );

  return (
    <div className="flex h-full flex-col bg-canvas">
      <Quiz header={header} active={true} />
    </div>
  );
}
