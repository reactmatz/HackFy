import type { Lab, MockRequest, MockResponse } from "../types";
import { base64urlDecodeStr, base64urlEncodeStr } from "../crypto";

// Weak "token" = base64url(JSON) — only encoded, not signed. Teaches: decode it, edit the uid/role.
const mkToken = (uid: string, role: string) => base64urlEncodeStr(JSON.stringify({ uid, role }));
const readToken = (h: Record<string, string>): { uid: string; role: string } | null => {
  const auth = h["authorization"] || h["Authorization"] || "";
  const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
  if (!m) return null;
  try {
    const o = JSON.parse(base64urlDecodeStr(m[1]));
    if (o && typeof o.uid === "string") return { uid: o.uid, role: o.role || "user" };
  } catch {
    /* ignore */
  }
  return null;
};

const F1 = "HACKFY{1d0r_1nv01c3_4cr0ss_us3rs}";
const F2 = "HACKFY{m4ss_4ss1gn_t0_4dm1n}";

interface Store {
  roles: Record<string, string>; // uid -> role (mass assignment mutates this)
}

function seed(store: Record<string, unknown>): Store {
  if (!store.acme) store.acme = { roles: {} };
  return store.acme as Store;
}

const USERS: Record<string, { uid: string; name: string; email: string; password: string }> = {
  "alice@acme.test": { uid: "u1001", name: "Alice (you)", email: "alice@acme.test", password: "Password123" },
};
const INVOICES: Record<string, { owner: string; amount: string; to: string; note: string }> = {
  "INV-1001": { owner: "u1001", amount: "R$ 240,00", to: "Alice", note: "Your own invoice. Nothing secret here." },
  "INV-1002": { owner: "u1002", amount: "R$ 9.900,00", to: "Bob (CFO)", note: `Confidential — internal reimbursement. ${F1}` },
  "INV-1003": { owner: "u1002", amount: "R$ 1.200,00", to: "Bob (CFO)", note: "Taxi receipts." },
};

function handle(req: MockRequest, store: Record<string, unknown>): MockResponse {
  const s = seed(store);
  const { method, path, body } = req;

  if (method === "POST" && path === "/api/login") {
    const b = (body ?? {}) as { email?: string; password?: string };
    const u = USERS[(b.email || "").toLowerCase()];
    if (!u || u.password !== b.password) return { status: 401, body: { error: "invalid credentials" } };
    const role = s.roles[u.uid] || "user";
    return { status: 200, body: { token: mkToken(u.uid, role), uid: u.uid, hint: "GET /api/me with Authorization: Bearer <token>" } };
  }

  const tok = readToken(req.headers);
  if (path === "/api/me" && method === "GET") {
    if (!tok) return { status: 401, body: { error: "missing or invalid token" } };
    const role = s.roles[tok.uid] || tok.role || "user";
    return { status: 200, body: { uid: tok.uid, role, email: tok.uid === "u1001" ? "alice@acme.test" : `${tok.uid}@acme.test` } };
  }

  if (path === "/api/me" && method === "PATCH") {
    if (!tok) return { status: 401, body: { error: "missing or invalid token" } };
    const b = (body ?? {}) as Record<string, unknown>;
    // BUG: mass assignment — the API blindly applies any field the client sends, including role.
    if (typeof b.role === "string") s.roles[tok.uid] = b.role;
    return { status: 200, body: { uid: tok.uid, role: s.roles[tok.uid] || "user", updated: Object.keys(b) } };
  }

  const inv = /^\/api\/invoices\/([A-Za-z0-9-]+)$/.exec(path);
  if (inv && method === "GET") {
    if (!tok) return { status: 401, body: { error: "missing or invalid token" } };
    const invoice = INVOICES[inv[1]];
    if (!invoice) return { status: 404, body: { error: "invoice not found" } };
    // BUG: no ownership check — any authenticated user can read any invoice by id (IDOR / BOLA).
    return { status: 200, body: { id: inv[1], ...invoice } };
  }

  if (path === "/api/admin/stats" && method === "GET") {
    if (!tok) return { status: 401, body: { error: "missing or invalid token" } };
    const role = s.roles[tok.uid] || tok.role || "user";
    if (role !== "admin") return { status: 403, body: { error: "admins only" } };
    return { status: 200, body: { users: 3, revenue: "R$ 11.340,00", flag: F2 } };
  }

  return { status: 404, body: { error: "no such route", tried: `${method} ${path}` } };
}

