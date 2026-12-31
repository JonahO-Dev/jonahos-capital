// Keys for the two scripts in his Google account. Each key opens one address and nothing else.
// Only a fingerprint of it is kept here, and he can cancel it on the website at any time.
import { setTo } from "./store.js";

const hash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, "0")).join("");
export async function connect(db, kind, off) {
  if (off) return void (await db.prepare("DELETE FROM settings WHERE name IN (?, ?)").bind(kind + "_key", kind).run());
  const key = kind + "_" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]);
  await setTo(db, kind + "_key", await hash(key)).run();
  return { key };
}
export async function opens(db, kind, header) {
  const key = header?.match(/^Bearer ([a-z]+_[\w-]{43})$/)?.[1], known = key?.startsWith(kind + "_") && (await db.prepare("SELECT value FROM settings WHERE name = ?").bind(kind + "_key").first("value").catch(() => null));
  if (!known) return false;
  const [a, b] = [new TextEncoder().encode(await hash(key)), new TextEncoder().encode(known)];
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}
