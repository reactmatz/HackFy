# Bug Bounty Roadmap

## How to use this roadmap

The goal: find real, valid vulnerabilities on authorized programs and get paid for them. Everything below serves that — not certifications, not tool collecting.

The loop you repeat forever:

1. **Learn** one vuln class until you can explain it from memory.
2. **Lab** it until you can find it on purpose (PortSwigger Academy).
3. **Hunt** it on a real in-scope target through Caido.
4. **Report** it clearly, or note why it wasn't exploitable and move on.

**Where you are now:** Phase 0–1. HackerOne account ready, Caido as your proxy, Claude-BugHunter skills installed. Focus is IDOR / broken access control and business-logic flaws — the right first call: they need no exploit payloads, reward careful reading over tooling, and land beginners their first bounties.

**Don't:** jump ahead to exotic bugs, test out-of-scope assets, or run automated scanners on programs that forbid them. Depth on a few classes beats shallow coverage of all of them.

## Phase 0 — Foundations: how the web actually works

You can't find what you can't see. Before hunting, be able to explain each of these from memory — not recognize it, explain it:

- **HTTP/HTTPS** — request/response anatomy, methods (GET/POST/PUT/PATCH/DELETE), status codes, headers that matter (`Authorization`, `Cookie`, `Host`, `Referer`, `Origin`, `Content-Type`).
- **State & auth** — cookies, sessions, JWT (structure, `alg: none`, weak secrets), token vs cookie auth, `SameSite`.
- **TLS** — what it protects and what it doesn't (it does not stop an authenticated user attacking the app).
- **DNS** — record types, how a hostname resolves, why subdomains matter for scope.
- **SOP & CORS** — same-origin policy, what CORS relaxes, how a misconfigured `Access-Control-Allow-Origin` becomes a bug.
- **Encoding** — URL, Base64, HTML entities, JSON; where data gets decoded and re-interpreted.

**Mindset shift:** the browser is a suggestion, not a boundary. Every control enforced only in the client (hidden fields, disabled buttons, client-side validation) is yours to bypass in Caido.

## Phase 1 — Access control & business logic (your focus)

This is where beginners land their first bounties. No payloads, no memorized syntax — just two accounts and careful reading of what the app lets each one do.

**IDOR / broken object-level access** — the app trusts an ID you control. Change `/api/orders/1001` to `1002`, `userId=me` to another user's, a UUID in a request body. Look for: numeric or guessable IDs, IDs in URLs, bodies, headers, cookies.

**Broken function-level access** — you reach an action your role shouldn't. Hit admin endpoints as a normal user, call the API directly for a button the UI hides, replay a privileged request after downgrading your account.

