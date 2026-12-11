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
      minutes: 15,
      lesson: `HTTP is a **text protocol of requests and responses**. Every bug you will ever report is, at the end, a request that did something it shouldn't.

### Anatomy of a request
\`\`\`http
POST /api/orders/1337 HTTP/1.1
Host: shop.example.com
Cookie: session=eyJ...
Content-Type: application/json

{"quantity": 2}
\`\`\`
- **Method** — GET reads, POST creates, PUT/PATCH update, DELETE removes. Servers often protect GET and forget the others.
- **Host** — which virtual host answers. Changing it can reach internal apps (host-header attacks).
- **Headers** — metadata: cookies, auth tokens, content type, caching.
- **Body** — the data. JSON, form-encoded or multipart (uploads).

### Status codes worth knowing
| Code | Meaning | Hunter's reading |
| --- | --- | --- |
| 200 | OK | Did it return data it shouldn't? |
| 301/302 | Redirect | Open redirect candidates |
| 401 | Not authenticated | No/invalid credentials |
| 403 | Forbidden | Authenticated but blocked — try other methods/paths |
| 404 | Not found | Sometimes used to hide existing resources |
| 405 | Method not allowed | The route exists! |
| 500 | Server error | Your input reached code that didn't expect it |

### Statelessness
HTTP has no memory. Identity is carried in every request (cookie or \`Authorization\` header). That is why **changing an ID in a request** is the core of IDOR testing: the server must re-check authorization every single time.`,
      cards: [
        ["f", "Which HTTP status means *authenticated but not allowed*?", "**403 Forbidden** (401 means not authenticated at all)."],
        ["f", "Why is HTTP called stateless?", "Each request is independent; identity travels in every request (cookie or `Authorization` header), so the server must re-check access on each one."],
        ["c", "A route returns **405 Method Not Allowed** for GET. What does that tell you?", ["The route exists; another method may work", "The route does not exist", "You are rate-limited", "The server is down"], 0, "405 means the endpoint is real — try POST/PUT/PATCH/DELETE."],
        ["c", "Which header decides which virtual host answers the request?", ["`Host`", "`Origin`", "`Referer`", "`Accept`"], 0, "Host-header attacks abuse this to reach other vhosts or poison password-reset links."],
        ["c", "Which method is **idempotent** and meant to fully replace a resource?", ["PUT", "POST", "PATCH", "CONNECT"], 0, "PATCH applies a partial change; POST is not idempotent."],
        ["f", "What does a 500 error usually mean for a hunter?", "Your input reached code that did not expect it — a hint of missing validation worth exploring (injection, type confusion)."],
      ],
    },
    {
      id: "dns-net",
      title: "DNS, TCP/IP & TLS",
      minutes: 15,
      lesson: `### DNS
DNS turns names into addresses. Records you will meet in recon:
- **A / AAAA** — IPv4 / IPv6 address.
- **CNAME** — alias to another name. A CNAME pointing to a deleted cloud resource = **subdomain takeover**.
- **MX** — mail servers. **TXT** — verification strings, SPF/DMARC.
- **NS** — authoritative name servers.

\`\`\`bash
dig +short app.target.com CNAME
dig target.com TXT
\`\`\`

### TCP/IP in one breath
TCP opens a connection with a **three-way handshake** (SYN → SYN/ACK → ACK). Ports identify services: 22 SSH, 53 DNS, 80/443 HTTP(S), 445 SMB, 3306 MySQL, 3389 RDP, 6379 Redis. UDP has no handshake (DNS, SNMP).

### TLS
HTTPS = HTTP inside TLS. TLS gives confidentiality and server authentication via certificates. **Certificate Transparency** logs publish every issued certificate — a goldmine of subdomains (\`crt.sh\`).

### Private ranges
\`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\`, \`127.0.0.0/8\` and \`169.254.169.254\` (cloud metadata) — the targets of SSRF.`,
      cards: [
        ["f", "Which DNS record type is the classic signal for subdomain takeover?", "A **CNAME** pointing to a cloud resource (S3, Heroku, GitHub Pages…) that no longer exists."],
        ["c", "Which service usually listens on TCP **445**?", ["SMB", "RDP", "SSH", "LDAP"], 0, "RDP is 3389, SSH 22, LDAP 389/636."],
        ["c", "Where can you find subdomains from issued certificates?", ["Certificate Transparency logs (crt.sh)", "robots.txt", "WHOIS only", "The `Server` header"], 0],
        ["f", "What is the cloud metadata IP every SSRF hunter knows?", "`169.254.169.254` (AWS, GCP, Azure link-local metadata service)."],
        ["c", "The TCP three-way handshake is:", ["SYN → SYN/ACK → ACK", "ACK → SYN → FIN", "SYN → ACK → RST", "HELLO → KEY → DONE"], 0],
        ["f", "Name the three RFC 1918 private IPv4 ranges.", "`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`."],
      ],
    },
    {
      id: "linux",
      title: "Linux & the shell",
      minutes: 15,
      lesson: `You will live in a terminal. Learn to **chain small tools with pipes**.

### Daily commands
\`\`\`bash
cat subs.txt | sort -u | httpx -silent > live.txt
grep -Eo 'https?://[^"]+' app.js | sort -u
curl -s -i https://target.com/api/me -H "Authorization: Bearer $T"
find / -perm -4000 -type f 2>/dev/null   # SUID binaries
\`\`\`
- \`|\` pipes output into the next command; \`>\` writes, \`>>\` appends; \`2>/dev/null\` hides errors.
- \`grep\`, \`sed\`, \`awk\`, \`cut\`, \`sort -u\`, \`uniq -c\` and \`jq\` (JSON) are your text knives.

### Permissions
\`rwx\` for user/group/others: \`chmod 640 file\` → owner rw, group r, others nothing. **SUID** (\`s\` in \`-rwsr-xr-x\`) runs a binary as its owner — a privilege-escalation favorite.

### Processes and networking
\`ps aux\`, \`ss -tulpn\` (listening ports), \`ip a\`, \`env\` (secrets in variables!), \`/etc/passwd\` (users), \`/etc/shadow\` (hashes, root only).`,
      cards: [
        ["f", "What does `2>/dev/null` do?", "Redirects **stderr** (file descriptor 2) to nowhere, hiding error messages."],
        ["c", "Which command lists listening ports with their processes?", ["`ss -tulpn`", "`ls -la`", "`chmod 777`", "`df -h`"], 0],
        ["f", "What does the SUID bit do?", "The binary runs with the **file owner's** privileges (often root), not the caller's."],
        ["c", "`chmod 640 secret.txt` gives:", ["owner rw, group r, others none", "everyone rw", "owner rwx, others r", "only root can read"], 0],
        ["c", "Which tool is built for querying JSON on the command line?", ["`jq`", "`awk`", "`nc`", "`tee`"], 0],
        ["f", "Command to find SUID binaries on a box?", "`find / -perm -4000 -type f 2>/dev/null`"],
      ],
    },
    {
      id: "sop-cors",
      title: "Cookies, SOP & CORS",
      minutes: 20,
      lesson: `### Same-Origin Policy
An **origin** = scheme + host + port. \`https://a.com\` and \`https://a.com:8443\` are different origins. SOP stops a page from **reading** responses from another origin — it does not stop it from **sending** requests (that is why CSRF exists).

### Cookies and their flags
| Flag | Protects against |
| --- | --- |
| \`HttpOnly\` | JavaScript reading the cookie (limits XSS impact) |
| \`Secure\` | Sending over plain HTTP |
| \`SameSite=Lax/Strict\` | Cross-site sending (CSRF) — Lax is the modern default |
| \`Domain\` / \`Path\` | Scope of the cookie |

### CORS
CORS is a **controlled relaxation** of SOP. The server answers with \`Access-Control-Allow-Origin\`. The dangerous pattern:
\`\`\`http
Access-Control-Allow-Origin: https://evil.com   (reflected from your Origin)
Access-Control-Allow-Credentials: true
\`\`\`
If the server **reflects any Origin with credentials allowed**, evil.com can read the victim's private data. \`*\` cannot be combined with credentials — browsers refuse.

Also test: \`null\` origin (sandboxed iframes), suffix/prefix regex mistakes (\`target.com.evil.com\`, \`eviltarget.com\`).`,
      cards: [
        ["f", "What three parts define an origin?", "**Scheme + host + port**."],
        ["c", "Does SOP stop a page from *sending* a cross-origin POST?", ["No — it only blocks reading the response", "Yes, always", "Only for GET", "Only without cookies"], 0, "That gap is exactly why CSRF is possible."],
        ["c", "Which CORS response is exploitable to steal data?", ["Reflected `Origin` + `Allow-Credentials: true`", "`Allow-Origin: *` without credentials", "No CORS headers at all", "`Vary: Origin`"], 0],
        ["f", "Which cookie flag blocks JavaScript from reading it?", "`HttpOnly`."],
        ["c", "What is the modern browser default for `SameSite` when not set?", ["Lax", "None", "Strict", "Off"], 0],
        ["f", "Name two regex mistakes to test in CORS origin checks.", "Suffix match (`target.com.evil.com`) and prefix/contains match (`eviltarget.com`); also the `null` origin."],
      ],
    },
    {
      id: "encoding",
      title: "Encoding, hashing & crypto",
      minutes: 15,
      lesson: `Confusing these three is a classic beginner mistake.

| | Reversible? | Needs a key? | Example |
| --- | --- | --- | --- |
| **Encoding** | yes | no | Base64, URL, HTML entities, hex |
| **Hashing** | no (one-way) | no | SHA-256, bcrypt, MD5 |
| **Encryption** | yes | yes | AES, RSA |

### Spot them
- Base64: \`A–Z a–z 0–9 + / =\`, length multiple of 4. Base64url uses \`-\` and \`_\` (JWTs!).
- URL encoding: \`%27\` = \`'\`, \`%3C\` = \`<\`. **Double encoding** (\`%2527\`) bypasses naive filters.
- MD5 = 32 hex chars, SHA-1 = 40, SHA-256 = 64. bcrypt starts with \`$2b$\`.

### Why it matters
- Tokens that are only *encoded* (e.g. \`base64({"user":5})\`) can be edited — try changing the ID.
- Fast hashes (MD5/SHA-1) for passwords crack quickly with **hashcat**; bcrypt/argon2 are slow on purpose.
- **HMAC** proves integrity with a secret key. If the key is weak, you can forge (see JWT).`,
      cards: [
        ["c", "Base64 is:", ["Encoding — reversible without a key", "Encryption", "A hash", "A signature"], 0],
        ["f", "How many hex characters does a SHA-256 hash have?", "**64** (MD5 = 32, SHA-1 = 40)."],
        ["c", "Which prefix identifies a bcrypt hash?", ["`$2b$`", "`$6$`", "`0x`", "`sha1:`"], 0, "`$6$` is SHA-512 crypt."],
        ["f", "What is double URL encoding of `'`?", "`%2527` — `%25` is `%`, so it decodes to `%27`, then to `'`. Bypasses filters that decode once."],
        ["c", "A session cookie decodes from Base64 to `{\"uid\":42}`. Best next test?", ["Change uid, re-encode, and see whose data you get", "Ignore it, it is encrypted", "Crack it with hashcat", "Report it as XSS"], 0],
        ["f", "What does HMAC provide?", "**Integrity and authenticity** of a message using a secret key — weak keys allow forgery."],
      ],
    },
  ],
};
