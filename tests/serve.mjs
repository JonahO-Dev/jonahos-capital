// Serves the built site on this machine: node tests/serve.mjs [port] [key]
import { start } from "./runtime.mjs";
const [port = 8799, key] = process.argv.slice(2);
const { mf } = await start({ key, port: +port, caller: false, empty: true });
await mf.ready;
console.log("ready");
// Nobody reads the log after that, and a full pipe must not stop the server.
process.stdout.on("error", () => {});
process.on("SIGTERM", async () => { await mf.dispose(); process.exit(); });
setInterval(() => {}, 1e6);
