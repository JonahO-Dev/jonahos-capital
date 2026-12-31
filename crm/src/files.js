// The website's own files. They hold no records, and still need a sign-in to open.
import app from "./app.js.txt";
import shared from "./shared.js.txt";
import madeUp from "./made-up.js.txt";
import style from "./style.css.txt";

const JS = "text/javascript; charset=utf-8";
const list = { "app.js": [app, JS], "shared.js": [shared, JS], "made-up.js": [madeUp, JS], "style.css": [style, "text/css; charset=utf-8"] };
export const file = (path) => {
  const name = path.startsWith(`/assets/${VERSION}/`) ? path.slice(9 + VERSION.length) : "";
  return Object.hasOwn(list, name) ? list[name] : null;
};
export const page = (color, look) => `<!doctype html><html lang="en" data-color="${color}" data-look="${look}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><title>JonahOS Capital</title><link rel="icon" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADQAAAA0CAMAAADypuvZAAAA2FBMVEUoASsrCDE1DTMQADEcACaSfH7o2cTYx7eym5ZgJjCiNRHbTQYzBylbPVPk0b6hiopHIzn35cz+9df+8dP87NH++NiOOCP8XAD+YQCOLBKEcoBLKkaXgIOPVk3xTgCZX1H99tl8ZG4YAB42FTVlSFvFsqa6PgiVMRZcGSHGRQrGPwK6qaK8pp6Ub20LADGvRBjSzMGplpVTNU1bQVNCFzG7QQ3QvrCigXvnSQBnHh5qT2JQLUmgSStwIhIBABrqVAJ3V2OEaXSVTTrt6tT//+DZ1sbDr6RhNEA/tT0vAAABgElEQVRIx+3T6VLCMBAA4JSGtnIIuUwRrECLtRS5FA88ELze/43cBIKOZRx+Ok6/mR6Tyaa7mwahXC73T1nWPrMKlr19t5GF8bcFMpNx0XGB4x2UykapgqueaxzWMkF1Qhnjwj2SvpT6gnvjWAi2QXnzZ+q4RR1CCD8JfOkDHRactmGIrLFON5NfPYw4ob0zmByfK4n0+ykltGaFSiHc1YHugJL2RSD92EZQ/jD25WjMCXcHSjqZ7mgtvqSEjUeQ1JUeqJSlnLkU0qOayJQE30HXjLRvbqU/QxUIse+grGROhBAQALFEdLCpCaPmvRL1KOHOg+rYENu2jRIIenwKq8q0A92gcxOEI5dwhcJiYtKHNixiJYHw8nOruNQ8qM0xncBVxohBnfpC745uufSD1YugQoMVX4vb7FzB6IZwpjgxWwSPYPX2tbFCeNvym713w1vC5ytxsjFrfEx6g3SQprrjkyjbcKzoX9T8n9jejK51MdrllzNgKfuckFwu90d9Akd2L2JV1zFjAAAAAElFTkSuQmCC"><link rel="stylesheet" href="/assets/${VERSION}/style.css"><script type="module" src="/assets/${VERSION}/app.js"></script></head><body><div id="app"><p>Loading your records</p></div></body></html>`;
