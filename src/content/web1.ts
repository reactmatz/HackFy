import type { Track } from "./types";

export const webAccess: Track = {
  id: "access",
  title: "Access Control & Logic",
  tagline: "Your focus: IDOR, broken access control and business logic — the bugs scanners can't find and programs pay for.",
  level: "Focus",
  modules: [
    {
      id: "idor",
      title: "IDOR / BOLA",
      minutes: 26,
      lesson: `**Insecure Direct Object Reference** — called **BOLA** (Broken Object Level Authorization) in APIs and ranked **#1 in the OWASP API Security Top 10** — is the bug that pays the rent. The server takes an identifier from your request and returns or modifies that object **without checking that you're allowed to**. Authentication passed ("you're logged in"); authorization failed ("but is it *yours*?").

\`\`\`http
GET /api/invoices/10452   ← your invoice, returns 200
GET /api/invoices/10453   ← someone else's, and the server returns 200 anyway
\`\`\`
That one-digit change is the whole bug. It's trivial to find and routinely high severity — which is exactly why it's worth mastering first.

### Where identifiers hide
Don't just look in the path. IDs ride in:
- **Path**: \`/users/123\`, \`/orders/1337/items\`.
- **Query**: \`?account=123\`, \`?userId=42\`, \`?file=report-123.pdf\`.
- **Body**: JSON/form fields, nested objects, arrays of IDs.
- **Headers & cookies**: \`X-Account-Id\`, tenant headers, a signed-but-decodable cookie.
- **GraphQL variables**, **WebSocket messages**, and **filenames** in exports (\`/exports/123.pdf\`).

### "But the IDs are UUIDs"
UUIDs are **not** access control — they're just hard to *guess*. They constantly **leak** in other responses: a profile endpoint, a comment author field, an email, a shared-with list, an error message. Harvest UUIDs from everywhere, then feed them into the endpoint under test. Encoded/opaque IDs (Base64, hex) should be **decoded** first — many are just a sequential integer in disguise.

### A repeatable method
1. Create **two accounts you own**, A and B. Perform every action as A through the proxy and capture the requests.
2. Replay A's request but point it at **B's object** (swap the ID). Allowed? That's a horizontal IDOR.
3. Also replay A's request **with B's session** against A's object, to confirm which side the check is missing.
4. **Test every verb.** The GET may be protected while \`PUT\`/\`PATCH\`/\`DELETE\` on the same object is wide open — write/delete IDOR is higher impact than read.
5. **Parameter pollution / type juggling**: duplicate the id (\`?id=mine&id=theirs\`), wrap it in an array (\`[theirs]\`), or send both your id and a second one — broken parsers pick the wrong one.
6. **Indirect references**: \`/api/me/orders\` is safe, but \`/api/orders/export?userId=B\` may not be. Hunt the sibling endpoints.

### Impact language (how you get paid)
- **Read** another user's object → confidentiality: PII, invoices, messages, documents.
- **Write/Delete** → integrity: change someone's email or password-reset address → **account takeover**; change a price; delete their data.
Always state the **worst realistic impact**, and prove it with the minimum: two accounts you own, request + response showing A touching B's object. Then stop.

**Takeaway:** every request that carries an ID is an IDOR candidate until proven otherwise. Two accounts, swap the ID, try every verb — that loop finds more paid bugs than any scanner.`,
      cards: [
        ["f", "What does BOLA stand for and where does it rank?", "**Broken Object Level Authorization** — the API name for IDOR, **#1 in the OWASP API Security Top 10**."],
        ["c", "The object ID is a UUID. Is the endpoint safe from IDOR?", ["No — UUIDs leak elsewhere; authorization is still required", "Yes, UUIDs can't be guessed", "Only if HTTPS", "Only for GET"], 0],
        ["c", "GET `/api/orders/5` is protected. What do you test next?", ["PUT/PATCH/DELETE on the same ID", "Nothing, it's fixed", "XSS in the ID", "TLS version"], 0],
        ["f", "Why test every HTTP verb for IDOR?", "Developers often protect the read (GET) but forget authorization on PUT/PATCH/DELETE of the same object — and write/delete IDOR is higher impact."],
        ["c", "IDOR that lets you change another user's **email** typically leads to:", ["Account takeover via password reset", "Only info disclosure", "DoS", "Nothing"], 0],
        ["f", "Minimal safe proof for an IDOR report?", "Two accounts you own: show account A reading/changing account B's object, with the exact requests and responses. Then stop."],
        ["c", "Besides the URL path, where do object IDs appear?", ["JSON bodies, query, headers, cookies, GraphQL variables, filenames", "Only the URL", "Only cookies", "Only in the HTML"], 0],
        ["f", "What is parameter pollution in IDOR testing?", "Sending the id twice or as an array (`?id=mine&id=theirs`, `[theirs]`) so a broken parser authorizes against one value but acts on the other."],
      ],
    },
    {
      id: "bac",
      title: "Broken access control (vertical)",
      minutes: 22,
      lesson: `IDOR is *horizontal* — same role, another user's object. **Vertical** broken access control is about **roles and privilege**: a normal user (or an anonymous one) reaching functions meant for admins, staff or another tenant.

### The classic patterns
- **Forced browsing / hidden-but-live endpoints.** The UI doesn't render an \`/admin\` link for you, but the API behind it answers anyone who's logged in. **UI hiding is not access control** — if the frontend knows the route exists, so do you.
- **Client-side role checks.** \`if (user.role === "admin") showButton()\` runs in JavaScript. The *server* must enforce it; hit the endpoint directly and see if it cares.
- **Mass assignment / over-posting.** The client submits fields the UI never exposes — \`"role":"admin"\`, \`"isVerified":true\`, \`"accountType":"pro"\` — and the server blindly binds them to the model. (This is one of the Acme CTF flags.)
- **Route confusion.** \`/admin\` is blocked, but \`/admin/\`, \`/Admin\`, \`/admin;\`, \`/./admin\`, \`/%2e/admin\` or an older \`/v1/admin\` slips past a filter that only matched the exact string.
- **HTTP method gaps.** \`GET /admin/users\` returns 403, but \`POST\`/\`PUT\` to the same path isn't checked.
- **Header trust.** The app believes client-supplied headers like \`X-Forwarded-For\`, \`X-Original-URL\`, \`X-Admin: true\`, or a role header a gateway was supposed to set.
- **Multi-step flows.** Step 1 checks permission; a later step (the one that actually does the work) doesn't. Jump straight to the final call.
- **Invitations, orgs & tenancy.** Accept an invite for another org, change \`orgId\`/\`tenantId\` in the request, or keep access with an **old token after being removed** (stale authorization).

### The test matrix
The disciplined way to find vertical BAC is a grid:
- **Rows** = every endpoint you discovered in recon.
- **Columns** = admin · member · other-org member · logged-out.
Walk each endpoint with each identity and record the result. **Every cell that succeeds when it shouldn't is a report.** Tools like Autorize automate the "replay with a weaker session" column.

### Impact
Vertical BAC is usually high/critical: reading all users' data, creating admin accounts, changing other tenants' settings, moving money. Describe exactly which privileged action a non-privileged account could perform.

**Takeaway:** the server, not the UI, owns authorization. Build the endpoint × role matrix and attack the cells the developers assumed no one would ever call directly.`,
      cards: [
        ["f", "Horizontal vs vertical privilege escalation?", "**Horizontal**: same role, another user's data (IDOR). **Vertical**: lower role reaching higher-role functions (user → admin)."],
        ["c", "Adding a field like `\"role\":\"admin\"` the UI never sends tests:", ["Mass assignment", "CSRF", "XSS", "SSRF"], 0],
        ["c", "The admin menu is hidden by JavaScript. The API endpoint behind it:", ["Must be tested directly — UI hiding is not access control", "Is safe by definition", "Can't be reached", "Needs XSS first"], 0],
        ["f", "Why test older API versions (e.g. `/v1/`) of a blocked route?", "Access-control fixes are sometimes applied only to the current version; an older route may still be unprotected."],
        ["c", "A user removed from an org can still call its API with an old token. This is:", ["Broken access control (stale authorization)", "Rate limiting issue", "Open redirect", "Informational"], 0],
        ["f", "What is an access-control test matrix?", "A grid of every endpoint × every identity (admin, member, other-org, anonymous) recording which calls succeed — the ones that shouldn't are reports."],
        ["c", "Which client-supplied header might an app wrongly trust for privilege?", ["`X-Admin` / `X-Original-URL` / `X-Forwarded-For`", "`Accept-Language`", "`User-Agent` only", "`Content-Length`"], 0],
      ],
    },
    {
      id: "logic",
      title: "Business logic flaws",
      minutes: 26,
      lesson: `Logic bugs don't break the code — they break the **assumptions**. The app does exactly what it was programmed to do, but in an order, quantity or state the designers never imagined. No payload, no scanner signature — just adversarial thinking about *what the feature is for* and *how to bend it*.

### Interrogate every feature
Ask these of each flow:
- **Numbers.** What happens with negative quantities, zero, huge values, decimals, or currency rounding? \`"quantity": -1\` refunding you is a real bug.
- **Order of steps.** Can you skip a step? Call \`/checkout/confirm\` without \`/checkout/pay\`. Replay a one-time step twice. Go back to an earlier step after committing.
- **Limits & uniqueness.** "One coupon per user" — apply it twice, on another account, or **in parallel** (a race condition where many requests pass the check before the first is recorded).
- **State transitions.** Cancel *after* shipping and still get the refund. Downgrade the plan but keep the premium features. Reopen a closed ticket to reach a privileged action.
- **Trust in the client.** Is the **price**, **discount**, **tax**, or a **"paid"/"isAdmin" flag** taken from the request instead of computed server-side? (This is the ShopFlow CTF flag.)

### Patterns that have paid real bounties
- A **price or discount** read from the request body — buy a \$1000 plan for \$1.
- **Email change without re-verification**, chaining into account takeover.
- **Referral/gift credit** minted by self-referral with throwaway accounts.
- The same **one-time action** (redeem, withdraw, vote) accepted many times under a race.
- **Negative transfers** that move money the wrong direction.

### Race conditions, specifically
Many logic limits are "check-then-act" with a gap between them. Fire N identical requests at the same instant (parallel/HTTP-2 single-packet techniques) and several can pass the check before any of them writes the result — defeating "once only" rules. Prove it with a small, controlled burst, not a flood.

### Writing it up
Logic bugs are judged on **business impact**, so structure the report as: the **intended** flow → the **abused** flow (exact requests, in order) → the **money or data at stake** and whether it scales. A clear narrative is worth more than any payload here.

**Takeaway:** scanners can't imagine your business; you can. Map what each feature *assumes* and systematically violate those assumptions.`,
      cards: [
        ["c", "Sending `\"quantity\": -1` in a cart tests:", ["Business logic (negative values)", "SQL injection", "XSS", "CORS"], 0],
        ["f", "Why can't scanners find most logic flaws?", "They depend on the app's intended rules and business context — there's no generic payload or signature to match."],
        ["c", "Calling `/checkout/confirm` without `/checkout/pay` tests:", ["Step-skipping in a multi-step flow", "Clickjacking", "DNS rebinding", "Host header injection"], 0],
        ["f", "How does a 'one coupon per user' rule break under load?", "A race condition: many parallel requests pass the check before the first write records it, so the coupon applies multiple times."],
        ["c", "The client sends `\"price\": 99.90` with the order. Biggest risk?", ["Server trusting the client-supplied price", "Too much precision", "Missing CORS", "None"], 0],
        ["f", "Three parts of a good logic-bug report?", "The **intended** flow, the **abused** flow (exact steps/requests), and the **business impact** (money, data, abuse at scale)."],
        ["c", "What makes a race condition possible?", ["A gap between 'check' and 'act' with no locking", "A slow server", "HTTPS", "A long password"], 0],
      ],
    },
    {
      id: "xss",
      title: "Cross-site scripting (XSS)",
      minutes: 24,
      lesson: `XSS means **attacker-controlled JavaScript running in another user's session, on the target's own origin**. Because it runs *as the victim on the real site*, it can do anything they can — read data, make authenticated API calls, change account settings. We study it to **recognize, prove minimally, and recommend the fix** — not to weaponize.

### The three types
- **Reflected** — input is echoed straight back in the response (e.g. a search term in the results page). Needs the victim to open a crafted link.
- **Stored** — input is saved and later rendered to *other* users (comments, display names, support tickets, logs an admin views). Highest impact: it fires on whoever views it, including staff.
- **DOM-based** — no server round-trip; client JavaScript takes a **source** (URL fragment, \`location\`, \`postMessage\`) and writes it into a dangerous **sink** (\`innerHTML\`, \`document.write\`, \`eval\`, \`setAttribute\` on event handlers).

### Context is everything
The *same* character is inert in one place and dangerous in another. A value lands in one of: the **HTML body**, an **HTML attribute**, inside a **\`<script>\` / JS string**, a **URL/\`href\`**, or a **CSS** context. Whether it can "break out" — and which encoding would neutralize it — depends entirely on that context. Reading where your input echoes is the whole skill; blindly pasting payloads is not.

### Defenses you must be able to name
- **Context-aware output encoding** — HTML-encode for HTML, JS-encode for scripts, URL-encode for URLs.
- **Content-Security-Policy** — \`script-src 'self'\` with per-response **nonces** blocks injected inline scripts even if HTML injection exists.
- **\`HttpOnly\` cookies** — so even a successful XSS can't read the session cookie.
- **Framework auto-escaping** — React/Vue/Angular escape by default; the danger is the opt-out (\`dangerouslySetInnerHTML\`, \`v-html\`, \`[innerHTML]\`, \`bypassSecurityTrust*\`).

### Proving impact responsibly
Demonstrate execution with a harmless, non-exfiltrating proof — \`alert(document.domain)\` shows **which origin** runs your script (a sandboxed domain isn't impactful). Then **describe** realistic impact in words — acting as the victim against the API, changing their email → account takeover — without actually stealing anyone's data. **Self-XSS** (only you can trigger it on yourself) is normally out of scope unless chained.

**Takeaway:** find where input echoes, identify the context, and you know whether XSS is possible and how the app should have encoded it. Prove it with \`document.domain\`, explain the impact, and don't exfiltrate.`,
      cards: [
        ["f", "Source vs sink in DOM XSS?", "**Source**: where attacker data enters (URL fragment, `postMessage`, `location`). **Sink**: where it's rendered/executed (`innerHTML`, `document.write`, `eval`)."],
        ["c", "Which XSS type is usually highest impact?", ["Stored", "Self-XSS", "Reflected in a 404 page", "XSS only you can see in your profile"], 0],
        ["f", "Why does injection *context* matter so much in XSS?", "Whether a value can execute — and what encoding would stop it — depends on where it lands: HTML body, attribute, JS string, URL or CSS."],
        ["f", "Why prove XSS with `alert(document.domain)` instead of `alert(1)`?", "It shows **which origin** the script runs on — a sandboxed domain or iframe isn't impactful."],
        ["c", "In React, which prop opens the door to XSS?", ["`dangerouslySetInnerHTML`", "`className`", "`key`", "`onClick` with a function"], 0],
        ["f", "What does a strict CSP with nonces do?", "Only scripts carrying the per-response **nonce** execute, blocking injected inline scripts even when HTML injection exists."],
        ["c", "Turning XSS into high impact usually means:", ["Using the victim's session to change email/password (ATO)", "Showing a popup", "Crashing the tab", "Reading your own cookies"], 0],
      ],
    },
    {
      id: "injection",
      title: "Injection: SQLi & SSRF",
      minutes: 22,
      lesson: `Two injection classes you must **recognize, prove minimally, and know how to fix**. In an authorized bounty you stop at the smallest proof that the bug exists — never at reading real data, harvesting credentials, or pivoting into internal systems.

### SQL injection — when input changes a query's meaning
If user input is concatenated into a SQL statement, you can alter the logic the database runs.
- **Detect, don't blindly exploit.** Signals that input reaches the query: a lone quote causing an error or a different response; a **boolean pair** (a condition that's true vs one that's false) returning different results; or a deliberate, bounded time delay changing the response time. The emulated DataQuery CTF lab models exactly this recognition step.
- **Look beyond text boxes.** Numeric parameters, \`ORDER BY\`/sort fields, \`LIMIT\`, JSON values and headers all reach queries.
- **Minimal proof.** The database **version** or **current user** string is enough to demonstrate injection. Do not enumerate or read other people's rows.
- **The real fix (what you recommend).** **Parameterized queries / prepared statements** (or a vetted ORM) so data can never be parsed as code. A WAF, blocklist, or manual escaping is mitigation, not a fix.

### SSRF — when the server fetches a URL you control
If the server makes an outbound request to a URL you supply, you may be able to point it at **internal** resources it can reach but you can't. It hides in: webhooks, "import from URL", link/URL previews, avatar-by-URL, PDF/screenshot/thumbnail generators, and server-side integrations.
- **Why it's dangerous.** The internal targets are private services and **cloud metadata endpoints** (\`169.254.169.254\`). Naive destination allow-lists get bypassed via alternate host encodings, redirects *from* an allowed domain, and DNS tricks — which is why "block known-bad strings" fails.
- **Minimal proof.** Show the server reaching something it shouldn't: an internal-only page returning content, or an **out-of-band callback** (DNS/HTTP) to a listener you control. **Do not** read cloud credentials or move laterally — demonstrating the fetch is the finding.
- **The real fix (what you recommend).** Allow-list destinations by **final resolved IP** (resolve, then validate), block private/link-local/loopback ranges, disable unused URL schemes (\`file:\`, \`gopher:\`), and require authentication on internal services instead of trusting network position.

**Takeaway:** for both classes, the professional move is *detect → minimal proof → correct fix*. The value of your report is the demonstrated bug and the remediation, not how much data you could have taken.`,
      cards: [
        ["c", "The correct fix for SQL injection is:", ["Parameterized queries / prepared statements", "A WAF", "Blocking the word SELECT", "Escaping quotes manually"], 0],
        ["f", "What should you stop at when proving SQLi in a bounty?", "Minimal proof — the DB version or current user string. **Don't read or dump real user data.**"],
        ["c", "`id=5` and `id=6-1` return the same record. This suggests:", ["The value is evaluated — possible numeric injection", "Caching", "IDOR", "Nothing"], 0],
        ["f", "In one line, what is SSRF?", "Making the server send a request to a destination you choose — typically an internal resource it can reach but you can't."],
        ["c", "Which feature is a classic SSRF sink?", ["URL preview / import-from-URL / webhook / thumbnail generator", "A static CSS file", "A logout button", "The favicon"], 0],
        ["f", "Two fixes to recommend for SSRF?", "Allow-list by the **final resolved IP** and block private/link-local ranges; disable unused URL schemes and authenticate internal services."],
        ["c", "Proving SSRF in a bounty should stop at:", ["An internal page or an out-of-band callback you control", "Dumping cloud credentials", "Pivoting into the internal network", "Deleting data"], 0],
      ],
    },
  ],
};