**Privilege escalation** — *horizontal* (user A reads/edits user B's data) and *vertical* (user → admin).

**Mass assignment** — add `"role":"admin"` or `"isVerified":true` to a request body the app blindly binds to its model. (Your C# .NET background helps here — you know how model binding over-posts.)

**Business-logic flaws** — the app does what it was told, just not what was intended:

- Negative or huge quantities, price tampering, applying a coupon N times.
- **Race conditions** — fire the same request in parallel (redeem one voucher twice, withdraw twice).
- Workflow bypass — skip step 2 of a checkout/KYC flow by calling step 3 directly.

**Method with Caido:** log in as two users in two sessions. Do an action as user A. Replay the request in user B's session (swap the session cookie/token, keep A's IDs). If B succeeds, that's an IDOR. Automate the swap with Caido's match-and-replace and resend tooling.

## Phase 2 — Core web vulnerability classes

After access control, broaden into the classic classes. Learn one per week, lab it, then watch for it on every target. Mapped to the OWASP Top 10 (2021).

| Class | What it is | Where it hides |
| --- | --- | --- |
| **XSS** (reflected / stored / DOM) | Your input runs as script in another user's browser | Search boxes, profile fields, URL params, anything reflected unescaped |
| **CSRF** | A forged request rides the victim's session | State-changing forms without a token / `SameSite` |
| **SSRF** | Make the server fetch a URL you choose | URL/webhook/image-import params, PDF generators |
| **SQL / NoSQL injection** | Your input alters a backend query | Search, filters, login, any param in a query |
| **Command injection** | Your input runs as an OS command | Ping/DNS tools, file converters, export features |
| **SSTI** | Input evaluated by a template engine | Email templates, rendered names, report builders |
| **Path traversal / LFI** | `../` escapes the intended directory | File download/view/include params |
| **File upload** | Upload a file that executes or overwrites | Avatar, document, attachment uploads |
| **Auth flaws** | Break reset, 2FA, OAuth, or rate-limiting | Password reset tokens, OTP, OAuth `redirect_uri`, `state` |
| **XXE** | Malicious XML reads files / does SSRF | XML/SOAP/SVG/DOCX parsers |
| **Open redirect** | Redirect param sends victims to your site | `?next=`, `?returnUrl=`, SSO flows |

For each: know **what it is**, its **impact** (what you can prove with it), and **where it hides**. Impact is what gets you paid — a reflected XSS on a login page outranks one on a logged-out 404.

## Phase 3 — Recon & a repeatable methodology

Recon is how you find the attack surface others missed. A repeatable per-target routine beats raw talent.

1. **Read the scope first.** What's in, what's out, what testing is allowed (no automated scanning? no DoS?). Out-of-scope testing gets you banned, not paid.
2. **Subdomain enumeration** — passive sources + brute force. Wide-scope programs (`*.example.com`) reward this most.
3. **Content discovery** — directory/file brute-forcing, `robots.txt`, sitemaps, old endpoints.
4. **JS analysis** — read the front-end bundles for API routes, hidden params, keys, feature flags. Often the richest source.
5. **Parameter mining** — find undocumented params the backend still honors.
6. **API & GraphQL** — enumerate endpoints, abuse introspection, test each operation's authorization (ties straight back to Phase 1).
7. **Pick a target and go deep** — pick the least-polished app in scope (admin panels, legacy subdomains, recent acquisitions), not the flagship everyone hammers.

**Leverage your own tooling:** Orche, your recon platform, already chains subfinder → httpx → naabu → nuclei. Use it to map scope and triage findings, then verify every hit by hand — scanners flag, humans confirm.

## Phase 4 — Reporting & choosing programs

A found bug is worth nothing until the triager understands it in 30 seconds. The report is half the skill.

**Report structure:**

1. **Title** — vuln + location + impact: "IDOR in `/api/invoices/{id}` exposes any user's invoices".
2. **Steps to reproduce** — numbered, exact, copy-pasteable. Include the raw requests.
3. **Impact** — what an attacker gains, in business terms.
4. **PoC** — minimal: two accounts, the swapped request, the leaked data (redacted). Never test beyond proving it.
5. **Remediation** — one or two concrete lines ("enforce object ownership server-side on this endpoint").
6. **CVSS** — score it honestly; inflated severity burns your reputation.

**Choosing programs as a beginner:**

- Start on **VDP / low-competition** programs to build signal and reputation, even unpaid — your HackerOne stats open doors.
- Prefer **wide scope** (`*.domain`) and **newly launched** programs — fewer hunters have combed them.
- Expect **duplicates and "informative"** closes early; they're normal, not failure.
- **Never** touch out-of-scope assets, chain into real user data, or test what the policy forbids. One violation can end an account.

**Golden rule:** authorization is everything. You only ever test assets a program explicitly lists as in-scope.

## Phase 5 — Specialize & level up

Generalists find the easy bugs; specialists find the ones nobody else can. Once you've landed a few reports, pick a niche to go deep on:

- **Business logic & API/GraphQL** — the natural extension of your Phase 1 focus; hard to automate, so less crowded.
- **Source-code review** — your strongest edge. Many programs are React front-ends over C# .NET or Node backends — exactly your stack. Reading code finds bugs black-box testers never reach.
- **Recon automation** — turn Orche into your personal advantage; depth of surface = depth of findings.
- **Mobile or cloud** — only if a target pulls you there; both have their own learning curve.

**Keep the roadmap current:** security moves. Revisit this every few months — OWASP updates, new classes (prompt injection, SSRF-via-cloud-metadata, dependency confusion), and your own notes on what actually worked. Treat your write-ups and disclosed reports from others as your real syllabus.

## Toolkit & labs

**Core tools (what you already use):**

- **Caido** — your intercepting proxy. Master: intercept, replay, match-and-replace, automate (the IDOR account-swap), search HTTP history. This is 80% of the work.
- **Browser** — a clean profile with Caido's CA installed; dev tools for reading JS and network calls.
- **Orche** — your own recon/triage platform.
- **Claude-BugHunter skills** — in Claude Code, for authorized/red-team workflows. Use it to learn and accelerate — understand every finding before you report it; never submit output you can't explain.

**Labs & practice (in order):**

1. **PortSwigger Web Security Academy** — free, authoritative, and the single best resource. Do the Access Control and Business Logic tracks first (your Phase 1), then work outward. This is non-negotiable.
2. **PentesterLab / labs on your own apps** — you build full-stack apps; attacking your own Junio.r, Talkas or Minehub backends is legal, safe practice.
3. **Public disclosed reports** — read HackerOne Hacktivity daily; reverse-engineer how real bugs were found.
4. **CTFs** — optional; good for injection/crypto reps, less so for bounty-style logic bugs.

**Authorized testing only.** Everything here is for programs that grant permission or systems you own. Never test a target without explicit scope.

## Cadence & milestones

**Weekly rhythm** (realistic alongside dev work, ~8–12h/week):

- **40% study** — one vuln class, one PortSwigger track.
- **40% hunt** — one in-scope target, applied deeply.
- **20% read** — disclosed reports and write-ups.

Don't split hunting across many targets. One target, many sessions.

**Milestones — tick as you hit them:**

- Explain the Phase 0 foundations from memory
- Finish PortSwigger Access Control + Business Logic tracks
- Full Caido workflow fluent (intercept → replay → automate the account-swap)
- First target fully mapped and tested end-to-end
- First valid report accepted (even unpaid / VDP)
- First paid bounty
- First High/Critical
- Pick and commit to a specialization (Phase 5)

**Track progress** where you'll see it: a note per target (scope, what you tested, what you found), and your HackerOne stats as the running scoreboard. Reputation and signal compound — the first report is the hardest; the rest get easier.
