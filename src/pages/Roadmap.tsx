import { ArrowLeft, Check, Plus, Route, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Card, Modal, Progress, SectionLabel } from "../components/ui";
import { progressOf, roadmaps, uid, type Roadmap } from "../lib/store";

/** Roadmaps tab: keep several roadmaps as clickable cards; open one to tick off your progress. */
export default function Roadmaps() {
  const [list, setList] = useState<Roadmap[]>(() => roadmaps.all());
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const persist = (next: Roadmap[]) => {
    setList(next);
    roadmaps.save(next);
  };
  const update = (r: Roadmap) => persist(list.map((x) => (x.id === r.id ? r : x)));

  const open = list.find((r) => r.id === openId) ?? null;
  if (open) return <Detail roadmap={open} onBack={() => setOpenId(null)} onChange={update} />;

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-7 px-4 py-10 md:px-12 md:py-14">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] font-bold tracking-[-0.4px] text-fg">Roadmaps</h1>
          <p className="max-w-[560px] text-[14px] leading-relaxed text-fg2">
            Break a goal into steps and tick them off. Each roadmap tracks its own completion.
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
          New roadmap
        </Button>
      </div>

      {list.length === 0 ? (
        <Empty onCreate={() => setCreating(true)} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => {
            const pct = Math.round(progressOf(r) * 100);
            const done = r.items.filter((i) => i.done).length;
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
                      {done}/{r.items.length} done
                    </span>
                    <span className="font-semibold text-fg2">{pct}%</span>
                  </div>
                  <Progress value={r.items.length ? progressOf(r) : 0} tone="bg-green" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {creating && (
        <CreateModal
          onClose={() => setCreating(false)}
          onCreate={(r) => {
            persist([r, ...list]);
            setCreating(false);
            setOpenId(r.id);
          }}
        />
      )}
    </div>
  );
}

function Detail({ roadmap, onBack, onChange }: { roadmap: Roadmap; onBack: () => void; onChange: (r: Roadmap) => void }) {
  const [adding, setAdding] = useState("");
  const pct = progressOf(roadmap);
  const done = roadmap.items.filter((i) => i.done).length;

  const toggle = (id: string) =>
    onChange({ ...roadmap, items: roadmap.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) });
  const remove = (id: string) => onChange({ ...roadmap, items: roadmap.items.filter((i) => i.id !== id) });
  const add = () => {
    const text = adding.trim();
    if (!text) return;
    onChange({ ...roadmap, items: [...roadmap.items, { id: uid(), text, done: false }] });
    setAdding("");
  };

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 py-8 md:px-10 md:py-10">
      <button onClick={onBack} className="flex items-center gap-1.5 self-start text-[13px] text-fg2 transition hover:text-fg">
        <ArrowLeft size={15} /> All roadmaps
      </button>

      <div className="flex flex-col gap-3">
        <h1 className="text-[24px] font-bold tracking-[-0.4px] text-fg">{roadmap.title}</h1>
        {roadmap.description && <p className="text-[14px] leading-relaxed text-fg2">{roadmap.description}</p>}
        {/* top progress bar marking the percentage of the roadmap done */}
        <div className="flex items-center gap-3">
          <Progress value={pct} tone="bg-green" className="h-2 flex-1" />
          <span className="w-24 shrink-0 text-right text-[13px] font-semibold text-fg">
            {Math.round(pct * 100)}% · {done}/{roadmap.items.length}
          </span>
        </div>
      </div>

      <Card className="flex flex-col divide-y divide-line">
        {roadmap.items.length === 0 && <div className="px-4 py-6 text-center text-[13px] text-muted">No steps yet. Add the first below.</div>}
        {roadmap.items.map((it) => (
          <div key={it.id} className="group flex items-center gap-3 px-4 py-2.5">
            <button
              onClick={() => toggle(it.id)}
              aria-pressed={it.done}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                it.done ? "border-green bg-green text-fg" : "border-line bg-elevated text-transparent hover:border-green/60"
              }`}
            >
              <Check size={13} strokeWidth={3} />
            </button>
            <span className={`flex-1 text-[14px] ${it.done ? "text-muted line-through" : "text-fg"}`}>{it.text}</span>
            <button
              onClick={() => remove(it.id)}
              className="shrink-0 text-muted opacity-0 transition hover:text-red group-hover:opacity-100"
              aria-label="Remove step"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </Card>

      <div className="flex gap-2">
        <input
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Add a step…"
          className="h-9 flex-1 rounded-lg border border-line bg-elevated px-3 text-[13px] text-fg outline-none placeholder:text-muted focus:border-violet/60"
        />
        <Button icon={Plus} onClick={add} disabled={!adding.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}

function CreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (r: Roadmap) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState("");

  const items = useMemo(
    () => steps.split("\n").map((s) => s.trim()).filter(Boolean).map((text) => ({ id: uid(), text, done: false })),
    [steps],
  );

  const create = () => {
    if (!title.trim()) return;
    onCreate({ id: uid(), title: title.trim(), description: description.trim(), items, createdAt: new Date().toISOString() });
  };

  return (
    <Modal onClose={onClose} label="New roadmap" width="max-w-[520px]">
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
        <div className="flex flex-col gap-1.5">
          <textarea
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            placeholder={"Steps — one per line\nPaste a whole list here"}
            rows={7}
            className="resize-none rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] leading-relaxed text-fg outline-none placeholder:text-muted focus:border-violet/60"
          />
          <span className="text-[11.5px] text-muted">{items.length} step{items.length === 1 ? "" : "s"} · you can add more later</span>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={create} disabled={!title.trim()}>
            Create
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Empty({ onCreate }: { onCreate: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <Route size={30} className="text-faint" />
      <div className="flex flex-col gap-1">
        <div className="font-semibold text-fg">No roadmaps yet</div>
        <div className="max-w-[360px] text-[13px] text-fg2">Create one to lay out the steps toward a goal and track how far you are.</div>
      </div>
      <Button variant="primary" icon={Plus} onClick={onCreate}>
        New roadmap
      </Button>
    </Card>
  );
}
