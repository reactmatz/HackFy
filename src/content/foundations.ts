import type { Track } from "./types";

export const foundations: Track = {
  id: "foundations",
  title: "Foundations",
  tagline: "How the web, networks and Linux actually work — the ground every bug stands on.",
  level: "Foundation",
  modules: [
    {
      id: "http",
      title: "HTTP in depth",
      minutes: 18,
      lesson: `HTTP is a **text protocol of requests and responses**. Every bug you will ever report is, at the bottom, a request that did something it shouldn't. Before you can break a web app you have to *see* it as a stream of these messages — not as buttons and pages.

### Anatomy of a request
\`\`\`http
POST /api/orders/1337 HTTP/1.1
Host: shop.example.com
Cookie: session=eyJ...
Authorization: Bearer eyJhbGci...
Content-Type: application/json
User-Agent: Mozilla/5.0
Content-Length: 16

{"quantity": 2}
\`\`\`
Read it top to bottom:
- **Request line** — \`METHOD PATH VERSION\`. The path can carry data in the *query string* (\`/search?q=x\`).
- **Method** — GET reads, POST creates, PUT/PATCH update, DELETE removes, OPTIONS/HEAD probe. Teams often protect GET and forget that the same route answers POST, PUT or DELETE.
- **Host** — which virtual host should answer. Change it and you may reach an internal app sharing the IP (host-header attacks, password-reset poisoning).
- **Headers** — metadata: identity (\`Cookie\`, \`Authorization\`), body shape (\`Content-Type\`), caching, \`Origin\`/\`Referer\`, custom \`X-\` flags.
- **Body** — the payload. JSON, \`application/x-www-form-urlencoded\`, or \`multipart/form-data\` for uploads.

### Anatomy of a response
\`\`\`http
HTTP/1.1 200 OK
Content-Type: application/json
Set-Cookie: session=...; HttpOnly; Secure
X-Powered-By: Express

{"id":1337,"owner":"u-42","total":"19.90"}
\`\`\`
The **status line**, response headers (tech fingerprints, cookie flags, security headers) and the body. Hunters read every header — \`X-Powered-By\`, \`Server\`, framework cookies and error pages all leak the stack.

### Methods and safety
| Method | Safe? | Idempotent? | Note |
| --- | --- | --- | --- |
| GET | yes | yes | Should never change state. If it does, that's a bug. |
| POST | no | no | Creates / triggers actions. |
| PUT | no | yes | Full replace of a resource. |
| PATCH | no | no | Partial update. |
| DELETE | no | yes | Removes a resource. |

**Method tampering** is a first reflex: if \`POST /admin/users\` is blocked, try \`PUT\`, \`PATCH\`, a lowercase \`post\`, or \`X-HTTP-Method-Override: PUT\`. Access filters that match on one method sometimes ignore the others.

### Status codes worth knowing
| Code | Meaning | Hunter's reading |
| --- | --- | --- |
| 200 | OK | Did it return data it shouldn't? |
| 201 | Created | Your write landed. |
| 301/302 | Redirect | Open-redirect candidate; follow the \`Location\`. |
| 400 | Bad request | Your input broke a parser — probe further. |
| 401 | Unauthenticated | No/invalid credentials. |
| 403 | Forbidden | Authenticated but blocked — try other methods, paths, headers. |
| 404 | Not found | Sometimes hides a resource that *does* exist. |
| 405 | Method not allowed | **The route exists** — just not for that verb. |
| 429 | Too many requests | Rate limited; look for ways around it. |
| 500 | Server error | Your input reached code that didn't expect it. |

### Statelessness is the whole game
HTTP has **no memory**. The server forgets you the instant it answers. So your identity rides along in *every* request — a cookie or a bearer token. That single fact is why **changing an ID in a request** is the heart of access-control testing: because there is no session "state" tying you to your own data, the server must re-check *on every request* that you're allowed to touch what you asked for. When it forgets, you get IDOR.

**Takeaway:** stop thinking in pages. Put a proxy in the middle, watch the raw requests, and ask of each one: what would happen if I changed this value, this method, or this header?`,
      cards: [
        ["f", "Which HTTP status means *authenticated but not allowed*?", "**403 Forbidden** (401 means not authenticated at all)."],
        ["f", "Why is HTTP called stateless, and why does it matter for access control?", "Each request is independent; identity travels in every request. The server must re-check authorization on *every* request — when it forgets, you get IDOR."],
        ["c", "A route returns **405 Method Not Allowed** for GET. What does that tell you?", ["The route exists; another method may work", "The route does not exist", "You are rate-limited", "The server is down"], 0, "405 means the endpoint is real — try POST/PUT/PATCH/DELETE."],
        ["c", "Which header decides which virtual host answers the request?", ["`Host`", "`Origin`", "`Referer`", "`Accept`"], 0, "Host-header attacks abuse this to reach other vhosts or poison password-reset links."],
        ["c", "Which method is **idempotent** and meant to fully replace a resource?", ["PUT", "POST", "PATCH", "CONNECT"], 0, "PATCH applies a partial change; POST is not idempotent."],
        ["f", "What is 'method tampering' and when do you try it?", "When a verb is blocked (e.g. POST 403), retry the same path with PUT/PATCH/DELETE, odd casing, or `X-HTTP-Method-Override` — filters that match one method often miss the others."],
        ["f", "What does a 500 error usually mean for a hunter?", "Your input reached code that didn't expect it — a hint of missing validation worth exploring (injection, type confusion)."],
        ["c", "A GET request changes server state (deletes an item). Why is that notable?", ["GET should be safe/side-effect-free — it enables CSRF and cache issues", "It's fine, GET can do anything", "It means the site is fast", "It only matters for POST"], 0],
      ],
    },
    {
      id: "dns-net",
      title: "DNS, TCP/IP & TLS",
      minutes: 16,
      lesson: `Recon lives on the network layer. You can't map an attack surface you don't understand.

### DNS — names into addresses
Every target starts as a name. DNS resolves it, and each record type tells you something:
- **A / AAAA** — IPv4 / IPv6 address of a host.
- **CNAME** — an alias pointing at another name. A CNAME pointing at a **deleted cloud resource** (S3 bucket, Heroku app, GitHub Pages site) is the classic **subdomain takeover** — you register the dangling target and own the subdomain.
- **MX** — mail servers. **TXT** — verification strings, SPF, DKIM, DMARC (email-spoofing posture lives here).
- **NS** — authoritative name servers. **SOA** — zone metadata.
\`\`\`bash
dig +short app.target.com            # A record
dig +short app.target.com CNAME      # alias → takeover check
dig target.com TXT                   # SPF/DMARC, verifications
dig target.com NS                    # who runs the zone
\`\`\`

### How a page load really happens
1. **DNS** resolves \`target.com\` → IP.
2. **TCP** three-way handshake: \`SYN → SYN/ACK → ACK\` opens the connection.
3. **TLS** handshake negotiates keys and presents the server certificate.
4. **HTTP** request/response flows inside the encrypted tunnel.
Knowing the steps tells you where things can break — DNS rebinding, TLS misconfig, HTTP smuggling all target one of these stages.

### Ports = services
TCP ports identify what's listening. Memorize the hot ones:
\`22\` SSH · \`25\` SMTP · \`53\` DNS · \`80/443\` HTTP(S) · \`445\` SMB · \`1433\` MSSQL · \`3306\` MySQL · \`3389\` RDP · \`5432\` Postgres · \`6379\` Redis · \`9200\` Elasticsearch · \`27017\` MongoDB.
UDP (\`53\` DNS, \`161\` SNMP) has no handshake. An exposed \`6379\` or \`9200\` with no auth is an instant finding.

### TLS and certificates
HTTPS is HTTP wrapped in TLS: confidentiality plus **server authentication** via an X.509 certificate signed by a trusted CA. For a hunter the gold is **Certificate Transparency** — every certificate a CA issues is published to public logs. Query \`crt.sh\` and you get a list of hostnames the target asked certs for, including staging and internal-sounding subdomains:
\`\`\`bash
curl -s 'https://crt.sh/?q=%25.target.com&output=json' | jq -r '.[].name_value' | sort -u
\`\`\`

### Private ranges and metadata
Internal addresses never route on the public internet:
\`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\`, loopback \`127.0.0.0/8\`, and the cloud metadata address \`169.254.169.254\`. These are exactly the destinations an **SSRF** tries to reach from inside — recognizing them in a URL field is half the battle.

**Takeaway:** before touching the app, enumerate its DNS and certs. Most "hidden" surface was never hidden — it was just never looked up.`,
      cards: [
        ["f", "Which DNS record type is the classic signal for subdomain takeover?", "A **CNAME** pointing to a cloud resource (S3, Heroku, GitHub Pages…) that no longer exists — register the dangling target and you own the subdomain."],
        ["c", "Which service usually listens on TCP **6379**, and why care?", ["Redis — often exposed with no auth", "RDP", "SSH", "LDAP"], 0, "An open, unauthenticated Redis/Elasticsearch is an instant finding."],
        ["c", "Where do you find subdomains from issued certificates?", ["Certificate Transparency logs (crt.sh)", "robots.txt", "WHOIS only", "The `Server` header"], 0],
        ["f", "What is the cloud metadata IP every SSRF hunter recognizes?", "`169.254.169.254` (AWS/GCP/Azure link-local metadata service)."],
        ["c", "Order of a page load after DNS resolves:", ["TCP handshake → TLS handshake → HTTP", "HTTP → TLS → TCP", "TLS → HTTP → TCP", "HTTP → TCP → DNS"], 0],
        ["f", "Name the three RFC 1918 private IPv4 ranges.", "`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`."],
        ["c", "Which DNS records tell you about email-spoofing posture?", ["TXT (SPF/DKIM/DMARC)", "A/AAAA", "NS", "CNAME"], 0],
      ],
    },
    {
      id: "linux",
      title: "Linux & the shell",
      minutes: 16,
      lesson: `You will live in a terminal. The skill isn't memorizing commands — it's **chaining small tools with pipes** so each one does one job well.

### The pipe mindset
\`\`\`bash
cat subs.txt | sort -u | httpx -silent > live.txt      # dedupe, probe, save
grep -Eo 'https?://[^"]+' app.js | sort -u              # pull URLs out of JS
curl -s -i https://target.com/api/me -H "Authorization: Bearer $T"
\`\`\`
- \`|\` feeds one command's output into the next; \`>\` writes a file, \`>>\` appends.
- \`2>/dev/null\` throws away **stderr** (fd 2) so errors don't clutter output.
- Your text knives: \`grep\` (search), \`sed\` (substitute), \`awk\` (columns/logic), \`cut\`, \`sort -u\`, \`uniq -c\` (count), and \`jq\` for JSON.
- \`$(...)\` runs a command and substitutes its output; \`$VAR\` expands a variable (great for tokens).

### Files and permissions
Unix permissions are \`rwx\` for **user / group / others**, written as digits (r=4, w=2, x=1):
- \`chmod 640 secret\` → owner rw, group r, others nothing.
- \`chmod 600 id_rsa\` → private keys should be owner-only.
The **SUID** bit (\`s\` in \`-rwsr-xr-x\`) makes a binary run as its *owner*, not the caller — if a root-owned SUID binary is misused, that's local privilege escalation. That's why hunters enumerate them:
\`\`\`bash
find / -perm -4000 -type f 2>/dev/null   # SUID binaries
\`\`\`

### Where secrets hide on a box
- \`env\` — environment variables often hold API keys and DB passwords.
- \`/etc/passwd\` — user accounts (world-readable). \`/etc/shadow\` — password hashes (root only).
- \`~/.bash_history\`, \`~/.ssh/\`, \`~/.aws/credentials\`, \`.git/config\`, \`.env\` files.
- \`ps aux\` — running processes (and sometimes passwords in command lines).
- \`ss -tulpn\` — listening ports and their processes. \`ip a\` — interfaces and internal IPs.

### Why this matters for web hunting
Even a pure web bug often ends on a Linux host: an SSRF that reads \`/etc/passwd\`, a path traversal that grabs \`.env\`, an RCE that drops you in a shell. Reading output like \`uid=33(www-data)\` and knowing what you can and can't reach from there is what turns "interesting response" into "scoped, reportable impact."

**Takeaway:** fluency in the shell is leverage. The hunters who move fast aren't typing more — they're piping the right four tools together.`,
      cards: [
        ["f", "What does `2>/dev/null` do?", "Redirects **stderr** (file descriptor 2) to nowhere, hiding error messages so clean output flows through the pipe."],
        ["c", "Which command lists listening ports with their processes?", ["`ss -tulpn`", "`ls -la`", "`chmod 777`", "`df -h`"], 0],
        ["f", "What does the SUID bit do, and why do hunters enumerate SUID binaries?", "The binary runs with the **file owner's** privileges (often root). A misusable root-owned SUID binary is a local privilege-escalation path."],
        ["c", "`chmod 640 secret.txt` gives:", ["owner rw, group r, others none", "everyone rw", "owner rwx, others r", "only root can read"], 0],
        ["c", "Which file holds password hashes and is readable only by root?", ["`/etc/shadow`", "`/etc/passwd`", "`~/.bashrc`", "`/etc/hosts`"], 0, "`/etc/passwd` lists users but is world-readable."],
        ["f", "Name three places credentials commonly hide on a Linux host.", "`env` variables, `~/.ssh/` & `~/.aws/credentials`, and `.env` / `.git/config` files (also `~/.bash_history`)."],
        ["f", "Command to find SUID binaries on a box?", "`find / -perm -4000 -type f 2>/dev/null`"],
      ],
    },
    {
      id: "sop-cors",
      title: "Cookies, sessions, SOP & CORS",
      minutes: 20,
      lesson: `The browser's security model decides what a page is allowed to do. Half of web bug classes are really "the model was relaxed in a way the developer didn't intend."

### Sessions: how the server remembers you
Because HTTP is stateless, the server issues a credential after login and the browser replays it:
- **Session cookie** — an opaque ID; the real state lives server-side. Invalidating it server-side logs you out.
- **Token (JWT etc.)** — self-contained; the server trusts the signature instead of a lookup. Harder to revoke.
Whichever it is, *that value is your identity*. Stealing it (XSS, sniffing, leakage in logs/URLs) = account takeover.

### Same-Origin Policy (SOP)
An **origin** = \`scheme + host + port\`. \`https://a.com\`, \`http://a.com\` and \`https://a.com:8443\` are three different origins. SOP stops a page from **reading** responses from another origin. Crucially, it does **not** stop a page from *sending* a request — your browser will happily POST to another site with your cookies attached. That gap is exactly why **CSRF** exists.

### Cookie flags — the defensive dials
| Flag | Protects against |
| --- | --- |
| \`HttpOnly\` | JavaScript reading the cookie (limits XSS → token theft) |
| \`Secure\` | Sending the cookie over plain HTTP |
| \`SameSite=Lax/Strict\` | Cross-site sending (CSRF). \`Lax\` is the modern default |
| \`Domain\` / \`Path\` | How broadly the cookie is scoped |
Missing \`HttpOnly\` turns a small XSS into session theft. Missing/weak \`SameSite\` reopens CSRF. Always note these in a report.

### CORS — a controlled relaxation of SOP
CORS lets a server *opt in* to cross-origin reads by answering with \`Access-Control-Allow-Origin\`. The dangerous misconfiguration:
\`\`\`http
Access-Control-Allow-Origin: https://evil.com     ← reflected from the request's Origin
Access-Control-Allow-Credentials: true
\`\`\`
If the server **reflects whatever Origin you send** *and* allows credentials, then \`evil.com\` can make the victim's browser fetch their private data and read it. Note the guardrail: \`Allow-Origin: *\` **cannot** be combined with \`Allow-Credentials: true\` — browsers refuse — so attackers hunt for the *reflection* pattern instead.

Things to test on an origin allowlist:
- \`null\` origin (sandboxed iframes, some redirects send it).
- **Suffix** matches: does \`target.com.evil.com\` pass a naive "endsWith"?
- **Substring** matches: does \`eviltarget.com\` pass a "contains target.com"?
- Trailing-dot and case tricks.

### Putting it together
SOP is the wall; cookies decide what rides along; CORS and \`SameSite\` are the controlled gaps. When you see a cross-origin data read, the question is always: *who did the server agree to share with, and did it validate that agreement properly?*

**Takeaway:** read the \`Set-Cookie\` flags and the CORS headers on every app. They tell you which classic bugs (XSS→theft, CSRF, cross-origin leak) are even possible before you write a single payload.`,
      cards: [
        ["f", "What three parts define an origin?", "**Scheme + host + port** — differ in any one and it's a different origin."],
        ["c", "Does SOP stop a page from *sending* a cross-origin POST?", ["No — it only blocks reading the response", "Yes, always", "Only for GET", "Only without cookies"], 0, "That gap is exactly why CSRF is possible."],
        ["c", "Which CORS response is exploitable to steal data?", ["Reflected `Origin` + `Allow-Credentials: true`", "`Allow-Origin: *` without credentials", "No CORS headers at all", "`Vary: Origin`"], 0],
        ["f", "Why can't `Access-Control-Allow-Origin: *` be combined with credentials?", "Browsers refuse that combination — so attackers hunt for servers that *reflect* the request Origin with `Allow-Credentials: true` instead."],
        ["f", "Which cookie flag blocks JavaScript from reading it, and what attack does that blunt?", "`HttpOnly` — it stops an XSS from stealing the session cookie."],
        ["c", "What is the modern browser default for `SameSite` when not set?", ["Lax", "None", "Strict", "Off"], 0],
        ["f", "Name two allowlist regex mistakes to test in a CORS origin check.", "Suffix match (`target.com.evil.com`) and substring/contains match (`eviltarget.com`); also the `null` origin."],
        ["c", "Server-side session vs JWT — which is easier to revoke instantly?", ["Server-side session (delete it server-side)", "JWT", "Both equally", "Neither can be revoked"], 0],
      ],
    },
    {
      id: "encoding",
      title: "Encoding, hashing & crypto",
      minutes: 15,
      lesson: `Confusing encoding, hashing and encryption is the classic beginner mistake — and it leads straight to wrong conclusions about what you're looking at.

| | Reversible? | Needs a key? | Purpose | Examples |
| --- | --- | --- | --- | --- |
| **Encoding** | yes | no | representation | Base64, URL, HTML entities, hex |
| **Hashing** | no (one-way) | no | integrity / fingerprint | SHA-256, bcrypt, MD5 |
| **Encryption** | yes | yes | confidentiality | AES, RSA, ChaCha20 |

### Recognize them on sight
- **Base64**: alphabet \`A–Z a–z 0–9 + /\`, padded with \`=\`, length a multiple of 4. **Base64url** swaps \`+/\` for \`-_\` and drops padding — that's what JWT parts use.
- **URL encoding**: \`%27\` = \`'\`, \`%3C\` = \`<\`, \`%20\` = space. **Double encoding** (\`%2527\` → \`%27\` → \`'\`) slips past filters that decode only once.
- **Hash lengths**: MD5 = 32 hex, SHA-1 = 40, SHA-256 = 64. bcrypt starts \`$2b$\`, SHA-512-crypt starts \`$6$\`.

### Why each one matters to a hunter
- **"Encrypted" that's only encoded.** A token that decodes from Base64 to \`{"uid":5,"role":"user"}\` isn't protected — it's *displayed differently*. Change the id or role, re-encode, replay. This is the entire idea behind the Acme CTF lab.
- **Fast hashes for passwords.** MD5/SHA-1 over passwords crack fast with wordlists and GPUs (hashcat). bcrypt/argon2/scrypt are deliberately slow — seeing a fast hash protecting passwords is itself a finding.
- **Integrity via HMAC.** \`HMAC(key, message)\` proves a message wasn't tampered with — *if the key is strong*. A weak/guessable key means you can forge valid signatures. That is precisely the JWT \`alg:HS256\` weak-secret attack you'll meet later.
- **Encoding ≠ security.** Hiding an id as hex or Base64 is obscurity, not access control. Always decode "random-looking" values before assuming they're safe.

### A quick workflow
1. See an opaque value → try to decode it (Base64 → JSON? hex? URL?).
2. If it decodes to structured data you can read, it's probably tamperable — test it.
3. If it's a signature/hash, note the algorithm and whether the secret could be weak.

**Takeaway:** decode before you theorize. Half of "secure tokens" are just JSON wearing a Base64 coat — and the coat comes off in one command.`,
      cards: [
        ["c", "Base64 is:", ["Encoding — reversible without a key", "Encryption", "A hash", "A signature"], 0],
        ["f", "How many hex characters does a SHA-256 hash have?", "**64** (MD5 = 32, SHA-1 = 40)."],
        ["c", "Which prefix identifies a bcrypt hash?", ["`$2b$`", "`$6$`", "`0x`", "`sha1:`"], 0, "`$6$` is SHA-512 crypt."],
        ["f", "What is double URL encoding of `'`, and why use it?", "`%2527` — `%25` decodes to `%`, giving `%27`, then `'`. It bypasses filters that URL-decode only once."],
        ["c", "A session cookie decodes from Base64 to `{\"uid\":42}`. Best next test?", ["Change uid, re-encode, and see whose data you get", "Ignore it, it is encrypted", "Crack it with hashcat", "Report it as XSS"], 0],
        ["f", "What does HMAC provide, and what breaks it?", "**Integrity and authenticity** of a message using a secret key — a weak/guessable key lets you forge valid signatures (see JWT HS256)."],
        ["c", "Why is bcrypt preferred over SHA-1 for storing passwords?", ["It's deliberately slow, resisting fast GPU cracking", "It's reversible", "It's shorter", "It needs no salt"], 0],
      ],
    },
  ],
};
