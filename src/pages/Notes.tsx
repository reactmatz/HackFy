import { Plus, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Card, Markdown, Modal, SectionLabel } from "../components/ui";
import { notes, uid, type Note } from "../lib/store";

/** Notes tab: free-form title + body notes, shown as cards. Body supports Markdown. */
export default function Notes() {
  const [list, setList] = useState<Note[]>(() => notes.all());
  const [editing, setEditing] = useState<Note | null>(null);

  const persist = (next: Note[]) => {
    setList(next);
    notes.save(next);
  };

  const saveNote = (n: Note) => {
    const exists = list.some((x) => x.id === n.id);
    persist(exists ? list.map((x) => (x.id === n.id ? n : x)) : [n, ...list]);
    setEditing(null);
  };
  const remove = (id: string) => persist(list.filter((n) => n.id !== id));
  const newNote = (): Note => ({ id: uid(), title: "", body: "", updatedAt: new Date().toISOString() });

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-7 px-4 py-10 md:px-12 md:py-14">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] font-bold tracking-[-0.4px] text-fg">Notes</h1>
          <p className="max-w-[560px] text-[14px] leading-relaxed text-fg2">
            Jot down anything — a title and body. Markdown works. Notes show up as cards.
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setEditing(newNote())}>
          New note
        </Button>
      </div>

      {list.length === 0 ? (
        <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center">
          <StickyNote size={30} className="text-faint" />
          <div className="flex flex-col gap-1">
            <div className="font-semibold text-fg">No notes yet</div>
            <div className="max-w-[360px] text-[13px] text-fg2">Write your first note — it'll appear here as a card.</div>
          </div>
          <Button variant="primary" icon={Plus} onClick={() => setEditing(newNote())}>
            New note
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((n) => (
            <div key={n.id} className="group relative flex min-h-[150px] flex-col gap-2 rounded-xl border border-line bg-panel p-4 transition hover:border-violet/50">
              <button onClick={() => setEditing(n)} className="flex flex-1 flex-col gap-2 text-left">
                <div className="truncate font-semibold text-fg group-hover:text-violet-soft">{n.title || "Untitled"}</div>
                <div className="line-clamp-5 text-[12.5px] leading-relaxed whitespace-pre-wrap text-fg2">{n.body || "Empty note"}</div>
              </button>
              <button
                onClick={() => remove(n.id)}
                className="absolute top-2.5 right-2.5 rounded-md p-1 text-muted opacity-0 transition hover:text-red group-hover:opacity-100"
                aria-label="Delete note"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      {editing && <Editor note={editing} onClose={() => setEditing(null)} onSave={saveNote} onDelete={editing.title || editing.body ? () => remove(editing.id) : undefined} />}
    </div>
  );
}

function Editor({ note, onClose, onSave, onDelete }: { note: Note; onClose: () => void; onSave: (n: Note) => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [preview, setPreview] = useState(false);

  const save = () => {
    if (!title.trim() && !body.trim()) {
      onClose();
      return;
    }
    onSave({ ...note, title: title.trim(), body, updatedAt: new Date().toISOString() });
  };

  return (
    <Modal onClose={save} label="Edit note" width="max-w-[640px]">
      <div className="flex max-h-[80vh] flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <SectionLabel>Note</SectionLabel>
          <button onClick={() => setPreview((p) => !p)} className="text-[12px] font-medium text-fg2 transition hover:text-fg">
            {preview ? "Edit" : "Preview"}
          </button>
        </div>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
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
            placeholder="Write anything… Markdown supported."
            rows={11}
            className="resize-none rounded-lg border border-line bg-elevated px-3.5 py-3 text-[13.5px] leading-relaxed text-fg outline-none placeholder:text-muted focus:border-violet/60"
          />
        )}
        <div className="flex items-center justify-between">
          {onDelete ? (
            <Button variant="danger" icon={Trash2} onClick={() => { onDelete(); onClose(); }}>
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={save}>
              Save
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
