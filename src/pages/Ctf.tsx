import { ArrowLeft, Check, ChevronDown, ChevronRight, Clock, Eye, EyeOff, Flag, FlaskConical, HelpCircle, Lightbulb, Play, Send, Shield, Terminal, Trophy } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, Button, Markdown, SectionLabel, type Tone } from "../components/ui";
import type { Lab, Level } from "../ctf/types";
import { LABS, labById, labProgress, revealHint, runRequest, setMode, submitFlag, type RunResult } from "../ctf/engine";
import { markActivity } from "../lib/kv";

const LEVEL_TONE: Record<Level, Tone> = { Easy: "green", Medium: "amber", Hard: "red", Insane: "violet" };

export default function Ctf() {
  const [openId, setOpenId] = useState<string | null>(null);
  const lab = openId ? labById(openId) : null;
  if (lab) return <LabView lab={lab} onBack={() => setOpenId(null)} />;
  return <Library onOpen={setOpenId} />;
}

function Library({ onOpen }: { onOpen: (id: string) => void }) {
  const [tick, setTick] = useState(0);
  void tick;
  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-7 px-4 py-9 md:px-10 md:py-12">
      <div className="chalk flex flex-col gap-3 p-6 shadow-ui md:p-8">
        <div className="flex items-center gap-2"><FlaskConical size={18} className="text-violet-soft" /><SectionLabel>Capture the flag</SectionLabel></div>
        <h1 className="text-[27px] font-bold tracking-[-0.5px] text-chalk md:text-[31px]">Hands-on labs — attack a target, capture the flags.</h1>
        <p className="max-w-[640px] text-[14.5px] leading-relaxed text-fg2">
          Each lab is a real, emulated app running in your browser. Read the case brief, choose <b className="text-chalk">blackbox</b> (no help)
          or <b className="text-chalk">whitebox</b> (source + credentials), then hit the endpoints from the built-in console. Flags only appear when
          the exploit actually works.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LABS.map((lab) => {
          const p = labProgress(lab.id);
          const solved = lab.flags.filter((f) => p.solved[f.id]).length;
          const pts = lab.flags.reduce((n, f) => n + f.points, 0);
          return (
            <button key={lab.id} onClick={() => onOpen(lab.id)} onMouseEnter={() => setTick((t) => t + 1)}
              className="group chalk flex flex-col gap-3 p-4 text-left shadow-ui transition hover:border-chalk/90 hover:bg-chalk/[0.06]">
              <div className="flex items-center gap-2">
                <Badge tone={LEVEL_TONE[lab.level]}>{lab.level}</Badge>
                {solved === lab.flags.length ? <Badge tone="green"><Check size={11} /> cleared</Badge> : solved > 0 ? <Badge tone="violet">{solved}/{lab.flags.length}</Badge> : null}
                <span className="ml-auto flex items-center gap-1 text-[11px] text-muted"><Trophy size={12} /> {pts}</span>
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-chalk">{lab.title}</h3>
                <p className="mt-0.5 text-[11.5px] text-muted">{lab.company}</p>
              </div>
              <p className="line-clamp-2 text-[12.5px] leading-snug text-fg2">{lab.blurb}</p>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                {lab.categories.map((c) => <Badge key={c}>{c}</Badge>)}
                <span className="ml-auto flex items-center gap-1 text-[11px] text-muted"><Clock size={11} /> {lab.estMinutes}m</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LabView({ lab, onBack }: { lab: Lab; onBack: () => void }) {
  const [p, setP] = useState(() => labProgress(lab.id));
  const refresh = () => setP(labProgress(lab.id));
  const mode = p.mode;
  const changeMode = (m: "blackbox" | "whitebox") => { setMode(lab.id, m); refresh(); };
  const solvedCount = lab.flags.filter((f) => p.solved[f.id]).length;
  const cleared = solvedCount === lab.flags.length;
  const [pane, setPane] = useState<"brief" | "console">("brief");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-panel px-4 py-3 shadow-ui lg:px-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] text-fg2 hover:text-fg"><ArrowLeft size={15} /> Labs</button>
        <div className="h-4 w-px bg-line" />
        <span className="text-[14px] font-semibold text-chalk">{lab.title}</span>
        <Badge tone={LEVEL_TONE[lab.level]}>{lab.level}</Badge>
        <span className="text-[12px] text-muted">{lab.company}</span>
        <div className="ml-auto flex items-center gap-2">
          <div className="inline-flex gap-0.5 rounded-lg bg-elevated p-[3px]">
            {(["blackbox", "whitebox"] as const).map((m) => (
              <button key={m} onClick={() => changeMode(m)} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium capitalize transition ${mode === m ? "bg-violet text-fg shadow-ui" : "text-fg2 hover:text-fg"}`}>
                {m === "blackbox" ? <EyeOff size={13} /> : <Eye size={13} />}{m}
              </button>
            ))}
          </div>
          {cleared ? <Badge tone="green"><Trophy size={12} /> cleared</Badge> : <Badge tone="violet">{solvedCount}/{lab.flags.length} flags</Badge>}
        </div>
      </div>

      {/* mobile-only pane switch */}
      <div className="flex gap-0.5 border-b border-line bg-panel p-1 lg:hidden">
        {([["brief", "Briefing"], ["console", "Console"]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setPane(k)} className={`flex-1 rounded-md py-1.5 text-[12.5px] font-medium transition ${pane === k ? "bg-violet text-fg shadow-ui" : "text-fg2"}`}>{label}</button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className={`${pane === "console" ? "hidden" : "flex"} flex-col gap-5 overflow-y-auto border-line p-5 lg:flex lg:border-r lg:p-6`}>
          <section className="md text-[14px] leading-relaxed text-fg"><Markdown text={lab.briefing} /></section>
          {mode === "whitebox" && (
            <div className="chalk-soft flex flex-col gap-2 p-4">
              <div className="flex items-center gap-1.5"><Shield size={14} className="text-violet-soft" /><SectionLabel>Whitebox intel</SectionLabel></div>
              {lab.whitebox.credentials && <p className="font-mono text-[12.5px] text-violet-soft">{lab.whitebox.credentials}</p>}
              <div className="md text-[13px] text-fg2"><Markdown text={lab.whitebox.source} /></div>
            </div>
          )}
          <div className="flex flex-col gap-3">
            <SectionLabel>Flags</SectionLabel>
            {lab.flags.map((f) => <FlagRow key={f.id} labId={lab.id} flag={f} solved={!!p.solved[f.id]} hints={p.hints[f.id] || 0} onChange={refresh} />)}
          </div>
          {solvedCount > 0 && <WriteupBox lab={lab} />}
        </div>
        <Console lab={lab} className={`${pane === "brief" ? "hidden" : "flex"} lg:flex`} />
      </div>
    </div>
  );
}

function FlagRow({ labId, flag, solved, hints, onChange }: { labId: string; flag: Lab["flags"][number]; solved: boolean; hints: number; onChange: () => void }) {
  const [val, setVal] = useState("");
  const [err, setErr] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await submitFlag(labId, val);
    if (r.ok) { markActivity(3); setErr(false); onChange(); }
    else setErr(true);
  };
  return (
    <div className={`chalk-soft flex flex-col gap-2.5 p-3.5 ${solved ? "border-green/50" : ""}`}>
      <div className="flex items-center gap-2">
        <span className={`flex h-6 w-6 items-center justify-center rounded-md ${solved ? "bg-green/18 text-green" : "bg-elevated text-muted"}`}>{solved ? <Check size={14} /> : <Flag size={13} />}</span>
        <span className="flex-1 text-[13.5px] font-semibold text-chalk">{flag.title}</span>
        <Badge tone={solved ? "green" : "neutral"}>{flag.points} pts</Badge>
      </div>
      {solved ? (
        <p className="text-[12px] text-green">Captured. Nice.</p>
      ) : (
        <form onSubmit={submit} className="flex gap-2">
          <input value={val} onChange={(e) => { setVal(e.target.value); setErr(false); }} placeholder="HACKFY{...}" className="h-9 flex-1 rounded-lg border border-line bg-canvas px-2.5 font-mono text-[12.5px] text-fg outline-none focus:border-violet" />
          <Button type="submit" variant="primary" size="sm" disabled={!val.trim()}>Submit</Button>
        </form>
      )}
      {err && <p className="text-[11.5px] text-red">Not the flag for this one. Keep at it.</p>}
      {!solved && (
        <div className="flex flex-col gap-1">
          {flag.hints.slice(0, hints).map((h, i) => <p key={i} className="rounded-md bg-elevated/60 px-2 py-1 text-[11.5px] text-fg2">💡 {h}</p>)}
          {hints < flag.hints.length && (
            <button onClick={() => { revealHint(labId, flag.id); onChange(); }} className="flex w-fit items-center gap-1 text-[11.5px] font-medium text-amber hover:underline">
              <Lightbulb size={12} /> Reveal hint ({hints}/{flag.hints.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function WriteupBox({ lab }: { lab: Lab }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="chalk-soft flex flex-col overflow-hidden">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 px-4 py-3 text-left">
        <Trophy size={14} className="text-amber" /><span className="flex-1 text-[13px] font-semibold text-chalk">Writeup (solution)</span>
        <ChevronRight size={15} className={`text-muted transition ${open ? "rotate-90" : ""}`} />
      </button>
      {open && <div className="md border-t border-line px-4 py-4 text-[13.5px] leading-relaxed text-fg"><Markdown text={lab.writeup} /></div>}
    </div>
  );
}

interface HistItem { method: string; url: string; status: number; ms: number; }

function ConsoleHelp() {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem("mantis.ctf.help") !== "0"; } catch { return true; } });
  const toggle = () => { setOpen((o) => { const n = !o; try { localStorage.setItem("mantis.ctf.help", n ? "1" : "0"); } catch { /* ignore */ } return n; }); };
  return (
    <div className="border-b border-line bg-panel/60">
      <button onClick={toggle} className="flex w-full items-center gap-2 px-4 py-2 text-left text-[12px] font-medium text-fg2 hover:text-fg">
        <HelpCircle size={13} className="text-violet-soft" />
        How the console works
        <ChevronDown size={14} className={`ml-auto transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ol className="flex list-decimal flex-col gap-1.5 px-4 pb-3 pl-8 text-[12px] leading-relaxed text-fg2 marker:text-muted">
          <li>Pick a <b className="text-chalk">method</b> + <b className="text-chalk">path</b>, fill headers/body, hit <b className="text-chalk">Send</b>. Tap an <b className="text-chalk">endpoint chip</b> to load one.</li>
          <li>Log in: tap <b className="text-chalk">Prefill login</b> → <b className="text-chalk">Send</b>. The response returns a <code className="text-violet-soft">token</code>.</li>
          <li>Tap <b className="text-chalk">Attach token</b> — it adds <code className="text-violet-soft">Authorization: Bearer …</code> to every request.</li>
          <li>Now poke the other endpoints. A flag appears in the response body only when an exploit actually lands.</li>
          <li>Copy the <code className="text-gold">HACKFY{"{…}"}</code> and submit it under its flag. Stuck? <b className="text-amber">Reveal a hint</b> — they build from a nudge to the exact steps.</li>
        </ol>
      )}
    </div>
  );
}

function Console({ lab, className = "" }: { lab: Lab; className?: string }) {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState(lab.surface[0]?.split(" ")[1] || "/");
  const [headers, setHeaders] = useState("Content-Type: application/json");
  const [body, setBody] = useState("");
  const [res, setRes] = useState<RunResult | null>(null);
  const [hist, setHist] = useState<HistItem[]>([]);
  const tokenRef = useRef<string>("");

  const send = () => {
    const r = runRequest(lab, { method, url, headers, body });
    setRes(r);
    setHist((h) => [{ method, url, status: r.status, ms: r.ms }, ...h].slice(0, 12));
    // convenience: if a response hands back a token, remember it for the "attach token" button
    const b = r.body as Record<string, unknown> | undefined;
    if (b && typeof b.token === "string") tokenRef.current = b.token;
  };
  const prefillLogin = () => {
    const ep = lab.surface.find((s) => /login/i.test(s));
    if (ep) { setMethod("POST"); setUrl(ep.split(" ")[1]); }
    const creds = lab.whitebox.credentials?.split("·")[0]?.split("/").map((x) => x.trim());
    if (creds && creds.length >= 2 && lab.id !== "dataquery") setBody(JSON.stringify({ email: creds[0], password: creds[1] }, null, 2));
  };
  const attachToken = () => {
    if (!tokenRef.current) return;
    const lines = headers.split("\n").filter((l) => !/^authorization:/i.test(l.trim()));
    lines.push(`Authorization: Bearer ${tokenRef.current}`);
    setHeaders(lines.join("\n"));
  };

  const pretty = res ? (typeof res.body === "object" ? JSON.stringify(res.body, null, 2) : String(res.body)) : "";
  const statusTone = res ? (res.status < 300 ? "text-green" : res.status < 400 ? "text-amber" : "text-red") : "";

  return (
    <div className={`min-h-0 flex-col overflow-y-auto bg-canvas ${className}`}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <Terminal size={15} className="text-violet-soft" />
        <span className="text-[12.5px] font-semibold text-chalk">Request console</span>
        <span className="hidden text-[11px] text-muted sm:inline">— {lab.company}</span>
        <div className="ml-auto flex gap-1.5">
          <Button size="sm" variant="ghost" icon={Play} onClick={prefillLogin}>Prefill login</Button>
          <Button size="sm" variant="ghost" onClick={attachToken} disabled={!tokenRef.current}>Attach token</Button>
        </div>
      </div>
      <ConsoleHelp />

      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          <SectionLabel>Endpoints</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {lab.surface.map((s) => {
              const [m, u] = s.split(" ");
              return <button key={s} onClick={() => { setMethod(m); setUrl(u); }} className="rounded-md border border-line bg-panel px-2 py-1 font-mono text-[11px] text-fg2 hover:border-violet hover:text-fg">{s}</button>;
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="h-9 rounded-lg border border-line bg-panel px-2 text-[12.5px] font-semibold text-fg outline-none">
            {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => <option key={m}>{m}</option>)}
          </select>
          <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="/api/..." className="h-9 flex-1 rounded-lg border border-line bg-panel px-3 font-mono text-[12.5px] text-fg outline-none focus:border-violet" />
          <Button variant="primary" icon={Send} onClick={send}>Send</Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <SectionLabel>Headers</SectionLabel>
            <textarea value={headers} onChange={(e) => setHeaders(e.target.value)} spellCheck={false} rows={4} className="resize-none rounded-lg border border-line bg-panel p-2.5 font-mono text-[12px] text-fg outline-none focus:border-violet" />
          </label>
          <label className="flex flex-col gap-1">
            <SectionLabel>Body</SectionLabel>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} rows={4} placeholder='{"key":"value"}' className="resize-none rounded-lg border border-line bg-panel p-2.5 font-mono text-[12px] text-fg outline-none placeholder:text-muted focus:border-violet" />
          </label>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <SectionLabel>Response</SectionLabel>
            {res && <span className={`font-mono text-[12px] font-semibold ${statusTone}`}>{res.status}</span>}
            {res && <span className="text-[11px] text-muted">{res.ms} ms</span>}
          </div>
          <pre className="min-h-[120px] overflow-x-auto rounded-lg border border-line bg-panel p-3 font-mono text-[12px] leading-relaxed text-fg">{pretty || <span className="text-muted">Send a request to see the response. Tip: start with Prefill login.</span>}</pre>
        </div>

        {hist.length > 0 && (
          <div className="flex flex-col gap-1">
            <SectionLabel>History</SectionLabel>
            <div className="flex flex-col gap-0.5">
              {hist.map((h, i) => (
                <div key={i} className="flex items-center gap-2 rounded-md px-2 py-1 font-mono text-[11px] text-fg2 hover:bg-panel">
                  <span className="w-12 font-semibold text-violet-soft">{h.method}</span>
                  <span className="flex-1 truncate">{h.url}</span>
                  <span className={h.status < 300 ? "text-green" : h.status < 400 ? "text-amber" : "text-red"}>{h.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
