import type { Lab, MockRequest, MockResponse } from "./types";
import { acme } from "./labs/acme";
import { shopflow } from "./labs/shopflow";
import { dataquery } from "./labs/dataquery";
import { load, save, sha256Hex } from "../lib/kv";

export const LABS: Lab[] = [acme, shopflow, dataquery];
export const labById = (id: string) => LABS.find((l) => l.id === id);

// Per-lab mutable state the handlers own (e.g. the mass-assigned role), kept in memory per session.
const STORES: Record<string, Record<string, unknown>> = {};
const storeFor = (labId: string) => (STORES[labId] ??= {});
export const resetLabStore = (labId: string) => { STORES[labId] = {}; };

export interface RunInput {
  method: string;
  url: string; // path + optional ?query
  headers: string; // raw, "Key: Value" per line
  body: string; // raw
}
export interface RunResult extends MockResponse {
  ms: number;
}

function parseHeaders(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of raw.split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function parseUrl(url: string): { path: string; query: Record<string, string> } {
  const qi = url.indexOf("?");
  const path = (qi < 0 ? url : url.slice(0, qi)).trim() || "/";
  const query: Record<string, string> = {};
  if (qi >= 0) {
    for (const pair of url.slice(qi + 1).split("&")) {
      if (!pair) continue;
      const eq = pair.indexOf("=");
      const k = eq < 0 ? pair : pair.slice(0, eq);
      const v = eq < 0 ? "" : pair.slice(eq + 1);
      try {
        query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " "));
      } catch {
        query[k] = v;
      }
    }
  }
  return { path: path.startsWith("/") ? path : `/${path}`, query };
}

export function runRequest(lab: Lab, input: RunInput): RunResult {
  const { path, query } = parseUrl(input.url);
  const raw = input.body ?? "";
  let body: unknown = raw;
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      body = JSON.parse(trimmed);
    } catch {
      body = raw;
    }
  }
  const req: MockRequest = { method: input.method.toUpperCase(), path, query, headers: parseHeaders(input.headers), body, raw };
  const t = performance.now();
  let res: MockResponse;
  try {
    res = lab.handle(req, storeFor(lab.id));
  } catch (e) {
    res = { status: 500, body: { error: "handler crashed", detail: String(e) } };
  }
  return { ...res, ms: Math.max(1, Math.round(performance.now() - t)) };
}

// ------------------------------------------------------------------ progress

export interface LabProgress {
  mode: "blackbox" | "whitebox";
  solved: Record<string, true>; // flagId -> solved
  hints: Record<string, number>; // flagId -> hints revealed
}
type AllCtf = Record<string, LabProgress>;
const KEY = "mantis.ctf";

export const getCtf = (): AllCtf => load<AllCtf>(KEY, {});
export function labProgress(labId: string): LabProgress {
  const all = getCtf();
  return all[labId] ?? { mode: "blackbox", solved: {}, hints: {} };
}
function write(labId: string, p: LabProgress) {
  const all = getCtf();
  all[labId] = p;
  save(KEY, all);
}
export function setMode(labId: string, mode: "blackbox" | "whitebox") {
  write(labId, { ...labProgress(labId), mode });
}
export function revealHint(labId: string, flagId: string): number {
  const p = labProgress(labId);
  p.hints[flagId] = (p.hints[flagId] || 0) + 1;
  write(labId, p);
  return p.hints[flagId];
}
/** Verify a submitted flag against the lab's stored hash; records it solved. */
export async function submitFlag(labId: string, input: string): Promise<{ ok: boolean; flagId?: string; already?: boolean }> {
  const lab = labById(labId);
  if (!lab) return { ok: false };
  const hash = await sha256Hex(input.trim());
  const flag = lab.flags.find((f) => f.sha256 === hash);
  if (!flag) return { ok: false };
  const p = labProgress(labId);
  const already = !!p.solved[flag.id];
  p.solved[flag.id] = true;
  write(labId, p);
  return { ok: true, flagId: flag.id, already };
}

export function ctfStats() {
  let solved = 0, total = 0, points = 0, labsDone = 0;
  const all = getCtf();
  for (const lab of LABS) {
    const sp = all[lab.id]?.solved ?? {};
    let labSolved = 0;
    for (const f of lab.flags) {
      total++;
      if (sp[f.id]) { solved++; points += f.points; labSolved++; }
    }
    if (labSolved === lab.flags.length) labsDone++;
  }
  return { solved, total, points, labsDone, labs: LABS.length };
}
