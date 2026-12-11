# HackFy

A hacker's study deck. Read short lessons and drill them with spaced repetition to go from web
fundamentals to the bugs that actually pay — **IDOR, broken access control and business logic** —
on the way to pentesting / red-teaming / bug bounty. Everything runs in the browser, no account,
no backend; progress lives in `localStorage`.

Built on top of the MantisQuiz spaced-repetition engine, with a built-in curriculum and a
capture-the-flag gate on the advanced track.

## What's inside

### Learn — the built-in curriculum
Five tracks, each a set of lessons with their own flashcards:

1. **Foundations** — HTTP, DNS/TCP/TLS, Linux & the shell, cookies/SOP/CORS, encoding & hashing.
2. **Recon & Tooling** — programs & scope, subdomain/asset discovery, content & JS analysis, the proxy workflow (Caido / Burp).
3. **Access Control & Logic** *(your focus)* — IDOR/BOLA, broken access control, business logic, XSS, and recognising SQLi & SSRF.
4. **Auth, APIs & Chaining** — authentication flaws, JWT & tokens, REST & GraphQL, chaining bugs & writing reports.
5. **Solidity, Blockchain & Smart Contracts** *(locked — the final level)* — EVM, Solidity security model, DeFi attack surface, Foundry & the audit workflow.

Read a lesson, then hit **Study** to drill its cards with the same Leitner spaced repetition as any
other deck. Each track is also a normal deck in the **Quiz** tab, with per-card notes and progress.

> The content is defensive, recognition-level security education for **authorized** testing and
> learning. It teaches how to spot, prove and report classes of bugs and the fixes to recommend —
> not a weaponized exploit cookbook.

### The vault (capture the flag)
The advanced **Solidity / Blockchain / Smart Contracts** track is locked. You can see the module
titles but the content is blurred behind a golden lock. Click the lock and a modal asks for a flag.

Finding it *is* the graduation exercise — it uses the skills the course teaches:

- **Recon** — the app's `robots.txt` points the way.
- **The DevTools habit** — opening the vault drops the challenge into the browser console.
- **Encoding** — the flag is base64 of itself written backwards.

The flag's plaintext is **not** stored in the app — only its SHA-256 — so the only way in is to
actually solve it. Progressive hints are available in the modal if you get stuck. Once captured, the
track unlocks permanently in that browser.

### Also kept from MantisQuiz
- **Quiz** — import any deck as JSON, study with spaced repetition, per-card notes, **Copy for AI**.
- **Roadmaps**, **Bookmarks**, **Notes** tabs.

## Stack & design
React 19, Vite, TypeScript, Tailwind CSS v4. "Chalk on a blackboard" theme: a flat dark-gray canvas
with no depth, solid colors, a dark-purple accent, thin white chalk strokes on decorative cards, and
real drop shadows on UI elements. No pure white or black.

## Development
```bash
npm install
npm run dev      # dev server
npm run build    # type-check + build to dist/
npm run preview  # serve the build
```

## Deploy
The build is static. On Vercel, import the repo — it builds with `npm run build` / output `dist`.

## Project layout
- `src/content/` — the curriculum: one file per track (`foundations`, `recon`, `web1`, `web2`, `web3`), lessons + cards.
- `src/lib/vault.ts` — the flag gate (hash check, console clue).
- `src/lib/curriculum.ts` — seeds each track into the quiz engine as a deck.
- `src/pages/Learn.tsx` — the curriculum view, lock/blur and the flag modal.
- `src/pages/Quiz.tsx`, `src/lib/*` — the original spaced-repetition engine.
