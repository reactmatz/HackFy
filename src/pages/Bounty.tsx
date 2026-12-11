import { ClipboardCopy, FileText, Plus, Target, Trash2, Check } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, SectionLabel, type Tone } from "../components/ui";
import { copyText, load, save, uid, todayISO } from "../lib/kv";

type Sub = "report" | "targets";

export default function Bounty() {
  const [sub, setSub] = useState<Sub>("report");
  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-9 md:px-10 md:py-12">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[24px] font-bold tracking-[-0.4px] text-chalk">Bounty workspace</h1>
        <div className="ml-auto inline-flex gap-0.5 rounded-lg bg-elevated p-[3px]">
          {([["report", "Report builder", FileText], ["targets", "Targets", Target]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setSub(id)} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition ${sub === id ? "bg-violet text-fg shadow-ui" : "text-fg2 hover:text-fg"}`}><Icon size={14} />{label}</button>
          ))}
        </div>
      </div>
      {sub === "report" ? <ReportBuilder /> : <Targets />}
    </div>
  );
}

// ------------------------------------------------------------------ report builder

const SEV = ["Critical", "High", "Medium", "Low", "Info"] as const;
const SEV_TONE: Record<string, Tone> = { Critical: "red", High: "red", Medium: "amber", Low: "violet", Info: "neutral" };

interface Report { vuln: string; feature: string; severity: string; summary: string; steps: string; impact: string; remediation: string }
const EMPTY: Report = { vuln: "IDOR", feature: "", severity: "High", summary: "", steps: "", impact: "", remediation: "" };

function toMarkdown(r: Report): string {
  const title = `[${r.severity}] ${r.vuln}${r.feature ? ` in ${r.feature}` : ""}`;
  return `# ${title}

## Summary
${r.summary || "_One paragraph a triager understands in 10 seconds._"}

## Steps to reproduce
${r.steps || "1. \n2. \n3. "}

## Impact
${r.impact || "_What an attacker gains, at what scale. Tie it to the business._"}

## Remediation
${r.remediation || "_The concrete fix._"}
`;
}

function ReportBuilder() {
  const [r, setR] = useState<Report>(() => load<Report>("mantis.report.draft", EMPTY));
  const [copied, setCopied] = useState(false);
  const set = (k: keyof Report, v: string) => { const next = { ...r, [k]: v }; setR(next); save("mantis.report.draft", next); };
  const md = useMemo(() => toMarkdown(r), [r]);
  const field = (k: keyof Report, label: string, ph: string, rows = 3) => (
    <label className="flex flex-col gap-1">
      <SectionLabel>{label}</SectionLabel>
      <textarea value={r[k]} onChange={(e) => set(k, e.target.value)} rows={rows} placeholder={ph} className="resize-none rounded-lg border border-line bg-panel p-2.5 text-[13px] text-fg outline-none placeholder:text-muted focus:border-violet" />
    </label>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1"><SectionLabel>Vulnerability</SectionLabel>
            <input value={r.vuln} onChange={(e) => set("vuln", e.target.value)} className="h-9 rounded-lg border border-line bg-panel px-2.5 text-[13px] text-fg outline-none focus:border-violet" /></label>
          <label className="flex flex-col gap-1"><SectionLabel>Severity</SectionLabel>
            <select value={r.severity} onChange={(e) => set("severity", e.target.value)} className="h-9 rounded-lg border border-line bg-panel px-2 text-[13px] text-fg outline-none">{SEV.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <label className="flex flex-col gap-1"><SectionLabel>Feature / endpoint</SectionLabel>
          <input value={r.feature} onChange={(e) => set("feature", e.target.value)} placeholder="the invoices API" className="h-9 rounded-lg border border-line bg-panel px-2.5 text-[13px] text-fg outline-none placeholder:text-muted focus:border-violet" /></label>
        {field("summary", "Summary", "In one paragraph: the bug and its impact.", 3)}
        {field("steps", "Steps to reproduce", "1. Log in as attacker (account B)\n2. ...", 5)}
        {field("impact", "Impact", "What an attacker gains, at what scale.", 3)}
        {field("remediation", "Remediation", "The concrete fix (e.g. object-level authorization).", 2)}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <SectionLabel>Markdown preview</SectionLabel>
          <Badge tone={SEV_TONE[r.severity]}>{r.severity}</Badge>
          <Button size="sm" variant="primary" icon={copied ? Check : ClipboardCopy} onClick={() => { copyText(md); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="ml-auto">{copied ? "Copied" : "Copy markdown"}</Button>
        </div>
        <pre className="min-h-[360px] flex-1 overflow-auto rounded-xl border border-line bg-panel p-4 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-fg">{md}</pre>
        <p className="text-[11.5px] text-muted">Paste straight into HackerOne / Bugcrowd / Immunefi. Draft auto-saves in this browser.</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ targets / programs

const STATUS = ["Recon", "Testing", "Reported", "Triaged", "Resolved", "Paid", "N/A"] as const;
const ST_TONE: Record<string, Tone> = { Recon: "neutral", Testing: "violet", Reported: "amber", Triaged: "amber", Resolved: "green", Paid: "green", "N/A": "neutral" };
interface Program { id: string; name: string; platform: string; scope: string; status: string; note: string; updated: string }

function Targets() {
  const [list, setList] = useState<Program[]>(() => load<Program[]>("mantis.programs", []));
  const persist = (l: Program[]) => { setList(l); save("mantis.programs", l); };
  const add = () => persist([{ id: uid(), name: "New program", platform: "HackerOne", scope: "", status: "Recon", note: "", updated: todayISO() }, ...list]);
  const upd = (id: string, patch: Partial<Program>) => persist(list.map((p) => (p.id === id ? { ...p, ...patch, updated: todayISO() } : p)));
  const del = (id: string) => persist(list.filter((p) => p.id !== id));

  const counts = STATUS.map((s) => [s, list.filter((p) => p.status === s).length] as const).filter(([, n]) => n > 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <p className="text-[13px] text-fg2">Track the programs you're hunting, from recon to paid.</p>
        <div className="ml-auto flex flex-wrap gap-1.5">{counts.map(([s, n]) => <Badge key={s} tone={ST_TONE[s]}>{s} {n}</Badge>)}</div>
        <Button size="sm" variant="primary" icon={Plus} onClick={add}>Add program</Button>
      </div>
      {list.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-10 text-center">
          <Target size={22} className="text-muted" />
          <p className="text-[14px] font-medium text-chalk">No programs yet</p>
          <p className="max-w-sm text-[12.5px] text-fg2">Add the DoD VDP, MercadoLibre, Immunefi programs… and track submissions and Signal.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((p) => (
            <Card key={p.id} className="flex flex-col gap-2 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <input value={p.name} onChange={(e) => upd(p.id, { name: e.target.value })} className="min-w-[140px] flex-1 bg-transparent text-[14px] font-semibold text-chalk outline-none" />
                <input value={p.platform} onChange={(e) => upd(p.id, { platform: e.target.value })} className="w-28 rounded-md border border-line bg-panel px-2 py-1 text-[12px] text-fg2 outline-none focus:border-violet" />
                <select value={p.status} onChange={(e) => upd(p.id, { status: e.target.value })} className={`rounded-md border border-line bg-panel px-2 py-1 text-[12px] outline-none`}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>
                <Badge tone={ST_TONE[p.status]}>{p.status}</Badge>
                <button onClick={() => del(p.id)} className="rounded-md p-1.5 text-muted hover:bg-red/10 hover:text-red"><Trash2 size={14} /></button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input value={p.scope} onChange={(e) => upd(p.id, { scope: e.target.value })} placeholder="scope: *.target.com" className="rounded-md border border-line bg-panel px-2 py-1.5 font-mono text-[12px] text-fg2 outline-none placeholder:text-muted focus:border-violet" />
                <input value={p.note} onChange={(e) => upd(p.id, { note: e.target.value })} placeholder="note: 2 reports, Signal 1.2…" className="rounded-md border border-line bg-panel px-2 py-1.5 text-[12px] text-fg2 outline-none placeholder:text-muted focus:border-violet" />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
