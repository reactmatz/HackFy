import type { Lab, MockRequest, MockResponse } from "../types";

const F1 = "HACKFY{un10n_b4s3d_sql1_pwn3d}";

// Public directory rows. One hidden "admin" row carries the flag and is never returned by a normal search.
const ROWS = [
  { id: 1, name: "Ana Lima", role: "support", email: "ana@dataquery.test" },
  { id: 2, name: "Bruno Souza", role: "sales", email: "bruno@dataquery.test" },
  { id: 3, name: "Carla Dias", role: "support", email: "carla@dataquery.test" },
];
const HIDDEN = { id: 99, name: "root", role: "superadmin", email: F1 };

// Heuristic that recognises a query-breaking injection without a real DB engine.
function isInjection(q: string): boolean {
  const s = q.toLowerCase();
  if (!/['"]/.test(q)) return false; // must break out of the string literal
  return /union\s+select/.test(s) || /\bor\b\s+1\s*=\s*1/.test(s) || /\bor\b\s+'1'\s*=\s*'1'/.test(s) || /'\s*--/.test(s) || /'\s*or\s*'/.test(s);
}

function handle(req: MockRequest, _store: Record<string, unknown>): MockResponse {
  const { method, path, query } = req;
  if (method === "GET" && path === "/api/search") {
    const q = query.q ?? "";
    // The vulnerable query the server builds (string concatenation):
    const sql = `SELECT id,name,role,email FROM users WHERE name LIKE '%${q}%' AND hidden = 0`;
    if (isInjection(q)) {
      // Injection breaks out of the WHERE string and the "hidden = 0" guard, dumping every row.
      return { status: 200, body: { query: sql, rows: [...ROWS, HIDDEN], note: "query returned more than it should" } };
    }
    const rows = q ? ROWS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())) : ROWS;
    return { status: 200, body: { query: sql, rows } };
  }
  return { status: 404, body: { error: "no such route", tried: `${method} ${path}` } };
}

export const dataquery: Lab = {
  id: "dataquery",
  title: "DataQuery Directory",
  company: "DataQuery — staff directory",
  level: "Medium",
  categories: ["SQLi", "Info Disclosure"],
  blurb: "A public people-search that builds its SQL by gluing strings together. Make it say too much.",
  estMinutes: 20,
  modes: ["blackbox", "whitebox"],
  surface: ["GET /api/search?q={name}"],
  briefing: `**Client:** DataQuery exposes a public **staff directory** search. No login needed.

There is a hidden \`superadmin\` row the search should never return. Make the database hand it over.

**Goal:** one flag, hidden in a record the normal search filters out.

Use the Console: \`GET /api/search?q=ana\` returns normal results (and echoes the SQL it built). Read that query carefully.`,
  whitebox: {
    source: `Leaked source (whitebox):

\`\`\`js
app.get("/api/search", (req, res) => {
  const q = req.query.q;
  const sql = "SELECT id,name,role,email FROM users " +
              "WHERE name LIKE '%" + q + "%' AND hidden = 0";   // concatenation!
  res.json(db.query(sql));
});
\`\`\`

Your input lands inside a string literal, before \`AND hidden = 0\`.`,
  },
  flags: [
    { id: "dq-1", title: "Dump the hidden admin", points: 150, category: "SQLi", sha256: "4da2020f9fd1a62bc1ea0a1bda382cd5bba3bf8195a8ed14fb8466506d06654e", hints: [
      "The response echoes the SQL: your q sits inside '%...%'. Close the quote and change the logic.",
      "You need to break out of the string and defeat the `AND hidden = 0` filter (OR 1=1 / UNION / comment).",
      "Try q = ' OR 1=1 -- (url-encode it in the path). The hidden row's email is the flag.",
    ] },
  ],
  handle,
  writeup: `### How it falls

**SQL injection.** The query is built by concatenating \`q\` into a string literal, so input like \`' OR 1=1 -- \` (or a \`UNION SELECT\`) escapes the literal and cancels the \`AND hidden = 0\` guard, dumping every row — including the hidden \`superadmin\` whose record holds the flag.

**Fix:** parameterized queries / prepared statements (\`WHERE name LIKE ?\`), never string concatenation. A WAF or manual quote-escaping is not a fix. In a real bounty you'd stop at proving the injection (DB version, a hidden row) — not dump real users.`,
};
