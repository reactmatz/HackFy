import { ArrowLeft, Check, ChevronDown, FileUp, Pencil, Plus, Route, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Card, Markdown, Modal, Progress, SectionLabel } from "../components/ui";
import { parseMarkdownRoadmap, progressOf, roadmaps, uid, type Module, type Roadmap } from "../lib/store";

/** Roadmaps tab: readable, module-based roadmaps. Tick a module to advance the progress bar. */
export default function Roadmaps() {
  const [list, setList] = useState<Roadmap[]>(() => roadmaps.all());
  const [openId, setOpenId] = useState<string | null>(null);
  const [modal, setModal] = useState<null | "new" | "import">(null);

  const persist = (next: Roadmap[]) => {
    setList(next);
    roadmaps.save(next);
  };
  const update = (r: Roadmap) => persist(list.map((x) => (x.id === r.id ? r : x)));
  const remove = (id: string) => {
    persist(list.filter((r) => r.id !== id));
    if (openId === id) setOpenId(null);
  };
  const create = (r: Roadmap) => {
    persist([r, ...list]);
    setModal(null);
    setOpenId(r.id);
  };

  const open = list.find((r) => r.id === openId) ?? null;
  if (open) return <Detail roadmap={open} onBack={() => setOpenId(null)} onChange={update} onDelete={() => remove(open.id)} />;

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-7 px-4 py-10 md:px-12 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] font-bold tracking-[-0.4px] text-fg">Roadmaps</h1>
          <p className="max-w-[560px] text-[14px] leading-relaxed text-fg2">
            Readable roadmaps you work through module by module. Import one written in Markdown, or build your own.
          </p>
        </div>
        <div className="flex gap-2">
          <Button icon={FileUp} onClick={() => setModal("import")}>
            Import Markdown
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => setModal("new")}>
            New roadmap
          </Button>
        </div>
      </div>

      {list.length === 0 ? (
        <Empty onImport={() => setModal("import")} onCreate={() => setModal("new")} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => {
            const pct = Math.round(progressOf(r) * 100);
            const done = r.modules.filter((m) => m.done).length;
            return (
              <button
                key={r.id}
                onClick={() => setOpenId(r.id)}
                className="group flex flex-col gap-3 rounded-xl border border-line bg-panel p-4 text-left transition hover:border-violet/50 hover:bg-elevated"
              >
                <div className="flex items-start gap-2.5">
                  <Route size={16} className="mt-0.5 shrink-0 text-violet-soft" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-fg">{r.title}</div>
                    {r.description && <div className="mt-0.5 line-clamp-2 text-[12.5px] text-fg2">{r.description}</div>}
                  </div>
                </div>
                <div className="mt-auto flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11.5px] text-muted">
                    <span>
                      {done}/{r.modules.length} module{r.modules.length === 1 ? "" : "s"}
                    </span>
                    <span className="font-semibold text-fg2">{pct}%</span>
                  </div>
                  <Progress value={r.modules.length ? progressOf(r) : 0} tone="bg-green" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {modal === "new" && <CreateModal onClose={() => setModal(null)} onCreate={create} />}
      {modal === "import" && <ImportModal onClose={() => setModal(null)} onCreate={create} />}
    </div>
  );
}

function Detail({
  roadmap,
  onBack,
  onChange,
  onDelete,
}: {
  roadmap: Roadmap;
  onBack: () => void;
  onChange: (r: Roadmap) => void;
  onDelete: () => void;
}) {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Module | null>(null);
  const pct = progressOf(roadmap);
  const done = roadmap.modules.filter((m) => m.done).length;

  const toggleOpen = (id: string) =>
    setOpenIds((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const toggleDone = (id: string) =>
    onChange({ ...roadmap, modules: roadmap.modules.map((m) => (m.id === id ? { ...m, done: !m.done } : m)) });
  const saveModule = (mod: Module) => {
    const exists = roadmap.modules.some((m) => m.id === mod.id);
    onChange({ ...roadmap, modules: exists ? roadmap.modules.map((m) => (m.id === mod.id ? mod : m)) : [...roadmap.modules, mod] });
    setEditing(null);
  };
  const removeModule = (id: string) => onChange({ ...roadmap, modules: roadmap.modules.filter((m) => m.id !== id) });

  return (
    <div className="mx-auto flex max-w-[800px] flex-col gap-6 px-4 py-8 md:px-10 md:py-10">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] text-fg2 transition hover:text-fg">
          <ArrowLeft size={15} /> All roadmaps
        </button>
        <button onClick={onDelete} className="flex items-center gap-1.5 text-[12.5px] text-muted transition hover:text-red">
          <Trash2 size={14} /> Delete
        </button>
      </div>

      <div className="flex flex-col gap-3">
        <h1 className="text-[24px] font-bold tracking-[-0.4px] text-fg">{roadmap.title}</h1>
        {roadmap.description && <p className="text-[14px] leading-relaxed text-fg2">{roadmap.description}</p>}
        {/* top progress bar marking the percentage of modules completed */}
        <div className="flex items-center gap-3">
          <Progress value={pct} tone="bg-green" className="h-2 flex-1" />
          <span className="w-28 shrink-0 text-right text-[13px] font-semibold text-fg">
            {Math.round(pct * 100)}% · {done}/{roadmap.modules.length}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {roadmap.modules.length === 0 && (
          <Card className="px-4 py-6 text-center text-[13px] text-muted">No modules yet. Add one below.</Card>
        )}
        {roadmap.modules.map((m, idx) => {
          const expanded = openIds.has(m.id);
          return (
            <Card key={m.id} className={`overflow-hidden transition ${m.done ? "border-green/30" : ""}`}>
              <div className="group flex items-center gap-3 px-3 py-2.5">
                <button
                  onClick={() => toggleDone(m.id)}
                  aria-pressed={m.done}
                  aria-label={m.done ? "Mark module incomplete" : "Mark module complete"}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                    m.done ? "border-green bg-green text-fg" : "border-line bg-elevated text-transparent hover:border-green/60"
                  }`}
                >
                  <Check size={13} strokeWidth={3} />
                </button>
                <button onClick={() => toggleOpen(m.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <span className="shrink-0 text-[12px] font-semibold text-muted">{String(idx + 1).padStart(2, "0")}</span>
                  <span className={`min-w-0 flex-1 truncate text-[14.5px] font-semibold ${m.done ? "text-fg2" : "text-fg"}`}>{m.title}</span>
                  <ChevronDown size={16} className={`shrink-0 text-muted transition ${expanded ? "rotate-180" : ""}`} />
                </button>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                  <button onClick={() => setEditing(m)} className="rounded p-1 text-muted hover:text-fg" aria-label="Edit module">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => removeModule(m.id)} className="rounded p-1 text-muted hover:text-red" aria-label="Delete module">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              {expanded && (
                <div className="border-t border-line px-4 py-3.5 text-[13.5px] text-fg">
                  {m.body.trim() ? <Markdown text={m.body} /> : <span className="text-muted">This module has no content yet.</span>}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Button variant="secondary" icon={Plus} className="self-start" onClick={() => setEditing({ id: uid(), title: "", body: "", done: false })}>
        Add module
      </Button>

      {editing && (
        <ModuleEditor
          module={editing}
          onClose={() => setEditing(null)}
          onSave={saveModule}
          onDelete={roadmap.modules.some((m) => m.id === editing.id) ? () => { removeModule(editing.id); setEditing(null); } : undefined}
        />
      )}
    </div>
  );
}

function ModuleEditor({ module, onClose, onSave, onDelete }: { module: Module; onClose: () => void; onSave: (m: Module) => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(module.title);
  const [body, setBody] = useState(module.body);
  const [preview, setPreview] = useState(false);

  return (
    <Modal onClose={onClose} label="Edit module" width="max-w-[640px]">
      <div className="flex max-h-[82vh] flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <SectionLabel>Module</SectionLabel>
          <button onClick={() => setPreview((p) => !p)} className="text-[12px] font-medium text-fg2 transition hover:text-fg">
            {preview ? "Edit" : "Preview"}
          </button>
        </div>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Module title"
          className="h-10 rounded-lg border border-line bg-elevated px-3 text-[15px] font-semibold text-fg outline-none placeholder:text-muted focus:border-violet/60"
        />
        {preview ? (
          <div className="min-h-[220px] overflow-y-auto rounded-lg border border-line bg-elevated px-3.5 py-3 text-[13.5px] text-fg">
            {body.trim() ? <Markdown text={body} /> : <span className="text-muted">Nothing to preview.</span>}
          </div>
        ) : (
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Module content — Markdown supported."
            rows={12}
            className="resize-none rounded-lg border border-line bg-elevated px-3.5 py-3 text-[13.5px] leading-relaxed text-fg outline-none placeholder:text-muted focus:border-violet/60"
          />
        )}
        <div className="flex items-center justify-between">
          {onDelete ? (
            <Button variant="danger" icon={Trash2} onClick={onDelete}>
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => title.trim() && onSave({ ...module, title: title.trim(), body })} disabled={!title.trim()}>
              Save
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function CreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (r: Roadmap) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  return (
    <Modal onClose={onClose} label="New roadmap" width="max-w-[480px]">
      <div className="flex flex-col gap-4 p-5">
        <SectionLabel>New roadmap</SectionLabel>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="h-10 rounded-lg border border-line bg-elevated px-3 text-[14px] font-medium text-fg outline-none placeholder:text-muted focus:border-violet/60"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description (optional)"
          className="h-9 rounded-lg border border-line bg-elevated px-3 text-[13px] text-fg outline-none placeholder:text-muted focus:border-violet/60"
        />
        <p className="text-[12px] text-muted">You'll add modules inside the roadmap.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!title.trim()}
            onClick={() => onCreate({ id: uid(), title: title.trim(), description: description.trim(), modules: [], createdAt: new Date().toISOString() })}
          >
            Create
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ImportModal({ onClose, onCreate }: { onClose: () => void; onCreate: (r: Roadmap) => void }) {
  const [md, setMd] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const parsed = md.trim() ? parseMarkdownRoadmap(md) : null;

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setMd(await file.text());
  };

  return (
    <Modal onClose={onClose} label="Import a Markdown roadmap" width="max-w-[640px]">
      <div className="flex max-h-[84vh] flex-col gap-3 p-5">
        <SectionLabel>Import Markdown</SectionLabel>
        <p className="text-[12.5px] leading-relaxed text-fg2">
          Paste a roadmap written in Markdown — the <code className="rounded bg-canvas px-1 py-0.5 text-[0.9em]">#</code> title becomes the roadmap, each{" "}
          <code className="rounded bg-canvas px-1 py-0.5 text-[0.9em]">##</code> section becomes a module you can read and tick off.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
        <Button variant="secondary" icon={Upload} className="self-start" onClick={() => fileRef.current?.click()}>
          Upload a .md file
        </Button>
        <textarea
          value={md}
          onChange={(e) => setMd(e.target.value)}
          placeholder={"# My Roadmap\n\n## Module 1\n\nWhat this module covers…\n\n## Module 2\n\n…"}
          rows={12}
          className="resize-none rounded-lg border border-line bg-elevated px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-fg outline-none placeholder:text-muted focus:border-violet/60"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] text-muted">
            {parsed ? `“${parsed.title}” · ${parsed.modules.length} module${parsed.modules.length === 1 ? "" : "s"}` : "Nothing to import yet"}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!parsed || parsed.modules.length === 0}
              onClick={() =>
                parsed &&
                onCreate({ id: uid(), title: parsed.title, description: parsed.description, modules: parsed.modules, createdAt: new Date().toISOString() })
              }
            >
              Import
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Empty({ onImport, onCreate }: { onImport: () => void; onCreate: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <Route size={30} className="text-faint" />
      <div className="flex flex-col gap-1">
        <div className="font-semibold text-fg">No roadmaps yet</div>
        <div className="max-w-[380px] text-[13px] text-fg2">Import a Markdown roadmap you already have, or start a new one and add modules.</div>
      </div>
      <div className="flex gap-2">
        <Button icon={FileUp} onClick={onImport}>
          Import Markdown
        </Button>
        <Button variant="primary" icon={Plus} onClick={onCreate}>
          New roadmap
        </Button>
      </div>
    </Card>
  );
}
