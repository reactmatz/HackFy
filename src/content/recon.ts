import type { Track } from "./types";

export const recon: Track = {
  id: "recon",
  title: "Recon & Tooling",
  tagline: "Map the attack surface before you touch a payload. Most bounties are found by people who looked where others didn't.",
  level: "Core",
  modules: [
    {
      id: "programs",
      title: "Programs, scope & rules",
      minutes: 10,
      lesson: `### Read the policy before anything
- **Scope**: assets listed as in-scope (domains, wildcards like \`*.target.com\`, apps). Anything else is **out of scope** — testing it can get you banned.
- **Out-of-scope vulns**: most programs exclude self-XSS, missing headers without impact, clickjacking on non-sensitive pages, rate limiting, SPF/DMARC, version disclosure.
- **Rules of engagement**: no DoS, no social engineering, no accessing other users' data beyond proof, use your own test accounts, respect rate limits, sometimes a required header (\`X-Bug-Bounty: matt0x01\`).

### Program types
- **VDP** (Vulnerability Disclosure Program): no money, but reputation/points (e.g. the U.S. DoD VDP on HackerOne — great for a first Signal).
- **BBP** (Bug Bounty Program): pays by severity. Private programs come by invitation after good reputation.

### Platforms
HackerOne, Bugcrowd, Intigriti, YesWeHack, and **Immunefi** for web3.

> Golden rule: **prove impact with the minimum access**. Show you *could* read another user's data using two accounts you own.`,
      cards: [
        ["f", "What is the difference between a VDP and a BBP?", "A **VDP** accepts reports without paying (reputation/points); a **BBP** pays bounties by severity."],
        ["c", "Which finding is usually **out of scope** in bug bounty?", ["Missing security headers without impact", "IDOR exposing other users' invoices", "Stored XSS in admin panel", "SQL injection"], 0],
        ["c", "How should you prove an IDOR safely?", ["Use two accounts you own (attacker and victim)", "Download every user's data", "Ask a friend for their password", "Test on production users at random"], 0],
        ["f", "Name the main web3 bug bounty platform.", "**Immunefi** (also Code4rena/Sherlock for audit contests)."],
        ["c", "A program lists `*.target.com` in scope. Is `target-cdn.net` in scope?", ["No — different domain", "Yes, wildcard covers it", "Only on weekends", "Yes, if it belongs to the company"], 0, "Only what is explicitly listed is in scope."],
        ["f", "Why do some programs ask for a custom header like `X-Bug-Bounty`?", "To identify researcher traffic in their logs and tell it apart from real attacks."],
      ],
    },
    {
      id: "subdomains",
      title: "Subdomain & asset discovery",
      minutes: 20,
      lesson: `Bigger surface = more forgotten things = more bugs.

### Passive sources
- **Certificate Transparency** (\`crt.sh\`), passive DNS, search engines, GitHub, Wayback Machine.
\`\`\`bash
subfinder -d target.com -all -silent > subs.txt
curl -s "https://crt.sh/?q=%25.target.com&output=json" | jq -r '.[].name_value' | sort -u
\`\`\`

### Active
- **Brute force / permutations**: \`dnsx\`, \`puredns\`, \`alterx\` (dev-api, api-staging…).
- **Probe what's alive**: \`httpx -title -status-code -tech-detect\`.
- **Ports**: \`naabu\` or \`nmap\` on interesting hosts.

### What to look for
- Staging, dev, admin, internal, old, beta, jenkins, grafana, kibana.
- Different tech stacks on the same company (the acquisition nobody hardened).
- **Subdomain takeover**: CNAME to a deleted service (\`NoSuchBucket\`, "There isn't a GitHub Pages site here"). Verify with the service's fingerprint (see *can-i-take-over-xyz*).

### Wayback / historic URLs
\`waybackurls\`, \`gau\`, \`katana\` reveal old endpoints and parameters that still work.`,
      cards: [
        ["c", "Which tool probes a list of hosts for live HTTP services with titles and tech?", ["`httpx`", "`john`", "`hydra`", "`responder`"], 0],
        ["f", "Name a passive source of subdomains that doesn't touch the target.", "Certificate Transparency logs (`crt.sh`), passive DNS, Wayback, search engines."],
        ["c", "Response `NoSuchBucket` on a subdomain with a CNAME to S3 suggests:", ["Possible subdomain takeover", "SQL injection", "Rate limiting", "Nothing — normal"], 0],
        ["f", "What do `gau` / `waybackurls` give you?", "Historic URLs and parameters from archives — old endpoints that may still work."],
        ["c", "Why do permutation tools (alterx) help?", ["They guess names like `api-staging` from known subdomains", "They crack passwords", "They bypass WAFs", "They find XSS"], 0],
        ["f", "Why are acquisitions interesting targets?", "They often run different, less-hardened stacks that are still in the parent's scope."],
      ],
    },
    {
      id: "content",
      title: "Content discovery & JS analysis",
      minutes: 20,
      lesson: `### Fuzz paths and parameters
\`\`\`bash
ffuf -u https://app.target.com/FUZZ -w raft-medium-words.txt -mc 200,204,301,302,401,403 -ac
ffuf -u "https://app.target.com/api/user?FUZZ=1" -w burp-parameter-names.txt -fs 0
\`\`\`
- \`-ac\` auto-calibrates to filter noise; \`-fs\` filters by size; \`-mc\` matches status codes.
- Interesting files: \`.git/\`, \`.env\`, \`backup.zip\`, \`swagger.json\`, \`/actuator\`, \`/graphql\`, \`robots.txt\`, \`sitemap.xml\`.

### JavaScript is documentation the devs forgot to hide
- Collect JS files (\`katana -jc\`, \`getJS\`), then grep for **endpoints, API keys, feature flags, roles**.
- Look for \`/api/admin\`, \`isAdmin\`, \`role\`, hidden routes in SPA routers, GraphQL operations.
- **Source maps** (\`app.js.map\`) can expose the original source code.
\`\`\`bash
grep -Eo '"/api/[a-zA-Z0-9_/.-]+' main.*.js | sort -u
\`\`\`

### Also check storage
Open DevTools → Application: **localStorage, sessionStorage, cookies, IndexedDB**. Tokens and debug data live there more often than you'd think.`,
      cards: [
        ["c", "In ffuf, what does `-ac` do?", ["Auto-calibrates filters to remove noise", "Adds cookies", "Enables aggressive crawling", "Accepts certificates"], 0],
        ["f", "Why read a site's JavaScript bundles?", "They reveal endpoints, hidden routes, roles, feature flags and sometimes keys the UI never shows."],
        ["c", "Finding `/.git/` exposed lets you:", ["Rebuild source code and history (secrets!)", "Only see the README", "Nothing useful", "Bypass TLS"], 0],
        ["f", "What can a `.map` source map expose?", "The original, unminified source code of the front-end."],
        ["c", "Where in DevTools do you check localStorage and cookies?", ["Application tab", "Console only", "Lighthouse", "Performance"], 0],
        ["f", "Name four high-value files to fuzz for.", "`.env`, `.git/config`, `swagger.json`/`openapi.json`, `/actuator`, backups (`.zip`, `.bak`), `robots.txt`."],
      ],
    },
    {
      id: "proxy",
      title: "Proxy workflow (Caido / Burp)",
      minutes: 15,
      lesson: `An intercepting proxy is the main tool of web hacking. **Caido** (lightweight, modern) and **Burp Suite** do the same core job.

### Core features
| Feature | Caido | Burp |
| --- | --- | --- |
| History of all requests | HTTP History | Proxy → HTTP history |
| Edit & resend | Replay | Repeater |
| Fuzz a position | Automate | Intruder |
| Rewrite traffic | Match & Replace | Match and replace |
| Filter | HTTPQL | Filters / Bambdas |

### Workflow that finds bugs
1. Browse the app **like a user** with two accounts (A and B) in separate containers/profiles.
2. Filter history to the API host; note every request that carries an **ID** or a **role**.
3. Send interesting requests to Replay/Repeater; swap A's session for B's (or remove it).
4. Change methods, IDs, parameters, JSON types (\`"id":5\` → \`"id":[5]\`, \`"5"\`).
5. Use Automate/Intruder for many IDs — respecting the program's rate limits.

### Tips
- Install the proxy's CA certificate to intercept HTTPS.
- Autorize-style extensions automate "replay every request with the low-privilege session".`,
      cards: [
        ["f", "What is the Caido equivalent of Burp Repeater?", "**Replay**."],
        ["c", "Why install the proxy's CA certificate?", ["To intercept and read HTTPS traffic", "To speed up the browser", "To bypass rate limits", "To hide your IP"], 0],
        ["c", "Best setup for access-control testing:", ["Two accounts in separate browser profiles", "One admin account", "Anonymous browsing only", "A VPN"], 0],
        ["f", "What does an Autorize-style extension do?", "Replays every request you make with a lower-privileged (or no) session and flags responses that still succeed."],
        ["c", "Which Caido feature is used to fuzz many values at one position?", ["Automate", "Replay", "Sitemap", "Scope"], 0],
        ["f", "Name two type-juggling mutations to try on a JSON ID.", "`\"id\":5` → `\"id\":\"5\"`, `[5]`, `{\"id\":5}`, `5.0`, or adding a second `id` parameter."],
      ],
    },
  ],
};
