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
      minutes: 20,
      lesson: `Authentication is *who you are*; authorization is *what you may do*. Both break often.

### Where auth breaks
- **Password reset**: token leaked in the \`Referer\`, predictable/non-expiring tokens, host-header poisoning so the reset link points at your domain, reusing a token.
- **Credential stuffing & weak lockout**: no rate limit on login or on 2FA codes.
- **2FA bypass**: the verify step not enforced server-side, reusing a code, the \`otp\` check skipped on a sibling endpoint, backup-code flaws.
- **OAuth**: a tampered \`redirect_uri\`, a stolen \`code\`, missing \`state\` (CSRF on the login), account linking by email without verification.
- **Registration**: signing up with an existing email to hijack, pre-account takeover.

### Session management
- Does logout actually invalidate the token server-side?
- Are tokens rotated after a password change?
- Session fixation: does the session id change after login?

Focus your write-ups on the chain to **account takeover** — that's what pays.`,
      cards: [
        ["f", "AuthN vs AuthZ?", "**Authentication** = proving who you are. **Authorization** = what you're allowed to do."],
        ["c", "A password-reset token appears in the `Referer` header sent to third parties. Risk?", ["Token leak → account takeover", "None", "Only CSRF", "Rate limiting"], 0],
        ["c", "In OAuth, a missing `state` parameter enables:", ["Login CSRF / account linking abuse", "SQL injection", "SSRF", "Clickjacking only"], 0],
        ["f", "Name two things to check about logout/session.", "Does logout invalidate the token server-side, and are tokens rotated after a password change (and the session id after login)?"],
        ["c", "No rate limit on the 2FA code entry allows:", ["Brute-forcing the OTP", "XSS", "CORS bypass", "Nothing"], 0],
        ["f", "What is pre-account takeover?", "Creating/claiming an account for a victim's email before they register, then gaining access when they later sign up or link an identity."],
      ],
    },
    {
      id: "jwt",
      title: "JWT & tokens",
      minutes: 15,
      lesson: `A **JWT** is three base64url parts: \`header.payload.signature\`. The payload is **readable** (not encrypted) — decode it and inspect the claims (\`sub\`, \`role\`, \`exp\`).

### Classic weaknesses to check
- **\`alg: none\`**: the server accepts an unsigned token.
- **Algorithm confusion**: a token signed with RS256 (public/private key) is verified as HS256 using the **public key as the HMAC secret**.
- **Weak HMAC secret**: a guessable secret lets the signature be recreated offline.
- **Unverified claims**: the server trusts \`role\` or \`user_id\` from the payload without binding it to the session.
- **No expiry / not checked**, \`kid\` header path traversal or injection, missing audience/issuer checks.

### How to test
Decode the token, change a claim such as the role or id, and see whether the server still accepts it. If it does, the signature isn't being verified — a critical finding.

### Fix
Verify the signature with a fixed algorithm and a strong secret/correct key, check \`exp\`/\`aud\`/\`iss\`, and never trust claims for authorization without a server-side check.`,
      cards: [
        ["f", "Are the claims in a JWT encrypted?", "No — the payload is only **base64url-encoded** and fully readable. Signing protects integrity, not confidentiality."],
        ["c", "`alg: none` accepted by the server means:", ["Unsigned tokens are trusted — forge any claim", "Strong security", "The token is encrypted", "Nothing exploitable"], 0],
        ["f", "What is JWT algorithm confusion (RS256 → HS256)?", "The server verifies an HS256 token using the **public** RS key as the HMAC secret, so an attacker who has the public key can sign valid tokens."],
        ["c", "Best quick test for JWT signature verification?", ["Edit a claim (role/id) and see if it's still accepted", "Change TLS version", "Add a cookie", "URL-encode the token"], 0],
        ["f", "Why is a weak HMAC secret dangerous for JWTs?", "The signing secret can be guessed/recovered offline, letting an attacker forge valid tokens with any claims."],
        ["c", "Which is a proper JWT defense?", ["Fix the algorithm, verify signature, check exp/aud/iss", "Trust the `role` claim", "Accept `alg:none` for convenience", "Only check the header"], 0],
      ],
    },
    {
      id: "apis",
      title: "REST & GraphQL APIs",
      minutes: 20,
      lesson: `### REST
- Enumerate versions (\`/v1\`, \`/v2\`, \`/internal\`), look for \`swagger.json\`/\`openapi.json\` — a full map of endpoints and parameters.
- Each endpoint is an access-control test (BOLA/BFLA). **BFLA** = Broken Function Level Authorization: a low-priv user calling an admin *function*.
- Mass assignment, excessive data exposure (the API returns more fields than the UI shows — read the raw JSON).

### GraphQL
- One endpoint, many operations. **Introspection** (if enabled) dumps the whole schema:
\`\`\`graphql
{ __schema { types { name fields { name } } } }
\`\`\`
- **Batching**: send many queries/aliases in one request to defeat rate limits (handy and risky — respect the program).
- Authorization is per-resolver; a field that forgets its check leaks data even when the top query is protected.
- Look for sensitive queries/mutations (\`users\`, \`internal\`, \`impersonate\`, \`setRole\`).

### Excessive data exposure
Always read the **raw** API response, not the rendered page. Emails, roles, internal ids, flags and tokens are frequently returned and simply hidden by the front-end.`,
      cards: [
        ["f", "What does BFLA mean?", "**Broken Function Level Authorization** — a lower-privileged user can invoke a higher-privileged *function/endpoint*."],
        ["c", "GraphQL introspection enabled lets you:", ["Dump the full schema (types, queries, mutations)", "Run SQL", "Bypass TLS", "Read cookies"], 0],
        ["f", "What is 'excessive data exposure'?", "An API returns more fields than the UI shows (emails, roles, tokens); reading the raw JSON reveals them."],
        ["c", "Why read the raw JSON instead of the rendered page?", ["The front-end hides fields the API still sends", "It's faster", "To bypass CORS", "No reason"], 0],
        ["f", "Where is authorization enforced in GraphQL?", "Per **resolver/field** — a single field that forgets its check leaks data even if the top-level query is protected."],
        ["c", "`swagger.json` / `openapi.json` gives an attacker:", ["A full map of endpoints and parameters", "The database", "User passwords", "Nothing"], 0],
      ],
    },
    {
      id: "chaining",
      title: "Chaining & reporting",
      minutes: 15,
      lesson: `A great report turns a medium bug into a critical by **chaining** and by communicating impact clearly.

### Chaining examples
- Open redirect + OAuth → steal the \`code\` → account takeover.
- Self-XSS + login/logout CSRF → force the victim into your account, then deliver the XSS.
- IDOR leaking a UUID + an endpoint that trusts that UUID → full read of another account.
- Info leak (email/id) + predictable reset → takeover.

### Writing the report
1. **Title**: \`[Severity] Vuln type in Feature → Impact\`.
2. **Summary**: one paragraph a triager understands in 10 seconds.
3. **Steps to reproduce**: numbered, exact requests, two accounts clearly labelled.
4. **Impact**: what an attacker gains, at what scale. Tie it to the business.
5. **PoC**: short video or screenshots; a script only if it clarifies.
6. **Remediation**: the concrete fix.

### Severity (CVSS, roughly)
Think about confidentiality/integrity/availability, whether auth or user interaction is needed, and scope. Don't inflate — triagers trust calibrated reporters, and reputation is what unlocks private programs.`,
      cards: [
        ["f", "Why chain bugs?", "A low/medium bug plus another can reach critical impact (e.g. open redirect + OAuth → account takeover), which pays far more."],
        ["c", "The most important part of a report for a triager is:", ["Clear impact + exact reproduction steps", "A long tool log", "The CVE number", "Your scanner config"], 0],
        ["f", "How should two accounts appear in reproduction steps?", "Clearly labelled (attacker A, victim B), both owned by you, with the exact requests for each."],
        ["c", "Open redirect on an OAuth `redirect_uri` can lead to:", ["Stealing the auth code → account takeover", "Only a phishing page", "Rate limiting", "CSS injection"], 0],
        ["f", "Why not inflate severity?", "Triagers trust calibrated reporters; your reputation (and invites to private programs) depends on accurate, honest severity."],
        ["c", "A good report title format is:", ["[Severity] Vuln in Feature → Impact", "help me please", "found a bug", "urgent!!!"], 0],
      ],
    },
  ],
};
