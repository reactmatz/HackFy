import type { Track } from "./types";

export const webAuth: Track = {
  id: "auth",
  title: "Auth, APIs & Chaining",
  tagline: "Authentication, tokens, modern APIs and how single bugs chain into account takeover.",
  level: "Core",
  modules: [
    {
      id: "authn",
      title: "Authentication flaws",
      minutes: 22,
      lesson: `Authentication proves **who you are**; authorization decides **what you may do**. This part is about the first one — and it breaks constantly, because auth has many moving parts (login, reset, 2FA, OAuth, sessions) and every one is a place to slip.

### Password reset — the richest hunting ground
The reset flow is a tiny account-takeover machine; test each link in it:
- **Token leakage**: does the reset token end up in the \`Referer\` header sent to third-party scripts/CDNs, or in analytics/logs?
- **Token quality**: is it predictable, short, reused, or **non-expiring**? Can an old token still work?
- **Host-header poisoning**: if the reset email's link is built from the request's \`Host\`, you may force the link to point at **your** domain, capturing the victim's token when they click.
- **Response leakage**: does the API return the token, or confirm whether an email exists (user enumeration)?

### Brute force & lockout
No rate limit on **login** enables credential stuffing; no rate limit on **2FA/OTP entry** means the 6-digit code can be brute-forced. Check both — and check that the limit is enforced server-side, not just by a disabled button.

### 2FA / MFA bypass
- The verify step isn't enforced server-side (skip straight to the post-2FA endpoint).
- A code is **reusable** or the \`otp\` check is missing on a sibling endpoint.
- Backup-code or "remember this device" flaws, or a flow that issues a full session *before* the second factor.

### OAuth / SSO pitfalls
- A tampered or loosely-validated **\`redirect_uri\`** sends the \`code\` to attacker-controlled URLs.
- A **missing \`state\`** parameter = login CSRF / forced account linking.
- **Account linking by email without verification** — link your identity to a victim's account.

### Registration & pre-account takeover
Signing up with a victim's email *before* they register (then gaining access when they later SSO-link or verify) is **pre-account takeover**. Also test signup with an existing email, Unicode/case collisions (\`Admin@\` vs \`admin@\`), and email+ aliases.

### Session management
- Does **logout** actually invalidate the session server-side, or just drop the cookie client-side?
- Are sessions/tokens **rotated after a password change**?
- **Session fixation**: does the session id change *after* login? If not, an attacker who sets it beforehand rides in.

**Takeaway:** auth is a chain of steps, and you only need one weak link. Map reset, 2FA, OAuth and session handling as separate flows, and aim every finding at the **account-takeover** story — that's what pays.`,
      cards: [
        ["f", "AuthN vs AuthZ?", "**Authentication** = proving who you are. **Authorization** = what you're allowed to do."],
        ["c", "A password-reset token appears in the `Referer` header sent to third parties. Risk?", ["Token leak → account takeover", "None", "Only CSRF", "Rate limiting"], 0],
        ["c", "In OAuth, a missing `state` parameter enables:", ["Login CSRF / forced account linking", "SQL injection", "SSRF", "Clickjacking only"], 0],
        ["f", "What is host-header poisoning in a password reset?", "If the reset link is built from the request `Host`, an attacker forces it to point at their domain, capturing the victim's token when they click."],
        ["c", "No rate limit on the 2FA code entry allows:", ["Brute-forcing the OTP", "XSS", "CORS bypass", "Nothing"], 0],
        ["f", "What is pre-account takeover?", "Claiming an account for a victim's email before they register, then gaining access when they later sign up or SSO-link an identity."],
        ["c", "Session fixation exists when:", ["The session id does not change after login", "Logout works", "2FA is enabled", "Cookies are HttpOnly"], 0],
      ],
    },
    {
      id: "jwt",
      title: "JWT & tokens",
      minutes: 18,
      lesson: `A **JSON Web Token** is three base64url parts joined by dots: \`header.payload.signature\`. Critically, the payload is **encoded, not encrypted** — anyone can decode and read the claims (\`sub\`, \`role\`, \`exp\`, \`iss\`, \`aud\`). The signature is meant to guarantee the token wasn't altered. Most JWT bugs are the server failing to check that properly.

### Decode first, always
Paste the token into any decoder (or \`atob\` the middle part). Inspect the header's \`alg\` and the payload's claims. If you see \`"role":"user"\` sitting in plain, readable JSON, the only thing stopping you editing it to \`admin\` is signature verification — so test whether that verification actually happens.

### The classic weaknesses
- **\`alg: none\`** — the server accepts an unsigned token. Change the header's algorithm to \`none\`, drop the signature, and if it's accepted you can forge any claim.
- **Algorithm confusion (RS256 → HS256)** — the token is *supposed* to be verified with an RSA **public** key. If the server naively verifies an \`HS256\` token, it may use that **public key as the HMAC secret** — which is public — letting anyone sign valid tokens.
- **Weak HMAC secret** — if an \`HS256\` token is signed with a guessable secret (\`secret\`, \`password\`, a leaked key), it can be recovered offline and used to forge tokens. This is exactly the ShopFlow CTF flag.
- **Unverified claims** — the server reads \`role\`/\`user_id\` from the payload and trusts it for authorization without binding it to a real session.
- **Missing checks** — no \`exp\` (or it's not enforced), missing \`aud\`/\`iss\` validation, or a \`kid\` header that's used in a file path or SQL lookup (path traversal / injection via the key id).

### How to test (one quick move)
Decode the token, **change one claim** (role or id), re-encode, and replay. If the server still accepts it, the signature isn't being verified — a critical finding. If it rejects it, move to the algorithm/secret angles above.

### The fix to recommend
Verify the signature with a **fixed, expected algorithm** and the correct key/strong secret; reject \`alg:none\` and unexpected algorithms; validate \`exp\`, \`aud\` and \`iss\`; and never trust a claim for authorization without a server-side check. Prefer short-lived tokens with server-side revocation for sensitive apps.

**Takeaway:** a JWT's payload is public JSON. Security rests entirely on signature verification — so your first test is always "can I edit a claim and still be believed?"`,
      cards: [
        ["f", "Are the claims in a JWT encrypted?", "No — the payload is only **base64url-encoded** and fully readable. Signing protects integrity, not confidentiality."],
        ["c", "`alg: none` accepted by the server means:", ["Unsigned tokens are trusted — forge any claim", "Strong security", "The token is encrypted", "Nothing exploitable"], 0],
        ["f", "What is JWT algorithm confusion (RS256 → HS256)?", "The server verifies an HS256 token using the **public** RSA key as the HMAC secret — and the public key is known, so anyone can sign valid tokens."],
        ["c", "Best quick test for JWT signature verification?", ["Edit a claim (role/id), re-encode, and see if it's still accepted", "Change TLS version", "Add a cookie", "URL-encode the token"], 0],
        ["f", "Why is a weak HMAC secret dangerous for JWTs?", "The signing secret can be guessed/recovered offline, letting an attacker forge valid tokens with any claims (the ShopFlow lab)."],
        ["c", "Which is a proper JWT defense?", ["Fix the algorithm, verify signature, check exp/aud/iss", "Trust the `role` claim", "Accept `alg:none` for convenience", "Only check the header"], 0],
        ["f", "What risk does a `kid` header introduce?", "If `kid` is used in a file path or DB lookup, it can enable path traversal or injection to control which key verifies the token."],
      ],
    },
    {
      id: "apis",
      title: "REST & GraphQL APIs",
      minutes: 20,
      lesson: `Modern apps are API clients. The browser is just a renderer; the real logic and data flow through REST and GraphQL endpoints — which is where the access-control and data-exposure bugs live.

### REST
- **Enumerate versions and docs.** Look for \`/v1\`, \`/v2\`, \`/internal\`, and \`swagger.json\`/\`openapi.json\` — an OpenAPI spec is a *complete* map of endpoints, parameters and schemas handed to you.
- **Every endpoint is an authorization test.** Object-level (BOLA/IDOR) *and* function-level: **BFLA** (Broken Function Level Authorization) is a low-privilege user invoking an admin-only *function* (\`POST /api/admin/users\`, \`/api/users/{id}/promote\`).
- **Mass assignment** — send fields the UI never exposes and see if the server binds them.
- **Excessive data exposure** — the API returns more than the UI shows (emails, roles, internal ids, tokens, flags). Always read the **raw** response.

### GraphQL
- **One endpoint, many operations.** Authorization is enforced **per resolver/field** — so a single field that forgets its check leaks data even when the top-level query is protected.
- **Introspection** (if enabled) dumps the entire schema:
\`\`\`graphql
{ __schema { types { name fields { name } } } }
\`\`\`
- **Batching & aliases** — multiple operations in one request can be used to defeat naive rate limits (powerful, so respect the program's rules).
- Hunt sensitive operations by name: \`users\`, \`internal\`, \`impersonate\`, \`setRole\`, \`node(id:)\` global-object lookups.

### Excessive data exposure, specifically
This is one of the most common API findings and the easiest to miss from the UI. The front-end requests a user object and renders only the name — but the JSON also carried \`email\`, \`phone\`, \`role\`, \`isAdmin\`, \`passwordResetToken\`. **Read the raw JSON on every response**; the hidden fields are the finding.

### Rate limiting
APIs are where brute force, OTP guessing and enumeration happen. Note missing/weak limits, but only *demonstrate* within the program's stated limits — a small, controlled burst, never a flood.

**Takeaway:** treat the API, not the UI, as the app. Map it from its own spec, test object- and function-level authorization on every route, and always inspect the raw JSON for data the screen never shows.`,
      cards: [
        ["f", "What does BFLA mean?", "**Broken Function Level Authorization** — a lower-privileged user can invoke a higher-privileged *function/endpoint*."],
        ["c", "GraphQL introspection enabled lets you:", ["Dump the full schema (types, queries, mutations)", "Run SQL", "Bypass TLS", "Read cookies"], 0],
        ["f", "What is 'excessive data exposure'?", "An API returns more fields than the UI shows (emails, roles, tokens); reading the raw JSON reveals them."],
        ["c", "Why read the raw JSON instead of the rendered page?", ["The front-end hides fields the API still sends", "It's faster", "To bypass CORS", "No reason"], 0],
        ["f", "Where is authorization enforced in GraphQL, and why does it matter?", "Per **resolver/field** — one field that forgets its check leaks data even if the top-level query is protected."],
        ["c", "`swagger.json` / `openapi.json` gives an attacker:", ["A full map of endpoints and parameters", "The database", "User passwords", "Nothing"], 0],
        ["f", "How can GraphQL batching defeat rate limits?", "Many operations/aliases sent in one HTTP request count as a single request to naive limiters — respect program rules when testing this."],
      ],
    },
    {
      id: "chaining",
      title: "Chaining & reporting",
      minutes: 16,
      lesson: `Two things separate a \$200 report from a \$5,000 one: **chaining** lower-severity bugs into critical impact, and **communicating** that impact so a triager gets it in seconds.

### Chaining — 1 + 1 = critical
Individually-medium bugs combine into account takeover or full compromise:
- **Open redirect + OAuth** → the \`code\` is sent to your URL → account takeover.
- **Self-XSS + login/logout CSRF** → force the victim into *your* account, then deliver the XSS where it matters.
- **IDOR leaking a UUID + an endpoint that trusts that UUID** → full read/write of another account.
- **User enumeration/info leak + predictable reset token** → takeover without any interaction.
- **CORS misconfig + an endpoint returning secrets** → cross-origin theft of those secrets.
Train yourself to ask, for every medium finding: *what does this unlock that I couldn't reach before?*

### The report structure that gets paid
1. **Title** — \`[Severity] Vuln type in Feature → Impact\`. A triager should grasp it from the title alone.
2. **Summary** — one paragraph, no jargon, understandable in ten seconds.
3. **Steps to reproduce** — numbered, exact requests, **two clearly-labelled accounts** (attacker A, victim B, both yours).
4. **Impact** — what an attacker gains, at what scale, tied to the business.
5. **Proof of concept** — a short video or a few screenshots; a script only if it clarifies.
6. **Remediation** — the concrete fix you'd recommend.

### Severity without inflation
Reason about **confidentiality / integrity / availability**, whether **authentication** or **user interaction** is required, and **scope** (does it affect other users/tenants?). Use CVSS as a shared language but don't pad it — triagers remember calibrated reporters, and your reputation is what earns invitations to private, higher-paying programs.

### The professional stance
Report through the right channel, never disclose publicly before it's fixed and permitted, and keep your proof minimal. Being easy to work with is a competitive advantage in this field.

**Takeaway:** the bug is half the work; the write-up is the other half. Chain for impact, prove it cleanly with two accounts, and let the triager say "critical" because you made it obvious.`,
      cards: [
        ["f", "Why chain bugs?", "A low/medium bug plus another can reach critical impact (e.g. open redirect + OAuth → account takeover), which pays far more."],
        ["c", "The most important part of a report for a triager is:", ["Clear impact + exact reproduction steps", "A long tool log", "The CVE number", "Your scanner config"], 0],
        ["f", "How should two accounts appear in reproduction steps?", "Clearly labelled (attacker A, victim B), both owned by you, with the exact requests for each."],
        ["c", "Open redirect on an OAuth `redirect_uri` can lead to:", ["Stealing the auth code → account takeover", "Only a phishing page", "Rate limiting", "CSS injection"], 0],
        ["f", "Why not inflate severity?", "Triagers trust calibrated reporters; your reputation (and invites to private programs) depends on accurate, honest severity."],
        ["c", "A good report title format is:", ["[Severity] Vuln in Feature → Impact", "help me please", "found a bug", "urgent!!!"], 0],
        ["f", "What three factors drive severity scoring?", "Confidentiality/integrity/availability impact, whether auth or user interaction is needed, and scope (effect on other users/tenants)."],
      ],
    },
  ],
};
