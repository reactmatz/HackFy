// The gate that unlocks the advanced Solidity / Web3 track. The flag's plaintext is NOT in the
// bundle — only the SHA-256 of it — so the only way in is to actually solve the challenge.
// Solving it exercises the course itself: content discovery (robots.txt), the DevTools habit
// (the console drops a clue when the vault is opened), and encoding (base64 + reverse).

const FLAG_HASH = "43463ccd7585190243d1173284c7e13e15d0ebe9500df569d0407bc14904c599";
const KEY = "mantis.vault.web3"; // unlocked flag persisted here

export const FLAG_PREFIX = "HACKFY{";

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** True if this exact string is the flag. */
export async function checkFlag(input: string): Promise<boolean> {
  const flag = input.trim();
  if (!flag) return false;
  return (await sha256Hex(flag)) === FLAG_HASH;
}

export function isUnlocked(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function unlock(flag: string) {
  try {
    localStorage.setItem(KEY, flag.trim());
  } catch {
    /* ignore */
  }
}

export function relock() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Dropped into the console when the vault modal opens — a real hunter checks DevTools. */
export function dropConsoleClue() {
  const b64 = "fWQza2MwbG51XzNiM3dfbjAxdDF0M3Azcl9uMGMzcl9uMDFzcnVjM3J7WUZLQ0FI";
  // eslint-disable-next-line no-console
  console.log(
    "%cHackFy%c  vault challenge",
    "background:#6d28d9;color:#fff;font-weight:700;padding:2px 8px;border-radius:6px",
    "color:#a78bfa;font-weight:600",
  );
  // eslint-disable-next-line no-console
  console.log(
    [
      "The advanced track is earned, not given.",
      "",
      "Recon first — see what crawlers are told to avoid:  /robots.txt",
      "Then read what you're staring at. Here is the vault ciphertext:",
      "",
      `  ${b64}`,
      "",
      "It is base64 of the flag written backwards.",
      "Decode base64, then reverse the string. Submit it in the modal.",
      "(atob in this console does step one.)",
    ].join("\n"),
  );
}
