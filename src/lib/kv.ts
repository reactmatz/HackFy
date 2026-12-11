// Tiny typed localStorage helpers shared by the new HackFy features (CTF, bounty, reference, progress).
// Same philosophy as the rest of the app: everything stays in the browser, no backend.

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked — keep the in-memory copy */
  }
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function todayISO(d = new Date()): string {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      /* ignore */
    }
    document.body.removeChild(ta);
    resolve();
  });
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Mark a study/practice action for today's activity heatmap/streak (shared key with the rest of the app). */
export function markActivity(points = 1): void {
  const key = "mantis.activity";
  const all = load<Record<string, number>>(key, {});
  const d = todayISO();
  all[d] = (all[d] || 0) + points;
  save(key, all);
}

export function currentStreak(): number {
  const all = load<Record<string, number>>("mantis.activity", {});
  const minus = (iso: string, n: number) => {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d - n);
    return todayISO(dt);
  };
  let day = todayISO();
  if (!all[day]) day = minus(day, 0 + 1);
  let n = 0;
  while (all[day]) {
    n++;
    day = minus(day, 1);
  }
  return n;
}
