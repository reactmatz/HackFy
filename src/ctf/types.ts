// CTF engine types. Each lab is a self-contained, emulated target: a mock HTTP API implemented
// in JavaScript that runs entirely in the browser. The user attacks it through the in-app request
// console. A flag string only appears in a response once the exploit actually works, and is then
// verified by SHA-256 (plaintext not stored) — so you can't just read it out of the bundle.

export type Level = "Easy" | "Medium" | "Hard" | "Insane";
export type Category = "IDOR" | "Access Control" | "Business Logic" | "JWT" | "SQLi" | "XSS" | "SSRF" | "Info Disclosure" | "Recon";

export interface MockRequest {
  method: string;
  path: string; // without query string
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown; // parsed JSON when possible, else raw string
  raw: string; // raw body text
}

export interface MockResponse {
  status: number;
  headers?: Record<string, string>;
  body: unknown; // objects are rendered as JSON
}

export interface FlagDef {
  id: string;
  title: string;
  points: number;
  category: Category;
  sha256: string; // hash of the flag string the API reveals on a successful exploit
  hints: string[];
}

export interface Lab {
  id: string;
  title: string;
  company: string; // scenario framing, e.g. "Acme Billing"
  level: Level;
  categories: Category[];
  blurb: string; // one line for the card
  briefing: string; // markdown shown on open
  estMinutes: number;
  modes: Array<"blackbox" | "whitebox">;
  /** Shown only in whitebox mode: leaked source notes and/or starter credentials. */
  whitebox: { credentials?: string; source: string };
  flags: FlagDef[];
  /** The emulated app. Pure function of the request plus a tiny mutable store the engine owns. */
  handle: (req: MockRequest, store: Record<string, unknown>) => MockResponse;
  /** Endpoints to show as a hint of the surface (blackbox still has to find the bug). */
  surface: string[];
  writeup: string; // markdown, unlocked after the first flag is captured
}