export const acme: Lab = {
  id: "acme",
  title: "Acme Billing API",
  company: "Acme Corp — Billing team",
  level: "Easy",
  categories: ["IDOR", "Access Control"],
  blurb: "A billing API that forgets who owns what. Two flags: one horizontal, one vertical.",
  estMinutes: 20,
  modes: ["blackbox", "whitebox"],
  surface: ["POST /api/login", "GET /api/me", "PATCH /api/me", "GET /api/invoices/{id}", "GET /api/admin/stats"],
  briefing: `**Client:** Acme Corp hired you to test their internal **Billing API** before launch.

You were given one low-privilege account. The team swears "everything behind login is safe."

**Your account:** \`alice@acme.test\` / \`Password123\`

**Goal:** capture both flags.
1. Read a document that isn't yours (horizontal access).
2. Become something you're not, then reach an admin-only endpoint (vertical access).

Use the **Console** on the right: log in, read the token, and start poking. The flag appears in the response when the exploit lands — submit it below.`,
  whitebox: {
    credentials: "alice@acme.test / Password123",
    source: `Leaked handler notes (whitebox):

\`\`\`js
// token = base64url(JSON.stringify({ uid, role }))  <-- not signed!
app.get("/api/invoices/:id", auth, (req, res) => {
  const inv = db.invoices[req.params.id];   // no check that inv.owner === req.user.uid
  res.json(inv);
});
app.patch("/api/me", auth, (req, res) => {
  Object.assign(db.users[req.user.uid], req.body); // applies ANY field, incl. role
});
app.get("/api/admin/stats", auth, requireRole("admin"), ...);
\`\`\`

Invoices run INV-1001, INV-1002, INV-1003. You own the 1001 series.`,
  },
  flags: [
    { id: "acme-1", title: "Read another user's invoice", points: 100, category: "IDOR", sha256: "01606cf7d25ff29358a557ee593fbcb337cae81a561f270b6e957f8d72dbe2ff", hints: [
      "Log in, then GET /api/invoices/INV-1001 — that's yours. What about neighbouring ids?",
      "The server checks your token is valid but never checks you *own* the invoice.",
      "GET /api/invoices/INV-1002 with your Bearer token. Read the note field.",
    ] },
    { id: "acme-2", title: "Escalate to admin", points: 150, category: "Access Control", sha256: "25ce28d1b0a9d1d691fb8ba68ed43120ee0c8c385058085f363767dc8d4ec781", hints: [
      "GET /api/admin/stats says admins only. You're a user. Can you change that?",
      "PATCH /api/me accepts whatever JSON you send — try adding a role field.",
      'PATCH /api/me with body {"role":"admin"}, then GET /api/admin/stats again.',
    ] },
  ],
  handle,
  writeup: `### How it falls

**Flag 1 — IDOR / BOLA.** \`GET /api/invoices/:id\` authenticates the token but never checks that the invoice belongs to the caller. Reading \`INV-1002\` as Alice returns the CFO's confidential note. Fix: \`if (inv.owner !== req.user.uid) return 403\`, and prefer unguessable ids plus object-level authorization.

**Flag 2 — Mass assignment → vertical escalation.** \`PATCH /api/me\` does \`Object.assign(user, req.body)\`, so sending \`{"role":"admin"}\` rewrites your own role. The admin endpoint then lets you in. Fix: allow-list updatable fields (name, email…) and never let a user set their own role.

Bonus: the token is only base64-**encoded**, not signed — you could also edit the \`uid\` directly to impersonate another user. Always **sign** session tokens.`,
};
