// One owner, one key. The key is a Cloudflare secret that never reaches this code's
// files, the browser's storage, an address or a log.
const bytes = (s) => new TextEncoder().encode(s);
const KEEP = 30 * 864e5;
export const ready = (env) => /^[a-f0-9]{64}$/.test(env.OWNER_KEY ?? "");

export async function sameKey(env, given) {
  const [a, b] = await Promise.all([env.OWNER_KEY, String(given ?? "").trim().toLowerCase()].map((s) => crypto.subtle.digest("SHA-256", bytes(s))));
  return crypto.subtle.timingSafeEqual(a, b);
}
// Changing the key ends every session, because each cookie is signed with it.
const signer = (env) => crypto.subtle.importKey("raw", bytes("high-finance-crm session " + env.OWNER_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const cookie = (value, seconds) => `__Host-crm=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
export async function start(env) {
  const until = String(Date.now() + KEEP);
  return cookie(until + "." + hex(await crypto.subtle.sign("HMAC", await signer(env), bytes(until))), KEEP / 1e3);
}
export const stop = () => cookie("", 0);
export async function signedIn(req, env) {
  const [, until, mark] = /(?:^|;\s*)__Host-crm=(\d{13})\.([a-f0-9]{64})(?:;|$)/.exec(req.headers.get("Cookie") ?? "") ?? [];
  if (!until || +until < Date.now()) return false;
  return crypto.subtle.verify("HMAC", await signer(env), Uint8Array.from(mark.match(/../g), (x) => parseInt(x, 16)), bytes(until));
}

const look = `:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#13233f;color:#1b2432;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
main{width:min(430px,100%);background:#fff;border-radius:14px;padding:34px 32px}h1{font:400 32px/1.15 Georgia,serif;letter-spacing:-.02em;margin:0 0 8px}p{margin:0 0 18px;color:#546074}label{display:block;font-weight:600;font-size:14px}
input{display:block;width:100%;margin:7px 0 16px;padding:12px;font:inherit;color:inherit;background:none;border:1px solid #a9b3c2;border-radius:7px}button{font:inherit;font-weight:600;padding:12px 18px;margin-top:4px;border:0;border-radius:7px;background:#1f3f73;color:#fff;cursor:pointer}
button.alt{background:none;color:inherit;border:1px solid #a9b3c2}:focus-visible{outline:3px solid #d8a24a;outline-offset:2px}.bad{color:#a5271f;font-weight:600}ol{padding-left:20px;margin:0 0 20px}li{margin-bottom:12px}code{display:block;overflow-wrap:anywhere;font:13px/1.5 ui-monospace,Consolas,monospace;padding:10px;border:1px solid #a9b3c2;border-radius:7px;margin:8px 0}code:empty,[hidden]{display:none!important}
@media(prefers-color-scheme:dark){body{background:#0b1220;color:#e8ecf3}main{background:#162136}p{color:#a9b5c9}input,button.alt,code{border-color:#4a5a78}button{background:#5b86c9;color:#0b1220}.bad{color:#ff9d92}}`;
const page = (title, body, script = "") => {
  const nonce = crypto.randomUUID();
  return {
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style nonce="${nonce}">${look}</style></head><body><main>${body}</main>${script && `<script nonce="${nonce}">${script}</script>`}</body></html>`,
    csp: `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
  };
};
export const signInPage = (bad) => page("Sign in", `<svg aria-hidden="true" width="56" height="56" viewBox="0 0 256 256"><rect width="256" height="256" rx="44" fill="#270227"/><path fill="#ffecd0" d="M72 99h39q-7 2-12 12l-15 32q-6 13-25 13H13q5-19 23-19h21q11 0 15-9l7-14H65zm100 9q7-9 24-9h45l-10 15h-36q-6 0-6 4 0 2 4 2h26q21 0 12 21-5 15-21 15h-61q9-3 15-16h42q6 0 5-4 0-2-5-2h-24q-24 0-10-26Z"/><path fill="#ff6200" fill-rule="evenodd" d="M126 99h31q10 0 14 7-7 11-5 21l-5 12q-8 17-25 17h-32q-22 0-13-20l10-23q6-14 25-14M127 114q-8 0-11 7l-5 12q-3 7 6 7h18q7 0 10-6l5-12q3-8-6-8Z"/></svg><h1>JonahOS Capital</h1><p>This site is private. Sign in with your owner key.</p>${bad ? `<p class="bad" role="alert">That key does not match. Copy it again from your password manager.</p>` : ""}
<form method="post" action="/signin"><input type="text" name="name" value="Owner" autocomplete="username" hidden><label>Owner key<input name="key" type="password" autocomplete="current-password" required autofocus autocapitalize="off" spellcheck="false"></label><button>Sign in</button></form>`);
// Shown until the secret exists. The key is made in the browser and never sent here.
export const setupPage = (name) => page("Finish setup", `<h1>One step left</h1><p>This site stays closed until it has an owner key.</p>
<ol><li>Make a key. It is created in this browser and is not sent anywhere.<code id="k"></code><br><button id="m">Make a key</button> <button id="c" class="alt" hidden>Copy</button></li><li>Save it in your password manager as “JonahOS Capital”.</li><li>In Cloudflare, open Workers &amp; Pages, then ${name}, Settings, Variables and Secrets. Choose Add, pick the type Secret, name it OWNER_KEY, paste the key and deploy.</li><li>Reload this page and sign in.</li></ol>`,
  `const k=document.getElementById("k"),c=document.getElementById("c");document.getElementById("m").onclick=()=>{k.textContent=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");c.hidden=false;c.textContent="Copy"};c.onclick=async()=>{await navigator.clipboard.writeText(k.textContent);c.textContent="Copied"}`);
