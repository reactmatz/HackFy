import { Check, ClipboardCopy, Search, Swords } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "../components/ui";
import { PAYLOADS } from "../data/reference";
import { copyText } from "../lib/kv";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Arsenal() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const cats = useMemo(() => [...new Set(PAYLOADS.map((p) => p.cat))], []);
  const b = norm(q);
  const list = PAYLOADS.filter((p) => (!cat || p.cat === cat) && (!b || norm(`${p.title} ${p.snippet} ${p.note} ${p.cat}`).includes(b)));
  return (
    <div className="mx-auto flex max-w-[1000px] flex-col gap-5 px-4 py-9 md:px-10 md:py-12">
      <div className="flex items-center gap-2"><Swords size={20} className="text-violet-soft" /><h1 className="text-[24px] font-bold tracking-[-0.4px] text-chalk">Arsenal</h1></div>
      <p className="-mt-2 text-[13.5px] text-fg2">Copy-ready commands and payloads for authorized testing. Offline, searchable.</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2"><Search size={14} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search payloads…" className="w-56 bg-transparent text-[13px] outline-none placeholder:text-muted" /></label>
        <button onClick={() => setCat("")} className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-medium ${!cat ? "border-violet bg-violet/15 text-violet-soft" : "border-line text-fg2 hover:text-fg"}`}>All</button>
        {cats.map((c) => <button key={c} onClick={() => setCat(cat === c ? "" : c)} className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-medium ${cat === c ? "border-violet bg-violet/15 text-violet-soft" : "border-line text-fg2 hover:text-fg"}`}>{c}</button>)}
      </div>
      <div className="flex flex-col gap-3">
        {list.map((p, i) => <Snippet key={i} title={p.title} cat={p.cat} snippet={p.snippet} note={p.note} />)}
        {list.length === 0 && <p className="py-10 text-center text-[13px] text-muted">Nothing matches.</p>}
      </div>
    </div>
  );
}

function Snippet({ title, cat, snippet, note }: { title: string; cat: string; snippet: string; note: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="chalk-soft flex flex-col gap-2 p-4">
      <div className="flex items-center gap-2">
        <span className="text-[13.5px] font-semibold text-chalk">{title}</span>
        <Badge>{cat}</Badge>
        <button onClick={() => { copyText(snippet); setCopied(true); setTimeout(() => setCopied(false), 1200); }} className="ml-auto flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11.5px] text-fg2 hover:border-violet hover:text-fg">
          {copied ? <Check size={12} className="text-green" /> : <ClipboardCopy size={12} />}{copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-lg border border-line bg-panel p-2.5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-fg">{snippet}</pre>
      <p className="text-[11.5px] text-muted">{note}</p>
    </div>
  );
}
