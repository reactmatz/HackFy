import { BookMarked, Bug, Calculator, Check, ChevronDown, ListChecks, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Markdown, Progress, SectionLabel, type Tone } from "../components/ui";
import { CHECKLISTS, GLOSSARY } from "../data/reference";
import { TECHNIQUES, TECH_CATEGORIES, type Severity } from "../data/techniques";
import { load, save, markActivity } from "../lib/kv";

type Sub = "techniques" | "checklists" | "glossary" | "cvss";

export default function Reference() {
  const [sub, setSub] = useState<Sub>("techniques");
  return (
    <div className="mx-auto flex max-w-[1000px] flex-col gap-6 px-4 py-9 md:px-10 md:py-12">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] font-bold tracking-[-0.4px] text-chalk">Reference</h1>
        <div className="ml-auto inline-flex gap-0.5 rounded-lg bg-elevated p-[3px]">
          {([["techniques", "Techniques", Bug], ["checklists", "Checklists", ListChecks], ["glossary", "Glossary", BookMarked], ["cvss", "CVSS", Calculator]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setSub(id)} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition ${sub === id ? "bg-violet text-fg shadow-ui" : "text-fg2 hover:text-fg"}`}><Icon size={14} />{label}</button>
          ))}
        </div>
      </div>
      {sub === "techniques" && <Techniques />}
      {sub === "checklists" && <Checklists />}
      {sub === "glossary" && <Glossary />}
      {sub === "cvss" && <Cvss />}
    </div>
  );
}

const SEV_TONE: Record<Severity, Tone> = { Low: "neutral", Medium: "amber", High: "red", Critical: "red", Varies: "violet" };

function Techniques() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const [open, setOpen] = useState<string | null>(null);
  const b = q.toLowerCase();
  const list = TECHNIQUES.filter((t) =>
    (cat === "All" || t.category === cat) &&
    (!b || `${t.title} ${t.category} ${t.tags.join(" ")} ${t.body}`.toLowerCase().includes(b)),
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] leading-relaxed text-fg2">Field playbooks by bug class — what it is, where to look, how to prove it with the minimum, and the fix. Recognition and remediation, not weaponized payloads.</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex w-full items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 sm:w-64"><Search size={14} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search techniques…" className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted" /></label>
        <div className="flex flex-wrap gap-1">
          {["All", ...TECH_CATEGORIES].map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition ${cat === c ? "border-violet bg-violet/15 text-violet-soft" : "border-line text-fg2 hover:text-fg"}`}>{c}</button>
          ))}
        </div>
        <span className="ml-auto text-[11.5px] text-muted">{list.length} techniques</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {list.map((t) => {
          const isOpen = open === t.id;
          return (
            <div key={t.id} className="chalk-soft overflow-hidden">
              <button onClick={() => setOpen(isOpen ? null : t.id)} className="flex w-full items-center gap-2.5 p-4 text-left hover:bg-elevated/40">
                <Bug size={15} className="shrink-0 text-violet-soft" />
                <span className="text-[14px] font-semibold text-chalk">{t.title}</span>
                <Badge tone={SEV_TONE[t.severity]}>{t.severity}</Badge>
                <span className="hidden text-[11px] text-muted sm:inline">{t.category}</span>
                <ChevronDown size={16} className={`ml-auto shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="border-t border-line px-4 pt-3 pb-4">
                  <div className="md text-[13.5px] leading-[1.7] text-fg2"><Markdown text={t.body} /></div>
                  <div className="mt-3 flex flex-wrap gap-1">{t.tags.map((tg) => <Badge key={tg}>{tg}</Badge>)}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Checklists() {
  const [done, setDone] = useState<Record<string, boolean>>(() => load("mantis.checklists", {}));
  const toggle = (k: string) => { const next = { ...done, [k]: !done[k] }; if (!done[k]) markActivity(1); setDone(next); save("mantis.checklists", next); };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {CHECKLISTS.map((cl) => {
        const n = cl.items.filter((_, i) => done[`${cl.id}-${i}`]).length;
        return (
          <div key={cl.id} className="chalk-soft flex flex-col gap-3 p-4">
            <div className="flex items-center gap-2"><span className="flex-1 text-[14px] font-semibold text-chalk">{cl.title}</span><span className="text-[11.5px] text-muted">{n}/{cl.items.length}</span></div>
            <Progress value={n / cl.items.length} tone="bg-violet" />
            <div className="flex flex-col gap-1.5">
              {cl.items.map((it, i) => {
                const k = `${cl.id}-${i}`;
                return (
                  <button key={k} onClick={() => toggle(k)} className="flex items-start gap-2.5 rounded-md px-1.5 py-1 text-left hover:bg-elevated/60">
                    <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${done[k] ? "border-green bg-green/18 text-green" : "border-line-strong"}`}>{done[k] && <Check size={11} strokeWidth={3} />}</span>
                    <span className={`text-[12.5px] leading-snug ${done[k] ? "text-muted line-through" : "text-fg2"}`}>{it}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Glossary() {
  const [q, setQ] = useState("");
  const b = q.toLowerCase();
  const list = GLOSSARY.filter((t) => !b || `${t.term} ${t.def} ${t.tags.join(" ")}`.toLowerCase().includes(b));
  return (
    <div className="flex flex-col gap-4">
      <label className="flex w-full items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 sm:w-72"><Search size={14} className="text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search terms…" className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((t) => (
          <div key={t.term} className="chalk-soft flex flex-col gap-1.5 p-4">
            <div className="flex items-center gap-2"><span className="text-[13.5px] font-semibold text-chalk">{t.term}</span>{t.tags.map((tg) => <Badge key={tg}>{tg}</Badge>)}</div>
            <p className="text-[12.5px] leading-relaxed text-fg2">{t.def}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ CVSS 3.1 base score

const M = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
} as const;
const PR = { U: { N: 0.85, L: 0.62, H: 0.27 }, C: { N: 0.85, L: 0.68, H: 0.5 } } as const;
const roundup = (x: number) => Math.ceil(x * 10) / 10;

function severity(score: number): { label: string; tone: Tone } {
  if (score === 0) return { label: "None", tone: "neutral" };
  if (score < 4) return { label: "Low", tone: "violet" };
  if (score < 7) return { label: "Medium", tone: "amber" };
  if (score < 9) return { label: "High", tone: "red" };
  return { label: "Critical", tone: "red" };
}

const GROUPS: Array<{ key: string; label: string; opts: Array<[string, string]> }> = [
  { key: "AV", label: "Attack Vector", opts: [["N", "Network"], ["A", "Adjacent"], ["L", "Local"], ["P", "Physical"]] },
  { key: "AC", label: "Attack Complexity", opts: [["L", "Low"], ["H", "High"]] },
  { key: "PR", label: "Privileges Required", opts: [["N", "None"], ["L", "Low"], ["H", "High"]] },
  { key: "UI", label: "User Interaction", opts: [["N", "None"], ["R", "Required"]] },
  { key: "S", label: "Scope", opts: [["U", "Unchanged"], ["C", "Changed"]] },
  { key: "C", label: "Confidentiality", opts: [["H", "High"], ["L", "Low"], ["N", "None"]] },
  { key: "I", label: "Integrity", opts: [["H", "High"], ["L", "Low"], ["N", "None"]] },
  { key: "A", label: "Availability", opts: [["H", "High"], ["L", "Low"], ["N", "None"]] },
];

function Cvss() {
  const [v, setV] = useState<Record<string, string>>({ AV: "N", AC: "L", PR: "N", UI: "N", S: "U", C: "H", I: "H", A: "H" });
  const { score, vector } = useMemo(() => {
    const scope = v.S as "U" | "C";
    const iss = 1 - (1 - M.CIA[v.C as "H"]) * (1 - M.CIA[v.I as "H"]) * (1 - M.CIA[v.A as "H"]);
    const impact = scope === "U" ? 6.42 * iss : 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15);
    const expl = 8.22 * M.AV[v.AV as "N"] * M.AC[v.AC as "L"] * PR[scope][v.PR as "N"] * M.UI[v.UI as "N"];
    let s = 0;
    if (impact > 0) s = scope === "U" ? roundup(Math.min(impact + expl, 10)) : roundup(Math.min(1.08 * (impact + expl), 10));
    const vec = `CVSS:3.1/AV:${v.AV}/AC:${v.AC}/PR:${v.PR}/UI:${v.UI}/S:${v.S}/C:${v.C}/I:${v.I}/A:${v.A}`;
    return { score: s, vector: vec };
  }, [v]);
  const sev = severity(score);
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_260px]">
      <div className="grid gap-3 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g.key} className="flex flex-col gap-1.5">
            <SectionLabel>{g.label}</SectionLabel>
            <div className="flex flex-wrap gap-1">
              {g.opts.map(([val, lbl]) => (
                <button key={val} onClick={() => setV({ ...v, [g.key]: val })} className={`rounded-md border px-2 py-1 text-[12px] ${v[g.key] === val ? "border-violet bg-violet/15 text-violet-soft" : "border-line text-fg2 hover:text-fg"}`}>{lbl}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="chalk flex flex-col items-center gap-3 p-5 shadow-ui h-fit">
        <SectionLabel>Base score</SectionLabel>
        <div className="text-[46px] font-bold leading-none text-chalk">{score.toFixed(1)}</div>
        <Badge tone={sev.tone}>{sev.label}</Badge>
        <div className="w-full break-all rounded-lg border border-line bg-panel p-2.5 text-center font-mono text-[11px] text-fg2">{vector}</div>
        <p className="text-center text-[11px] text-muted">CVSS v3.1 base. Temporal/environmental not included.</p>
      </div>
    </div>
  );
}
