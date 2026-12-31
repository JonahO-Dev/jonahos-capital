// Small drawing helpers. Everything placed in a template is escaped unless it was
// made by another template, so a name or note can never become code.
import { STATUSES, say } from "../shared/model.js";
import { gap } from "../shared/views.js";

class Safe {
  constructor(s) {
    this.s = s;
  }
}
const flat = (v) => (v === null || v === undefined || v === false || v === true ? "" : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(flat).join("") : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`));
export const html = (parts, ...values) => new Safe(parts.reduce((s, p, i) => s + p + (i < values.length ? flat(values[i]) : ""), ""));
export const draw = (el, view) => void (el.innerHTML = flat(view));

const PATHS = {
  today: "M4 11.5 12 5l8 6.5V20h-5v-5H9v5H4z",
  pipeline: "M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5M16 4.5a3.2 3.2 0 0 1 0 6M18 14.8c2 .7 3.2 2.4 3.5 5.2",
  keep: "M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5",
  network: "M12 8.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM5.5 20.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM18.5 20.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM10.6 8.2l-3.7 6.9M13.4 8.2l3.7 6.9M8.5 17.7h7",
  prep: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.1v-.1",
  insights: "M5 20V10M12 20V4M19 20v-7",
  questions: "M12 21a9 9 0 1 0-9-9c0 1.7.5 3.3 1.3 4.6L3 21l4.4-1.3A9 9 0 0 0 12 21zM9.8 9.5a2.3 2.3 0 1 1 3.4 2c-.8.5-1.2 1-1.2 1.9M12 16.3v.1",
  history: "M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.8",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20",
  plus: "M12 5v14M5 12h14", close: "M6 6l12 12M18 6 6 18", next: "M9 5l7 7-7 7", settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  mail: "M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5", link: "M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1", phone: "M6 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2z",
  planned: "M12 4a8 8 0 0 1 5.7 2.3M20 12a8 8 0 0 1-2.3 5.7M12 20a8 8 0 0 1-5.7-2.3M4 12a8 8 0 0 1 2.3-5.7",
  submitted: "M20.5 3.5 3.5 10l7 3 3 7zM10.5 13l5-5", assessment: "M4 20l1-4.5L16 4.5 19.5 8 8.5 19zM13.5 7l3.5 3.5",
  interview: "M4 5h16v11h-8l-4.5 4v-4H4z", offer: "M4.5 12.5 10 18 20 6.5", rejected: "M6 6l12 12M18 6 6 18", closed: "M6 12h12", joined: "M7 4v16M7 5h10l-2.5 3.5L17 12H7",
};
export const icon = (name) => html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
export const status = (code, words) => html`<span class="st" data-st="${code}">${PATHS[code] && icon(code)}${words ?? STATUSES[code]}</span>`;

const fmt = (opts) => {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts });
  return (day) => f.format(new Date(day + "T12:00:00Z"));
};
const short = fmt({ month: "short", day: "numeric" }), year = fmt({ month: "short", day: "numeric", year: "numeric" }), full = fmt({ weekday: "long", month: "long", day: "numeric" }), week = fmt({ weekday: "short", month: "short", day: "numeric" });
export const date = (day, today) => (!day ? "" : today && Math.abs(gap(today, day)) > 200 ? year(day) : short(day));
export { full as longDate, week as weekDate, short as shortDate };
const clock = (zone) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short", ...(zone && { timeZone: zone }) });
export const time = (at, zone) => {
  if (!at) return "";
  const mine = clock().format(new Date(at));
  try {
    const theirs = zone && clock(zone).format(new Date(at));
    return theirs && theirs !== mine ? `${theirs}, which is ${mine} for you` : mine;
  } catch {
    return mine;
  }
};
// How long ago something was, in words.
export const ago = (at) => { const min = Math.round((Date.now() - Date.parse(at)) / 6e4); return min < 2 ? "just now" : min < 90 ? `${min} minutes ago` : min < 2880 ? `${Math.round(min / 60)} hours ago` : `${Math.round(min / 1440)} days ago`; };
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const dayBlock = (day) => html`<span class="day"><small>${short(day).split(" ")[0]}</small>${short(day).split(" ")[1]}</span>`;
export const empty = (text) => html`<p class="empty">${text}</p>`;
export const who = (code) => say(code);
