// Puts the whole preview into one file. It runs on made-up records and sends nothing.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const at = (p) => new URL("../" + p, import.meta.url).pathname;
const { outputFiles } = await build({ entryPoints: [at("crm/web/preview.js")], bundle: true, minify: true, format: "esm", target: "es2022", write: false, charset: "utf8" });
const css = await build({ entryPoints: [at("crm/web/style.css")], minify: true, write: false, target: "chrome123" });
const js = outputFiles[0].text.replaceAll("</script", "<\\/script");
const out = `<!DOCTYPE html>
<html lang="en" data-color="navy" data-look="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JonahOS Capital • Demo</title><link rel="icon" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADQAAAA0CAMAAADypuvZAAAA2FBMVEUoASsrCDE1DTMQADEcACaSfH7o2cTYx7eym5ZgJjCiNRHbTQYzBylbPVPk0b6hiopHIzn35cz+9df+8dP87NH++NiOOCP8XAD+YQCOLBKEcoBLKkaXgIOPVk3xTgCZX1H99tl8ZG4YAB42FTVlSFvFsqa6PgiVMRZcGSHGRQrGPwK6qaK8pp6Ub20LADGvRBjSzMGplpVTNU1bQVNCFzG7QQ3QvrCigXvnSQBnHh5qT2JQLUmgSStwIhIBABrqVAJ3V2OEaXSVTTrt6tT//+DZ1sbDr6RhNEA/tT0vAAABgElEQVRIx+3T6VLCMBAA4JSGtnIIuUwRrECLtRS5FA88ELze/43cBIKOZRx+Ok6/mR6Tyaa7mwahXC73T1nWPrMKlr19t5GF8bcFMpNx0XGB4x2UykapgqueaxzWMkF1Qhnjwj2SvpT6gnvjWAi2QXnzZ+q4RR1CCD8JfOkDHRactmGIrLFON5NfPYw4ob0zmByfK4n0+ykltGaFSiHc1YHugJL2RSD92EZQ/jD25WjMCXcHSjqZ7mgtvqSEjUeQ1JUeqJSlnLkU0qOayJQE30HXjLRvbqU/QxUIse+grGROhBAQALFEdLCpCaPmvRL1KOHOg+rYENu2jRIIenwKq8q0A92gcxOEI5dwhcJiYtKHNixiJYHw8nOruNQ8qM0xncBVxohBnfpC745uufSD1YugQoMVX4vb7FzB6IZwpjgxWwSPYPX2tbFCeNvym713w1vC5ytxsjFrfEx6g3SQprrjkyjbcKzoX9T8n9jejK51MdrllzNgKfuckFwu90d9Akd2L2JV1zFjAAAAAElFTkSuQmCC"><meta name="description" content="Explore JonahOS Capital with fictional contacts, conversations and applications. Changes stay in this page."><style>${css.outputFiles[0].text}</style></head><body><div id="app"></div><script type="module">${js}</script></body></html>`;
writeFileSync(at("crm/dist/preview.html"), out);
console.log("preview", out.length, "js", js.length, "css", css.outputFiles[0].text.length);
