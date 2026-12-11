// Technique playbooks — a quick-reference library of web bug classes, organized the way bug-bounty
// field notes are (AllAboutBugBounty-style taxonomy), rewritten in HackFy's own words. Each entry is
// a *methodology*: what it is, where to look, how to test with the MINIMUM safe proof, impact, and the
// real fix. Offensive classes stay at recognition/detect/report/fix level — no weaponized payload chains.

export type Severity = "Low" | "Medium" | "High" | "Critical" | "Varies";
export type TechCategory = "Injection" | "Access & Logic" | "Auth & Bypass" | "Client-Side" | "Info & Infra" | "Recon";

export interface Technique {
  id: string;
  title: string;
  category: TechCategory;
  severity: Severity;
  tags: string[];
  body: string;
}

export const TECH_CATEGORIES: TechCategory[] = ["Injection", "Access & Logic", "Auth & Bypass", "Client-Side", "Info & Infra", "Recon"];

export const TECHNIQUES: Technique[] = [
  // ───────────────────────────── Injection
  {
    id: "sqli", title: "SQL Injection", category: "Injection", severity: "Critical", tags: ["sqli", "database", "injection"],
    body: `User input concatenated into a SQL query lets you change the query's meaning.
**Where:** search, filters, \`id\`/numeric params, \`ORDER BY\`/sort, \`LIMIT\`, JSON values, auth forms, headers.
**Detect (don't dump):** a lone quote changing the response or erroring; a true-vs-false boolean pair returning different results; a small, bounded time delay shifting response time.
**Minimal proof:** the DB **version** or **current user** string. Never read other users' rows.
**Impact:** full data read/write, auth bypass, sometimes RCE.
**Fix:** parameterized queries / prepared statements (or a vetted ORM). A WAF/blocklist is mitigation, not a fix.`,
  },
  {
    id: "nosqli", title: "NoSQL Injection", category: "Injection", severity: "High", tags: ["nosql", "mongodb", "injection"],
    body: `Document stores (MongoDB etc.) are injectable too — often via **operator injection** instead of quotes.
**Where:** JSON login/search bodies that reach a query, e.g. a field that accepts an object instead of a string.
**Detect:** sending an operator object where a scalar is expected (\`{"$ne": null}\`, \`{"$gt": ""}\`) changes the result set or bypasses a match — a sign the input reaches the query unparsed.
**Minimal proof:** show an auth check returning true for a non-matching value, using your own test account.
**Impact:** auth bypass, data extraction via boolean/regex operators.
**Fix:** cast/validate types server-side (strings must be strings), reject query operators from user input, use schema validation.`,
  },
  {
    id: "ssrf", title: "Server-Side Request Forgery", category: "Injection", severity: "Critical", tags: ["ssrf", "metadata", "internal"],
    body: `The server fetches a URL you control and can be pointed at resources it reaches but you can't.
**Where:** webhooks, import-from-URL, link/preview/thumbnail/PDF generators, avatar-by-URL, server-side integrations.
**Targets:** internal services and cloud metadata (\`169.254.169.254\`), \`127.0.0.1\`, RFC1918 ranges.
**Minimal proof:** an internal-only page returning content, or an **out-of-band** DNS/HTTP callback to a listener you own. Do **not** read cloud credentials or pivot.
**Impact:** internal recon, metadata/credential theft, SSRF→RCE chains.
**Fix:** allow-list by **final resolved IP**, block private/link-local/loopback, disable unused schemes (\`file:\`,\`gopher:\`), authenticate internal services.`,
  },
  {
    id: "lfi", title: "Local File Inclusion", category: "Injection", severity: "High", tags: ["lfi", "path traversal", "files"],
    body: `A parameter that loads a file by name lets you traverse to files the app never meant to serve.
**Where:** \`?page=\`, \`?file=\`, \`?template=\`, \`?lang=\`, download/export endpoints.
**Detect:** the parameter clearly maps to a filesystem path; a traversal sequence changes which file is returned.
**Minimal proof:** read a known, non-sensitive readable file to show traversal works (e.g. a public app file). Avoid harvesting secrets or user data.
**Impact:** source disclosure, config/secret leakage, log-poisoning→RCE in some stacks.
**Fix:** never put user input in file paths; map to an allow-list of IDs, canonicalize and confine to a base dir, strip traversal.`,
  },
  {
    id: "rfi", title: "Remote File Inclusion", category: "Injection", severity: "High", tags: ["rfi", "include", "files"],
    body: `Like LFI, but the app includes a file from a **remote** URL you supply — usually leading to code execution.
**Where:** legacy PHP-style includes where a URL is accepted as the file source.
**Detect:** the include parameter accepts a URL; the server attempts to fetch it (watch for an out-of-band request to a host you control).
**Minimal proof:** a benign out-of-band callback showing the server fetched your URL. Do **not** host or execute a payload.
**Impact:** remote code execution.
**Fix:** disable remote includes (\`allow_url_include=Off\`), never build include paths from user input, allow-list modules.`,
  },
  {
    id: "crlf", title: "CRLF Injection", category: "Injection", severity: "Medium", tags: ["crlf", "headers", "response splitting"],
    body: `Injecting carriage-return/line-feed (\`%0d%0a\`) into a value that lands in a response header lets you add headers or split the response.
**Where:** redirect targets, \`Location\`, \`Set-Cookie\`, anything reflected into headers (and some log contexts).
**Detect:** an encoded CRLF in a parameter causes a new header line to appear in the response.
**Minimal proof:** inject a harmless custom header (e.g. your handle) to show control of the header stream.
**Impact:** header injection, cookie setting, cache poisoning, reflected XSS via response splitting.
**Fix:** strip/encode CR and LF in any value placed into headers; use framework redirect APIs that sanitize.`,
  },
  {
    id: "ssi", title: "SSI Injection", category: "Injection", severity: "High", tags: ["ssi", "template", "injection"],
    body: `Server-Side Includes let a page embed directives; if user input is rendered by an SSI-enabled handler, those directives may run.
**Where:** \`.shtml\`/SSI-processed pages, error pages, anywhere input is echoed into server-parsed HTML.
**Detect:** a benign SSI directive (e.g. an \`echo\` of a safe variable) is evaluated rather than printed literally.
**Minimal proof:** reflect a server variable like the document name — enough to show evaluation. Don't run commands.
**Impact:** information disclosure, and command execution where \`exec\` is enabled.
**Fix:** disable SSI where unneeded, never render user input through an SSI handler, encode output.`,
  },
  {
    id: "xss", title: "Cross-Site Scripting (XSS)", category: "Injection", severity: "High", tags: ["xss", "javascript", "client"],
    body: `Attacker-controlled JavaScript running in another user's session on the target's origin.
**Types:** reflected (echoed back), stored (saved and shown to others — highest impact), DOM (client source → dangerous sink).
**Where:** any input that is later rendered; read the **context** it lands in (HTML, attribute, JS string, URL, CSS).
**Minimal proof:** \`alert(document.domain)\` to show which origin executes. Don't exfiltrate data.
**Impact:** act as the victim: read data, make authenticated calls, change account settings → account takeover.
**Fix:** context-aware output encoding, strict CSP with nonces, \`HttpOnly\` cookies, framework auto-escaping (avoid \`dangerouslySetInnerHTML\`/\`v-html\`).`,
  },
  {
    id: "open-redirect", title: "Open Redirect", category: "Injection", severity: "Low", tags: ["redirect", "phishing", "oauth"],
    body: `A redirect whose destination comes from user input, sending victims to an attacker URL.
**Where:** \`?next=\`, \`?url=\`, \`?return_to=\`, \`?redirect=\`, login/logout flows, OAuth \`redirect_uri\`.
**Detect:** the parameter controls the \`Location\` header to an external host; test naive checks (missing scheme, \`//evil.com\`, \`https:evil.com\`, allow-listed-prefix tricks).
**Minimal proof:** a redirect from the target to a domain you control.
**Impact:** convincing phishing; **chained with OAuth** it leaks the auth \`code\` → account takeover (that's where severity jumps).
**Fix:** allow-list destinations, use relative paths only, or map keys to fixed URLs server-side.`,
  },
  {
    id: "host-header", title: "Host Header Injection", category: "Injection", severity: "Medium", tags: ["host", "password reset", "cache"],
    body: `The app trusts the client-supplied \`Host\` (or \`X-Forwarded-Host\`) to build links or route requests.
**Where:** password-reset emails, absolute URLs in responses, cache keys, routing to vhosts.
**Detect:** changing \`Host\`/\`X-Forwarded-Host\` changes a generated link or reaches a different app.
**Minimal proof:** show a password-reset link built with your injected host (using your own account), or a different vhost answering.
**Impact:** **reset-token theft** → account takeover, cache poisoning, SSRF-ish routing, web-cache issues.
**Fix:** validate \`Host\` against an allow-list, build absolute URLs from server config, don't trust forwarded headers.`,
  },

  // ───────────────────────────── Access & Logic
  {
    id: "idor", title: "IDOR / BOLA", category: "Access & Logic", severity: "High", tags: ["idor", "bola", "authorization"],
    body: `The server returns/edits an object from an ID in your request without checking you own it. **#1 API risk.**
**Where (not just the path):** query (\`?userId=\`), JSON body, headers (\`X-Account-Id\`), cookies, GraphQL vars, export filenames.
**Method:** two accounts you own → replay A's request against B's object (swap the ID) → test **every verb** (GET may be safe while PUT/PATCH/DELETE isn't).
**UUIDs aren't access control** — they leak elsewhere; decode opaque/encoded IDs first.
**Impact:** read others' PII; write/delete → change email/password → account takeover.
**Fix:** enforce object-level authorization on every request, server-side, keyed to the session identity.`,
  },
  {
    id: "mass-assignment", title: "Mass Assignment", category: "Access & Logic", severity: "High", tags: ["mass assignment", "over-posting"],
    body: `The server binds request fields straight onto a model, including fields the UI never exposes.
**Where:** profile/settings updates, signup, any create/update endpoint that takes a JSON object.
**Detect:** add fields like \`"role":"admin"\`, \`"isVerified":true\`, \`"accountType":"pro"\`, \`"balance":9999\` and see if they stick.
**Minimal proof:** elevate **your own** test account's privilege or flag, with the request/response shown.
**Impact:** privilege escalation, verification/paywall bypass, tampering with server-owned fields.
**Fix:** allow-list bindable fields (DTOs), never bind request bodies directly to ORM models, set sensitive fields server-side only.`,
  },
  {
    id: "bac", title: "Broken Access Control (vertical)", category: "Access & Logic", severity: "High", tags: ["bac", "privilege", "admin"],
    body: `A lower-privileged (or anonymous) user reaching higher-privileged functions.
**Patterns:** forced browsing to live-but-unlinked \`/admin\` endpoints; client-side role checks only; route confusion (\`/Admin\`, \`/admin/\`, \`/v1/admin\`); method gaps (GET 403 but PUT works); trusted headers (\`X-Admin\`, \`X-Original-URL\`); multi-step flows where only step 1 is checked; stale tokens after removal.
**Method:** build an endpoint × role matrix (admin/member/other-org/anon); every cell that succeeds wrongly is a report.
**Impact:** read all data, create admins, cross-tenant actions, move money.
**Fix:** enforce function-level authorization server-side on every route; deny by default.`,
  },
  {
    id: "csrf", title: "Cross-Site Request Forgery", category: "Access & Logic", severity: "Medium", tags: ["csrf", "state-changing"],
    body: `A cross-site page makes the victim's browser send an authenticated, state-changing request (SOP blocks reading the response, not sending it).
**Where:** state-changing actions using cookie auth without an anti-CSRF token — email/password change, transfers, settings.
**Detect:** the action has no CSRF token / no \`SameSite\` protection, and succeeds when replayed cross-site; check if the token is validated, bound to the user, and required.
**Minimal proof:** a self-hosted PoC form that performs the action as a victim you control.
**Impact:** account takeover via silent email/password change, unwanted state changes.
**Fix:** anti-CSRF tokens (or double-submit), \`SameSite=Lax/Strict\` cookies, re-auth on sensitive actions.`,
  },
  {
    id: "logic", title: "Business Logic Errors", category: "Access & Logic", severity: "Varies", tags: ["logic", "race", "workflow"],
    body: `The code works; the **assumptions** break. No payload — just bending the intended flow.
**Probe:** negative/zero/huge/decimal numbers; skipping or replaying steps; limits abused in parallel (**race conditions**); invalid state transitions (cancel after ship, keep premium after downgrade); client-trusted price/discount/\`isAdmin\` flags.
**Minimal proof:** the exact intended flow vs the abused flow, with the money/data at stake, using your own accounts.
**Impact:** free purchases, duplicated one-time actions, minted credit, financial loss.
**Fix:** enforce invariants and authorization server-side; lock/transaction around check-then-act; never trust client-sent amounts or flags.`,
  },
  {
    id: "oauth", title: "OAuth Misconfiguration", category: "Access & Logic", severity: "High", tags: ["oauth", "sso", "redirect_uri"],
    body: `OAuth/SSO is a chain of redirects and tokens; weak validation anywhere breaks it.
**Check:** loose \`redirect_uri\` validation (sends \`code\` to attacker URLs); missing/weak \`state\` (login CSRF, forced account linking); account linking by **unverified email**; leaking \`code\`/token in \`Referer\`; reusable or long-lived codes.
**Minimal proof:** show the \`code\` delivered to a URL you control, or a forced-link using your accounts.
**Impact:** full account takeover, pre-account takeover via email linking.
**Fix:** strict exact-match \`redirect_uri\` allow-list, mandatory unguessable \`state\`, verify emails before linking, one-time short-lived codes.`,
  },
  {
    id: "ato", title: "Account Takeover", category: "Access & Logic", severity: "Critical", tags: ["ato", "chaining", "reset"],
    body: `Not one bug but the **goal** many chains reach — full control of a victim's account.
**Common routes:** IDOR/mass-assignment changing another user's email; weak/leaking password-reset token; host-header poisoning of reset links; OAuth \`redirect_uri\`/\`state\` flaws; missing re-auth on email change; CSRF on email/password; JWT forgery.
**Method:** map every way identity or recovery can be changed, then chain lower-severity bugs toward it.
**Minimal proof:** take over a **second account you control**, step by step; never a real user.
**Impact:** complete compromise — the highest-paying outcome.
**Fix:** re-authenticate sensitive changes, verify new emails, strong/expiring tokens, bind sessions to identity.`,
  },

  // ───────────────────────────── Auth & Bypass
  {
    id: "jwt", title: "JWT Vulnerabilities", category: "Auth & Bypass", severity: "High", tags: ["jwt", "token", "signature"],
    body: `A JWT is \`header.payload.signature\`; the payload is **encoded, not encrypted**. Most bugs are weak signature verification.
**Check:** edit a claim (\`role\`/\`id\`), re-encode, replay — accepted means no verification; \`alg:none\` accepted; RS256→HS256 **algorithm confusion** (public key used as HMAC secret); weak/guessable HMAC secret; missing \`exp\`/\`aud\`/\`iss\`; \`kid\` used in a path/SQL lookup.
**Minimal proof:** forge a token for **your own** elevated test state.
**Impact:** authentication bypass, privilege escalation, account takeover.
**Fix:** verify with a fixed expected algorithm + strong key; reject \`none\`/unexpected algs; validate \`exp\`/\`aud\`/\`iss\`; never trust a claim for authz without a server check.`,
  },
  {
    id: "bypass-2fa", title: "Bypass 2FA / MFA", category: "Auth & Bypass", severity: "High", tags: ["2fa", "mfa", "otp"],
    body: `The second factor is only as strong as its weakest enforcement point.
**Check:** the verify step not enforced server-side (skip to the post-2FA endpoint); reusable/one-time code reuse; a full session issued **before** the second factor; no rate limit on OTP entry (brute-force the code); backup-code or "remember device" flaws; response leaking the code.
**Minimal proof:** reach an authenticated action without a valid second factor, on your own account.
**Impact:** defeats MFA → account takeover.
**Fix:** enforce 2FA server-side on every protected action, rate-limit and expire codes, issue the session only after the factor, single-use OTPs.`,
  },
  {
    id: "bypass-403", title: "Bypass 403 (forbidden)", category: "Auth & Bypass", severity: "Medium", tags: ["403", "access control", "forced browsing"],
    body: `A 403 often means the resource exists but a filter blocks *this* request — and filters are frequently shallow.
**Try:** a different **method** (GET→POST/PUT/HEAD); path tweaks (\`/admin/\`, \`/./admin\`, \`/admin..;/\`, case, URL-encoding, trailing dot); header overrides the app may trust (\`X-Original-URL\`, \`X-Rewrite-URL\`, \`X-Forwarded-For\`, \`X-Custom-IP-Authorization\`); an older API version (\`/v1/\`).
**Minimal proof:** show privileged content/action reachable via the bypass.
**Impact:** broken access control — can be anything the hidden endpoint does.
**Fix:** enforce authorization in the app logic (not just at an edge/path filter), normalize paths, deny by default.`,
  },
  {
    id: "bypass-429", title: "Bypass 429 (rate limit)", category: "Auth & Bypass", severity: "Low", tags: ["429", "rate limit", "brute force"],
    body: `Rate limiting that's keyed on the wrong thing can be sidestepped — which turns "slow" bugs (OTP/brute force) into real ones. **Respect each program's testing rules; demonstrate with a small, controlled burst, never a flood.**
**Check how the limit is keyed:** IP only (rotate \`X-Forwarded-For\`/\`X-Real-IP\` if trusted), per-account vs per-endpoint, per-exact-path (casing/param tricks), or client-side only. Note if headers like \`X-Forwarded-For\` actually move the counter.
**Minimal proof:** show the counter is bypassable with a handful of requests — no need to actually brute-force anything.
**Impact:** enables credential stuffing, OTP brute force, enumeration.
**Fix:** rate-limit server-side on a robust key (account + action), add backoff/lockout, don't trust client IP headers.`,
  },
  {
    id: "bypass-captcha", title: "Bypass Captcha", category: "Auth & Bypass", severity: "Low", tags: ["captcha", "automation"],
    body: `Captcha is an anti-automation control; the common bug is that it isn't actually **enforced**. (We assess enforcement — we don't build solvers.)
**Check:** is the captcha token validated **server-side** on every submit? Is one token **reusable** across requests? Does removing the token still succeed? Is it required only on the first attempt? Is the verification outcome trusted from a client field?
**Minimal proof:** replay the protected action with a missing/reused token and show it still works.
**Impact:** re-enables brute force, spam, enumeration the captcha was meant to stop.
**Fix:** verify the captcha server-side on every attempt, single-use tokens, bind to the request, fail closed.`,
  },
  {
    id: "default-creds", title: "Default Credentials", category: "Auth & Bypass", severity: "High", tags: ["default", "admin", "login"],
    body: `Admin panels, devices and software shipped with documented default logins that were never changed.
**Where:** exposed admin consoles found in recon (Jenkins, Grafana, Tomcat, routers, DB UIs, CMS admins).
**Detect:** try the vendor's **documented** default credentials for the exact product/version you fingerprinted. Stop at a single successful login — don't explore further than proving access.
**Impact:** instant admin access, often RCE or full data access.
**Fix:** force credential change on first setup, remove default accounts, restrict management interfaces by network.`,
  },
  {
    id: "forgot-password", title: "Forgot-Password Abuse", category: "Auth & Bypass", severity: "High", tags: ["reset", "token", "checklist"],
    body: `The reset flow is a compact account-takeover machine — test every link.
**Check:** token in \`Referer\` sent to third parties; predictable/short/reusable/**non-expiring** tokens; host-header poisoning of the reset link; response leaking the token or confirming an email exists (enumeration); reset that doesn't invalidate old sessions; changing the email mid-flow.
**Minimal proof:** reset **your own** second account via the flaw, showing the exact requests.
**Impact:** account takeover, user enumeration.
**Fix:** strong single-use expiring tokens, build links from server config, invalidate sessions on reset, generic responses.`,
  },

  // ───────────────────────────── Client-Side
  {
    id: "file-upload", title: "Arbitrary File Upload", category: "Client-Side", severity: "High", tags: ["upload", "rce", "files"],
    body: `An upload that doesn't properly restrict type/location can lead to stored XSS or code execution.
**Check:** is the type decided by client \`Content-Type\`/extension only? Are dangerous extensions blocked by a weak blocklist? Is the file served from a web-executable path? Can you set the stored filename/path (traversal)? Does an SVG/HTML upload render (stored XSS)?
**Minimal proof:** upload a **benign** file that shows the control is weak (e.g. a harmless file with an unexpected extension that's accepted/served). Don't upload a webshell.
**Impact:** stored XSS, RCE, overwrite/traversal.
**Fix:** allow-list types by content sniffing, randomize names, store outside the webroot, serve with safe content-type and \`Content-Disposition\`.`,
  },
  {
    id: "cache-deception", title: "Web Cache Deception", category: "Client-Side", severity: "Medium", tags: ["cache", "deception"],
    body: `Trick a cache into storing a victim's **private** page under a URL the attacker can then fetch.
**How:** request a private page with an appended static-looking suffix (e.g. \`/account/x.css\`); if the app ignores the suffix but the cache caches by extension, the private response gets cached publicly.
**Detect:** the private content is returned and then served (from cache) to a different/unauthenticated request to the crafted URL.
**Minimal proof:** show your own account page cached and retrievable without your session.
**Impact:** disclosure of other users' private data.
**Fix:** cache by exact content-type/\`Cache-Control\`, don't cache authenticated responses, make routing and cache rules agree.`,
  },
  {
    id: "cache-poisoning", title: "Web Cache Poisoning", category: "Client-Side", severity: "High", tags: ["cache", "poisoning", "headers"],
    body: `Get a harmful response cached and served to **other** users by abusing **unkeyed** inputs.
**How:** find inputs that change the response but aren't part of the cache key (e.g. \`X-Forwarded-Host\`, \`X-Forwarded-Scheme\`, odd headers); if a reflected/behavioral change is cached, every subsequent visitor gets it.
**Detect:** an unkeyed header alters a cached response; confirm the poisoned response is served to a clean request (use your own markers).
**Minimal proof:** a benign poisoned value served from cache to a second request.
**Impact:** mass XSS, redirects, denial of service to all cached users.
**Fix:** include all influential inputs in the cache key, don't reflect unkeyed headers, normalize/strip risky headers at the edge.`,
  },
  {
    id: "rfd", title: "Reflected File Download (RFD)", category: "Client-Side", severity: "Low", tags: ["rfd", "download", "social"],
    body: `A response reflects attacker input and is served so the browser **downloads** it as an executable-looking file from the trusted domain.
**Where:** JSON/API endpoints that reflect a parameter and allow a path/filename-looking suffix, without a safe \`Content-Disposition\`.
**Detect:** you can craft a URL on the target that downloads a file with an attacker-chosen name/extension and reflected content.
**Minimal proof:** a benign file downloading from the target domain via a crafted link.
**Impact:** social-engineering — users trust a download "from" the real site.
**Fix:** set \`Content-Disposition: attachment; filename=\` to a fixed safe name, \`X-Content-Type-Options: nosniff\`, don't reflect input into downloads.`,
  },
  {
    id: "tabnabbing", title: "Tabnabbing", category: "Client-Side", severity: "Low", tags: ["tabnabbing", "noopener", "redirect"],
    body: `A link opened with \`target="_blank"\` but without \`rel="noopener"\` lets the opened page rewrite the **opener** tab via \`window.opener\`.
**Where:** user-controlled outbound links (profiles, comments, "visit website") rendered with \`_blank\` and no \`noopener\`.
**Detect:** the target link lacks \`rel="noopener noreferrer"\` and \`window.opener\` is reachable from the destination.
**Minimal proof:** show the opener could be navigated (conceptually) — a benign demonstration; don't actually phish users.
**Impact:** the original tab can be silently redirected to a phishing clone.
**Fix:** add \`rel="noopener noreferrer"\` to external \`_blank\` links (modern browsers default this, but set it explicitly).`,
  },

  // ───────────────────────────── Info & Infra
  {
    id: "exposed-source", title: "Exposed Source Code", category: "Info & Infra", severity: "High", tags: ["source", ".git", "disclosure"],
    body: `Version-control or backup files served publicly leak the whole codebase — often with secrets.
**Where:** \`/.git/\`, \`/.svn/\`, \`/.hg/\`, \`.env\`, \`config.php.bak\`, \`backup.zip\`, \`*.old\`, source maps (\`.js.map\`).
**Detect:** \`/.git/config\` or \`/.git/HEAD\` returns content; a source map reconstructs original code.
**Minimal proof:** show the exposed \`.git\`/config/source exists — note any secrets **without** using them.
**Impact:** source disclosure, hardcoded credentials/keys, which seed further attacks.
**Fix:** block dotfiles and backups at the server, keep VCS/artifacts out of webroot, rotate any exposed secrets.`,
  },
  {
    id: "email-spoofing", title: "Email Spoofing (SPF/DKIM/DMARC)", category: "Info & Infra", severity: "Low", tags: ["email", "spf", "dmarc"],
    body: `Missing/weak email authentication lets attackers send mail *as* the domain. (Often low-value / out of scope unless chained — check the program.)
**Check:** the domain's \`TXT\` records — SPF present and not \`+all\`; DMARC policy present and not \`p=none\`; DKIM configured.
**Detect:** a permissive SPF (\`~all\`/\`?all\`/missing) plus \`p=none\` DMARC means spoofed mail is likely deliverable.
**Minimal proof:** state the records; a spoof test only if the program allows and to an inbox you own.
**Impact:** phishing that appears to come from the company.
**Fix:** strict SPF (\`-all\`), DKIM signing, enforcing DMARC (\`p=reject\`/\`quarantine\`).`,
  },
  {
    id: "broken-link", title: "Broken Link Hijacking", category: "Info & Infra", severity: "Medium", tags: ["blh", "takeover", "dangling"],
    body: `A page links to (or loads a script from) an **expired** external resource you can re-register — then you control what loads.
**Where:** social links, CDN/script \`src\`, dangling CNAMEs (**subdomain takeover**), abandoned handles.
**Detect:** the linked domain/handle/cloud resource is unregistered or returns a claimable error (\`NoSuchBucket\`, "no such app", 404 takeover fingerprints).
**Minimal proof:** claim the resource and serve a **benign** marker (your handle). Never host malicious content.
**Impact:** from brand abuse to stored XSS/credential theft if a hijacked script loads on the site.
**Fix:** remove dead links, monitor external deps, release DNS records when decommissioning.`,
  },
  {
    id: "dos", title: "Denial of Service (DoS)", category: "Info & Infra", severity: "Low", tags: ["dos", "scope"],
    body: `Making a service unavailable. **Usually out of scope and not to be actually triggered** — most programs forbid load/DoS testing; verify the policy and never run a real DoS.
**Application-layer candidates to *reason about* (not execute):** unbounded input sizes, expensive regex (ReDoS), zip/XML bombs, pagination that fetches everything, resource-amplifying endpoints.
**Reportable form:** a *logic* flaw that would cause disproportionate resource use, demonstrated safely (a single request showing the cost), with no actual outage.
**Impact:** availability loss.
**Fix:** input size/complexity limits, timeouts, safe parsers, pagination caps, rate limiting.`,
  },

  // ───────────────────────────── Recon
  {
    id: "scope-recon", title: "Scope-Based Recon", category: "Recon", severity: "Varies", tags: ["recon", "scope", "surface"],
    body: `Let the program's scope shape the recon. **Wildcard** scope (\`*.target.com\`) rewards broad asset discovery; **single-host** scope rewards deep content/endpoint discovery.
**Wildcard flow:** passive subdomains (crt.sh, subfinder) + active brute/permute → \`httpx\` probe → ports (\`naabu\`/\`nmap\`) → hunt old/staging/mismatched hosts.
**Single-host flow:** fuzz paths/params (\`ffuf\`), read JS bundles and source maps for endpoints, map every route × method × auth.
**Always:** only touch listed assets; a third party called by an in-scope app isn't in scope.
**Output:** a living map of hosts → endpoints → which take an ID or role — the input to access-control testing.`,
  },
  {
    id: "google-dorks", title: "Google Dorks", category: "Recon", severity: "Varies", tags: ["dork", "google", "osint"],
    body: `Search operators surface exposed files, panels and leaks already indexed by Google.
**Operators:** \`site:\` (scope), \`inurl:\`, \`intitle:\`, \`filetype:\`/\`ext:\`, \`-\` to exclude, \`"..."\` exact.
**High-value patterns:** \`site:target.com ext:sql|log|bak|env\`, \`site:target.com inurl:admin|login|dashboard\`, \`site:target.com intitle:"index of"\`, \`filetype:pdf confidential\`.
**Use:** find exposed configs, backups, directory listings, admin panels, leaked docs — then verify in scope.
**Note:** read-only OSINT; don't act on anything out of scope.`,
  },
  {
    id: "github-dorks", title: "GitHub Dorks", category: "Recon", severity: "High", tags: ["dork", "github", "secrets"],
    body: `Developers leak secrets and internal URLs in public repos; code search finds them.
**Search for:** the org/domain plus terms like \`password\`, \`api_key\`, \`secret\`, \`token\`, \`.env\`, \`config\`, \`internal\`, \`staging\`; check individual employees' repos and commit history (secrets removed in HEAD may live in old commits).
**Verify:** whether a found key/endpoint is live and **in scope** before reporting — never use third-party credentials.
**Impact:** leaked keys, internal endpoints, hidden hosts for your asset map.
**Fix (to recommend):** secret scanning in CI, rotate leaked keys, pre-commit hooks, private repos.`,
  },
  {
    id: "shodan-dorks", title: "Shodan Dorks", category: "Recon", severity: "Varies", tags: ["shodan", "osint", "exposure"],
    body: `Shodan indexes internet-facing services — great for finding exposed infra tied to a target.
**Filters:** \`hostname:target.com\`, \`ssl:"Target"\` (cert org/CN), \`org:"Target"\`, \`net:\` (CIDR), \`port:\`, \`http.title:\`, \`product:\`.
**Hunt:** exposed databases (Elasticsearch/Mongo/Redis), admin panels, dev/old servers, misconfigured services, forgotten hosts outside the main DNS.
**Use:** confirm ownership and scope before testing; Shodan shows exposure, you still verify live.
**Fix (to recommend):** firewall management interfaces, require auth on data stores, reduce internet-facing surface.`,
  },
  {
    id: "tech-fingerprint", title: "Technology Fingerprinting", category: "Recon", severity: "Varies", tags: ["fingerprint", "stack", "cms"],
    body: `Identify the exact stack so you can target its known weaknesses and default paths.
**Signals:** response headers (\`Server\`, \`X-Powered-By\`, framework cookies), error pages, favicon hashes, JS libraries, HTML comments, \`/robots.txt\`.
**Per-tech leads to check once identified (in scope):** Apache/Nginx (misconfig, path handling), Jenkins/Jira/Confluence/Grafana (exposed consoles, default creds, known CVEs for the version), WordPress/Joomla/Moodle (plugins, \`/wp-json\`, user enum), Laravel/Zend (debug mode, \`.env\`).
**Then:** match the fingerprinted **version** to published advisories and the product's default credentials/paths.
**Fix (to recommend):** suppress version banners, patch, change defaults, restrict management endpoints.`,
  },
];
