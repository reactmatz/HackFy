import type { Track } from "./types";

export const recon: Track = {
  id: "recon",
  title: "Recon & Tooling",
  tagline: "Map the attack surface before you touch a payload. Most bounties are found by people who looked where others didn't.",
  level: "Core",
  modules: [
    {
      id: "programs",
      title: "Programs, scope & rules of engagement",
      minutes: 12,
      lesson: `Everything in this course assumes **authorized testing**. The policy is not red tape — it's the contract that makes your work legal and your reports payable. Read it fully before you send a single request.

### Scope — the only place you're allowed to look
- **In-scope assets**: the domains, wildcards (\`*.target.com\`), mobile apps, and IP ranges explicitly listed.
- **Out of scope**: everything else. Testing an out-of-scope asset — even a company-owned one — can get you banned and, in the worst case, is unauthorized access. A wildcard \`*.target.com\` does **not** cover \`target-cdn.net\`; only what's listed counts.
- **Derive carefully**: an in-scope app that calls a third-party API does not put the third party in scope.

### Commonly excluded findings
Most programs won't pay for: self-XSS, missing security headers *without demonstrated impact*, clickjacking on non-sensitive pages, rate-limiting absence, SPF/DMARC nitpicks, verbose version banners, or vulnerabilities requiring a rooted device / physical access. Know the exclusions so you don't waste a week on a dupe.

### Rules of engagement
Typical rules: no DoS or load testing, no social engineering of staff, no automated scanning that hammers production, use **your own test accounts**, never pivot into real users' data beyond the minimum proof, and sometimes attach an identifying header (\`X-Bug-Bounty: <handle>\`) so the blue team can tell research from attack.

### Program types
- **VDP** (Vulnerability Disclosure Program): no money, but reputation/signal — e.g. the U.S. DoD VDP is a great place to earn your first HackerOne reputation.
- **BBP** (Bug Bounty Program): pays by severity (often CVSS-anchored). The best **private** programs arrive by invitation once your stats are solid.

### Platforms
HackerOne, Bugcrowd, Intigriti, YesWeHack for web2; **Immunefi**, Code4rena and Sherlock for web3/smart-contract work.

### The ethic that keeps you paid
> **Prove impact with the minimum access.** Demonstrate that you *could* read another user's record using two accounts you control — then stop. You never need to dump a database to prove a database can be dumped. Over-reaching turns a bounty into an incident.

**Takeaway:** scope and restraint aren't limits on your hacking — they're what separates a researcher from a criminal, and a paid report from a ban.`,
      cards: [
        ["f", "What is the difference between a VDP and a BBP?", "A **VDP** accepts reports without paying (reputation/signal); a **BBP** pays bounties by severity."],
        ["c", "Which finding is usually **out of scope** in bug bounty?", ["Missing security headers without impact", "IDOR exposing other users' invoices", "Stored XSS in admin panel", "SQL injection"], 0],
        ["c", "How should you prove an IDOR safely?", ["Use two accounts you own (attacker and victim), then stop", "Download every user's data", "Ask a friend for their password", "Test on real production users"], 0],
        ["f", "Name the main web3 bug bounty platform.", "**Immunefi** (also Code4rena / Sherlock for audit contests)."],
        ["c", "A program lists `*.target.com` in scope. Is `target-cdn.net` in scope?", ["No — different domain, not listed", "Yes, wildcard covers it", "Only on weekends", "Yes, if it belongs to the company"], 0, "Only what is explicitly listed is in scope."],
        ["f", "Why do some programs ask for a custom header like `X-Bug-Bounty`?", "So their blue team can tell researcher traffic apart from real attacks in their logs."],
        ["f", "State the golden ethic of proving impact.", "Prove it with the **minimum access** — show you *could* access another user's data with accounts you own, then stop. Never over-reach."],
      ],
    },
    {
      id: "subdomains",
      title: "Subdomain & asset discovery",
      minutes: 20,
      lesson: `Attack surface is opportunity. A bigger, older, more sprawling surface means more forgotten apps, unpatched stacks and half-deleted infrastructure — which is where bounties live. Recon is not a warm-up; for many top hunters it *is* the edge.

### Passive discovery (touches public data, not the target)
- **Certificate Transparency** — every issued cert is logged publicly. \`crt.sh\`, \`certspotter\`.
- **Passive DNS & aggregators** — \`subfinder\`, \`amass\` pull from dozens of sources (VirusTotal, SecurityTrails, etc.).
- **Code & docs** — GitHub/GitLab search for the org, Postman collections, Swagger links.
- **Archives** — the Wayback Machine remembers hosts that no longer resolve from the homepage.
\`\`\`bash
subfinder -d target.com -all -silent | sort -u > subs.txt
curl -s "https://crt.sh/?q=%25.target.com&output=json" | jq -r '.[].name_value' | sort -u >> subs.txt
\`\`\`

### Active discovery (you query the target's DNS directly)
- **Brute force & permutations**: \`puredns\`/\`dnsx\` with a resolver list; \`alterx\` generates \`api-staging\`, \`dev-api\`, \`admin2\` from known names.
- **Probe what's alive**: \`httpx\` tags live hosts with titles, status codes and tech.
- **Ports & services**: \`naabu\` then \`nmap -sV\` on the interesting hosts.
\`\`\`bash
cat subs.txt | httpx -silent -title -status-code -tech-detect > live.txt
\`\`\`

### What you're hunting in the list
- Environment leaks: \`staging\`, \`dev\`, \`uat\`, \`qa\`, \`internal\`, \`old\`, \`beta\`, \`legacy\`.
- Ops/dashboards: \`jenkins\`, \`grafana\`, \`kibana\`, \`gitlab\`, \`sonarqube\`, \`phpmyadmin\`.
- **Mismatched stacks** — a subdomain on a totally different framework is often an **acquisition** nobody hardened, still inside scope.

### Subdomain takeover
A subdomain with a dangling **CNAME** to a deleted cloud resource is claimable. Signals: \`NoSuchBucket\` (S3), *"There isn't a GitHub Pages site here"*, Heroku's "no such app". Confirm against the service fingerprint (the community *can-i-take-over-xyz* list) and prove it by serving a benign marker file — never host anything malicious.

### Mine the archives
\`gau\`, \`waybackurls\` and \`katana\` surface historic URLs and parameters. Old endpoints frequently still work and are far less tested than the shiny new UI.

**Takeaway:** the hunters who win recon aren't luckier — they enumerate passively *and* actively, then look hard at the ugly, old, mismatched hosts everyone else ignored.`,
      cards: [
        ["c", "Which tool probes a list of hosts for live HTTP services with titles and tech?", ["`httpx`", "`john`", "`hydra`", "`responder`"], 0],
        ["f", "Name two passive subdomain sources that don't touch the target.", "Certificate Transparency (`crt.sh`), passive DNS aggregators (subfinder/amass), GitHub search, and the Wayback Machine."],
        ["c", "Response `NoSuchBucket` on a subdomain CNAME'd to S3 suggests:", ["Possible subdomain takeover", "SQL injection", "Rate limiting", "Nothing — normal"], 0],
        ["f", "How do you safely *prove* a subdomain takeover?", "Claim the dangling resource and serve a benign marker file (e.g. your handle) — never host malicious content."],
        ["c", "Why do permutation tools like `alterx` help?", ["They generate names like `api-staging` from known subdomains", "They crack passwords", "They bypass WAFs", "They find XSS"], 0],
        ["f", "Why are acquisitions interesting targets?", "They often run different, less-hardened stacks that are still within the parent company's scope."],
        ["c", "What's the value of `gau`/`waybackurls` output?", ["Historic endpoints & params that are under-tested but may still work", "Live subdomains only", "Password hashes", "TLS certs"], 0],
      ],
    },
    {
      id: "content",
      title: "Content discovery & JS analysis",
      minutes: 20,
      lesson: `Once you know *which* hosts exist, map *what's on them*. Half of an app's real surface is never linked from the UI — it's in forgotten paths, API routes and the JavaScript the frontend ships to your browser.

### Fuzz paths and parameters
\`\`\`bash
ffuf -u https://app.target.com/FUZZ -w raft-medium-words.txt -mc 200,204,301,302,401,403 -ac
ffuf -u "https://app.target.com/api/user?FUZZ=1" -w burp-parameter-names.txt -fs 0
\`\`\`
- \`-mc\` matches status codes (note: **401/403 are interesting** — the thing exists, you're just blocked).
- \`-ac\` auto-calibrates to filter the app's default/noise responses; \`-fs\` filters by response size.
- High-value targets: \`.git/\`, \`.env\`, \`.svn/\`, \`backup.zip\`/\`.bak\`/\`.old\`, \`swagger.json\`/\`openapi.json\`, \`/actuator\` (Spring), \`/graphql\`, \`/.well-known/\`, \`robots.txt\`, \`sitemap.xml\`, \`/debug\`, \`/metrics\`.

### JavaScript is the documentation devs forgot to hide
A single-page app ships its entire route table and API contract to the client. Collect every bundle, then read it:
\`\`\`bash
katana -u https://app.target.com -jc -silent | grep '\\.js$' | sort -u   # find JS
grep -Eo '"/api/[a-zA-Z0-9_/.-]+' main.*.js | sort -u                    # pull endpoints
\`\`\`
Grep JS for: \`/api/admin\`, \`isAdmin\`, \`role\`, \`feature\`, \`internal\`, GraphQL operation names, S3 bucket names, and third-party keys. **Source maps** (\`app.js.map\`) can reconstruct the original, unminified source — read it like a codebase.

### Don't forget client storage
DevTools → **Application**: \`localStorage\`, \`sessionStorage\`, cookies and IndexedDB. Access tokens, debug flags, feature toggles and even other users' cached data turn up here more often than you'd expect. A token in \`localStorage\` (readable by any XSS) is itself worth noting.

### Turn discovery into a map
Keep a running list: every endpoint, the method(s) it answers, whether it needs auth, and whether it takes an **ID** or a **role**. That map is the input to the entire next part (Access Control). Content discovery isn't the finding — it's the terrain you'll attack.

**Takeaway:** the UI shows you the front door. Fuzzing and JS analysis show you the other twelve doors nobody meant to leave unlocked.`,
      cards: [
        ["c", "In ffuf, what does `-ac` do?", ["Auto-calibrates filters to remove the app's noise responses", "Adds cookies", "Enables aggressive crawling", "Accepts certificates"], 0],
        ["f", "Why read a site's JavaScript bundles?", "An SPA ships its route table and API contract to the client — JS reveals endpoints, hidden routes, roles, feature flags and sometimes keys the UI never shows."],
        ["c", "Finding `/.git/` exposed lets you:", ["Rebuild source code and history (often with secrets)", "Only see the README", "Nothing useful", "Bypass TLS"], 0],
        ["f", "What can a `.map` source map expose?", "The original, unminified front-end source code — readable like the real repo."],
        ["c", "Why keep 401/403 responses in your fuzzing matches?", ["They prove the resource exists — you're just blocked, so it's worth attacking", "They're errors, ignore them", "They mean rate limiting", "They're always false positives"], 0],
        ["c", "Where in DevTools do you check localStorage, cookies and IndexedDB?", ["Application tab", "Console only", "Lighthouse", "Performance"], 0],
        ["f", "Name four high-value files to fuzz for.", "`.env`, `.git/config`, `swagger.json`/`openapi.json`, `/actuator`, and backups (`.zip`/`.bak`/`.old`)."],
      ],
    },
    {
      id: "proxy",
      title: "Proxy workflow (Caido / Burp)",
      minutes: 16,
      lesson: `An **intercepting proxy** is the primary instrument of web hacking. It sits between your browser and the target, logging and letting you edit every request. **Caido** (modern, lightweight) and **Burp Suite** (the industry standard) do the same core job — pick one and get fluent.

### The core features, by name
| Job | Caido | Burp |
| --- | --- | --- |
| Full request history | HTTP History | Proxy → HTTP history |
| Edit & resend one request | Replay | Repeater |
| Fuzz a position across a wordlist | Automate | Intruder |
| Rewrite traffic on the fly | Match & Replace | Match and replace |
| Query/filter history | HTTPQL | Filters / Bambdas |
| Map the app | Sitemap | Target → Site map |

### Setup
Install the proxy's **CA certificate** in your browser/OS so it can intercept HTTPS (otherwise you only see TLS gibberish). Set a scope so you don't log unrelated traffic. Use a dedicated browser profile.

### The workflow that actually finds bugs
1. **Browse like a user** with **two accounts** (A = attacker, B = victim) in separate profiles/containers, so each has its own session.
2. Filter history to the API host. Flag every request that carries an **ID** (\`/orders/1337\`, \`?user=42\`) or a **role/privilege** field.
3. Send interesting requests to **Replay/Repeater**. Now mutate one thing at a time:
   - Swap A's session cookie/token for B's — or remove it entirely.
   - Change the ID to B's resource (IDOR), or an admin resource.
   - Change the method (GET→PUT/DELETE), add parameters, or juggle JSON types (\`"id":5\` → \`"5"\`, \`[5]\`, \`{"id":5}\`).
4. For many IDs, use **Automate/Intruder** — but **respect the program's rate limits**; throttle and cap your requests.

### Automate the boring half
An **Autorize-style** extension replays every request you make with the *low-privilege* (or empty) session and flags any that still return 200 with real data — turning access-control testing into a background check instead of manual repetition.

**Takeaway:** the proxy turns a website back into what it really is — a stream of editable requests. Two accounts, Replay, and "change one value at a time" is the loop that uncovers most access-control bounties.`,
      cards: [
        ["f", "What is the Caido equivalent of Burp Repeater?", "**Replay** — edit and resend a single request."],
        ["c", "Why install the proxy's CA certificate?", ["To intercept and read HTTPS traffic", "To speed up the browser", "To bypass rate limits", "To hide your IP"], 0],
        ["c", "Best setup for access-control testing:", ["Two accounts (attacker + victim) in separate browser profiles", "One admin account", "Anonymous browsing only", "A VPN"], 0],
        ["f", "What does an Autorize-style extension do?", "Replays every request with a lower-privileged (or no) session and flags responses that still succeed — automating IDOR/BAC checks."],
        ["c", "Which Caido feature fuzzes many values at one position?", ["Automate", "Replay", "Sitemap", "Scope"], 0],
        ["f", "Name three type-juggling mutations to try on a JSON `\"id\":5`.", "`\"5\"` (string), `[5]` (array), `{\"id\":5}` (object), `5.0`, or a duplicate `id` parameter."],
        ["c", "What must you respect when using Automate/Intruder on a program?", ["The program's rate limits — throttle and cap requests", "Nothing, go as fast as possible", "Only the UI", "The lunch hour"], 0],
      ],
    },
  ],
};
