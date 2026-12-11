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
      minutes: 25,
      lesson: `**Insecure Direct Object Reference** (called **BOLA** in APIs, #1 in the OWASP API Top 10): the server uses an identifier from the request without checking that *you* may access that object.

\`\`\`http
GET /api/invoices/10452   ← yours
GET /api/invoices/10453   ← someone else's, and the server returns it
\`\`\`

### Where IDs hide
- Path (\`/users/123\`), query (\`?account=123\`), JSON body, headers, cookies, GraphQL variables, file names (\`/exports/123.pdf\`).
- **UUIDs aren't protection** — they leak in other responses (profiles, comments, emails). Collect them.
- Hashes/encoded IDs: decode (Base64, hex) and check if they're predictable.

### Method
1. Two accounts, A and B, that you own. Do every action as A; capture requests.
2. Replay A's requests with B's session (or B's object IDs in A's session).
3. Test **every verb**: the GET may be protected while PUT/DELETE is not.
4. Try **parameter pollution**: duplicate the id parameter or wrap it in an array.
5. Check **indirect references**: \`/api/me/orders\` safe, but \`/api/orders/export?userId=B\` not.

### Impact language
Read = confidentiality (PII, invoices). Write/Delete = integrity (change someone's email → account takeover). Always show the worst realistic impact, proven with two accounts you own.`,
      cards: [
        ["f", "What does BOLA stand for?", "**Broken Object Level Authorization** — the API name for IDOR (#1 in OWASP API Top 10)."],
        ["c", "The object ID is a UUID. Is the endpoint safe from IDOR?", ["No — UUIDs often leak elsewhere; authorization is still required", "Yes, UUIDs can't be guessed", "Only if HTTPS", "Only for GET"], 0],
        ["c", "GET `/api/orders/5` is protected. What do you test next?", ["PUT/PATCH/DELETE on the same ID", "Nothing, it's fixed", "XSS in the ID", "TLS version"], 0],
        ["f", "Why test every HTTP verb for IDOR?", "Developers often protect the read (GET) but forget authorization on PUT/PATCH/DELETE of the same object."],
        ["c", "IDOR that lets you change another user's **email** typically leads to:", ["Account takeover via password reset", "Only info disclosure", "DoS", "Nothing"], 0],
        ["f", "Minimal safe proof for an IDOR report?", "Two accounts you own: show account A reading/changing account B's object, with the requests and responses."],
        ["c", "Where else can object IDs appear besides the URL?", ["JSON bodies, headers, cookies, GraphQL variables", "Only the URL", "Only cookies", "Only in the HTML"], 0],
      ],
    },
    {
      id: "bac",
      title: "Broken access control",
      minutes: 20,
      lesson: `IDOR is horizontal (same role, other user). **Vertical** access control is about *roles*: a normal user reaching admin functions.

### Classic patterns
- **Forced browsing**: the UI hides \`/admin\`, but the API behind it answers anyone logged in. UI hiding is not access control.
- **Client-side role checks**: \`if (user.role === "admin")\` only in JavaScript. The endpoint must be tested directly.
- **Mass assignment**: the client sends extra fields the UI never exposes (e.g. a \`role\` or \`isVerified\` flag) and the server trusts them.
- **Route confusion**: \`/admin\` blocked but variations (trailing slash, case, older API versions) are not.
- **Header trust**: the app believes forwarded/role headers from the client.
- **Multi-step flows**: step 1 checks permission, a later step doesn't.
- **Invitations & orgs**: accepting an invite for another org, changing \`orgId\`, or keeping access after being removed.

### Test matrix
Build a table: rows = every endpoint, columns = admin / member / other-org user / logged out. Fill each cell with the result. The cells that succeed when they shouldn't are your reports.`,
      cards: [
        ["f", "Horizontal vs vertical privilege escalation?", "**Horizontal**: same role, another user's data (IDOR). **Vertical**: lower role reaching higher-role functions (user → admin)."],
        ["c", "Adding a field like `\"role\":\"admin\"` the UI never sends tests:", ["Mass assignment", "CSRF", "XSS", "SSRF"], 0],
        ["c", "The admin menu is hidden by JavaScript. The API endpoint behind it:", ["Must be tested directly — UI hiding is not access control", "Is safe by definition", "Can't be reached", "Needs XSS first"], 0],
        ["f", "Why test older API versions of a blocked route?", "Access-control fixes are sometimes applied only to the current version; an older `/v1/` route may still be unprotected."],
        ["c", "A user removed from an organization can still call its API with an old token. This is:", ["Broken access control (stale authorization)", "Rate limiting issue", "Open redirect", "Informational"], 0],
        ["f", "What is an access-control test matrix?", "A table of every endpoint × every role (admin, member, other org, anonymous) recording which calls succeed."],
      ],
    },
    {
      id: "logic",
      title: "Business logic flaws",
      minutes: 25,
      lesson: `Logic bugs abuse **what the app is supposed to do**, in an order or with values the developers didn't imagine. No payload, no scanner — just thinking.

### Questions to ask every feature
- **Numbers**: negative quantities, zero, huge values, decimals, currency rounding.
- **Order of steps**: skip the payment step and call "confirm order" directly; replay a one-time step.
- **Limits**: one coupon per user? Try to apply it twice, in parallel (race condition), or on another account.
- **State**: cancel after shipping and get a refund; downgrade the plan but keep the features.
- **Trust in the client**: price, discount or a "paid" flag sent in the request.

### Patterns that paid
- A price or discount value taken from the request instead of the server.
- Email change without re-verification → account-takeover chains.
- Referral/gift credits generated by self-referral with throwaway accounts.
- The same one-time action accepted many times under a race condition.

### Writing it up
Explain the **intended** flow, then the **abused** flow (exact steps), then the money or data at stake. Logic bugs are judged on business impact.`,
      cards: [
        ["c", "Sending `\"quantity\": -1` in a cart tests:", ["Business logic (negative values)", "SQL injection", "XSS", "CORS"], 0],
        ["f", "Why can't scanners find most logic flaws?", "They depend on the app's intended rules and context — there's no generic payload or signature."],
        ["c", "Calling `/checkout/confirm` without going through `/checkout/pay` tests:", ["Step-skipping in a multi-step flow", "Clickjacking", "DNS rebinding", "Host header injection"], 0],
        ["f", "How might a 'one coupon per user' rule break under load?", "Many parallel requests can pass the check before the first one is recorded — a race condition — applying it multiple times."],
        ["c", "The client sends `\"price\": 99.90` with the order. Biggest risk?", ["Server trusting the client price", "Too much precision", "Missing CORS", "None"], 0],
        ["f", "Three parts of a good logic-bug report?", "The **intended** flow, the **abused** flow (exact steps/requests) and the **business impact** (money, data, abuse at scale)."],
      ],
    },
    {
      id: "xss",
      title: "Cross-site scripting (XSS)",
      minutes: 25,
      lesson: `XSS = attacker-controlled JavaScript running in another user's session on the target's origin.

### Types
- **Reflected**: input echoed in the response.
- **Stored**: saved and shown to others (comments, profile names, support tickets) — higher impact.
- **DOM-based**: client JS takes a **source** (e.g. the URL fragment, \`postMessage\`) into a dangerous **sink** (e.g. \`innerHTML\`, \`eval\`, \`document.write\`).

### Context decides everything
The same input is harmless in one place and executes in another: HTML body, an HTML attribute, inside a JS string, or a URL/\`href\`. Reading the surrounding context tells you whether and how a value could break out — and, just as importantly, where the app must encode it.

### Defenses you must understand
Output encoding per context, **CSP** (\`script-src 'self'\`, nonces), \`HttpOnly\` cookies, and frameworks that auto-escape (React escapes unless you use \`dangerouslySetInnerHTML\`).

### Impact
Prove with a harmless \`alert(document.domain)\` and then **explain** the realistic impact: reading CSRF tokens, acting as the victim against the API, changing the email → **account takeover**. Self-XSS alone is usually out of scope.`,
      cards: [
        ["f", "Source vs sink in DOM XSS?", "**Source**: where attacker data enters (URL fragment, `postMessage`). **Sink**: where it gets rendered/executed (`innerHTML`, `eval`)."],
        ["c", "Which XSS type is usually highest impact?", ["Stored", "Self-XSS", "Reflected in a 404 page", "XSS only you can see in your profile"], 0],
        ["f", "Why does the injection *context* matter so much in XSS?", "Whether a value can execute, and what encoding would stop it, depends on where it lands: HTML body, attribute, JS string or URL."],
        ["f", "Why prove XSS with `alert(document.domain)` instead of `alert(1)`?", "It shows **which origin** the script runs on (sandboxed domains/iframes aren't impactful)."],
        ["c", "In React, which prop opens the door to XSS?", ["`dangerouslySetInnerHTML`", "`className`", "`key`", "`onClick` with a function"], 0],
        ["f", "What does a strict CSP with nonces do?", "Only scripts carrying the per-response **nonce** run, blocking injected inline scripts."],
        ["c", "Turning XSS into high impact usually means:", ["Using the victim's session to change email/password (ATO)", "Showing a popup", "Crashing the tab", "Reading your own cookies"], 0],
      ],
    },
    {
      id: "injection",
      title: "Injection: SQLi & SSRF",
      minutes: 20,
      lesson: `Two injection classes you must recognise. Study them to **detect, report and recommend the fix** — in a bounty you stop at minimal proof, never at dumping real data or pivoting into internal systems.

### SQL injection
User input concatenated into a SQL query changes its meaning.
- **Detect**, don't exploit blindly: a lone quote, a boolean pair (a true vs a false condition) or a deliberate delay that changes the response time all signal that input reaches the query.
- Watch numeric parameters, sort/\`ORDER BY\` fields, JSON and headers — not just obvious text inputs.
- **Minimal proof**: the database version or current user name. Don't read other people's rows.
- **Fix to recommend**: parameterized queries / prepared statements. A WAF or manual escaping is not a fix.

### SSRF (server-side request forgery)
The server fetches a URL you control, so it can be pointed at **internal** resources. It hides in webhooks, URL previews, "import from URL", avatar-by-URL and document/image generators.
- The high-impact targets are internal-only services and **cloud metadata endpoints**; naive allow-lists are bypassed with alternative host encodings, redirects on allowed domains and DNS tricks.
- **Minimal proof**: show the server reaching something it shouldn't (an internal-only page, an out-of-band DNS/HTTP callback you control). Do **not** harvest cloud credentials or pivot further.
- **Fix to recommend**: allow-list destinations, resolve and validate the final IP, block link-local/private ranges, disable unused URL schemes.`,
      cards: [
        ["c", "The correct fix for SQL injection is:", ["Parameterized queries / prepared statements", "A WAF", "Blocking the word SELECT", "Escaping quotes manually"], 0],
        ["f", "What should you stop at when proving SQLi in a bounty?", "Minimal proof — the DB version or current user. **Don't dump real user data.**"],
        ["c", "`id=5` and `id=6-1` return the same record. This suggests:", ["The value is evaluated — possible numeric injection", "Caching", "IDOR", "Nothing"], 0],
        ["f", "In one line, what is SSRF?", "Making the server send a request to a destination you choose — typically an internal resource it shouldn't reach."],
        ["c", "Which feature is a classic SSRF sink?", ["URL preview / import-from-URL / webhook", "A static CSS file", "A logout button", "The favicon"], 0],
        ["f", "Two fixes to recommend for SSRF?", "Allow-list destinations and validate the **final resolved IP**, blocking private/link-local ranges; disable unused URL schemes."],
        ["c", "Proving SSRF in a bounty should stop at:", ["An internal page or an out-of-band callback you control", "Dumping cloud credentials", "Pivoting into the internal network", "Deleting data"], 0],
      ],
    },
  ],
};
