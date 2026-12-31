# Measures the contrast of every visible piece of text, in every theme, light and dark.
import asyncio
from look import *
JS = r"""() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', {willReadFrequently: true});
  const seen = {}; const rgb = (c) => seen[c] ??= (g.clearRect(0,0,1,1), g.fillStyle = c, g.fillRect(0,0,1,1), [...g.getImageData(0,0,1,1).data]);
  const lum = ([r,gg,b]) => { const f = (v) => (v/=255) <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4; return .2126*f(r)+.7152*f(gg)+.0722*f(b); };
  const over = (a, b) => { const t = a[3]/255; return [0,1,2].map((i) => a[i]*t + b[i]*(1-t)).concat(255); };
  const back = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3]) layers.push(c); if (c[3] === 255) break; } return layers.reduceRight((b, a) => over(a, b), [255,255,255,255]); };
  const out = [], root = document.querySelector('dialog[open]') ?? document.body, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; n = walk.nextNode();) {
    const el = n.parentElement; if (!n.data.trim() || !el.checkVisibility({opacityProperty: true}) || el.closest('option,script,style,title,[aria-hidden=true],:disabled')) continue;
    const cs = getComputedStyle(el), bg = back(el), fg = rgb(el.ownerSVGElement ? cs.fill : cs.color); let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const f = over([fg[0], fg[1], fg[2], fg[3]*op], bg), a = lum(f), b = lum(bg), r = (Math.max(a,b)+.05)/(Math.min(a,b)+.05), big = parseFloat(cs.fontSize) >= 24;
    if (r < (big ? 3 : 4.5)) out.push(`${r.toFixed(2)} "${n.data.trim().slice(0,30)}" <${el.tagName.toLowerCase()} ${el.className}>`);
    (window.__low ??= []).push(r);
  }
  const low = Math.min(...window.__low); window.__low = [];
  return [[...new Set(out)], low];
}"""
async def main():
    bad = 0; lowest = 99; n = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for scheme in ("light", "dark"):
            for color in ("navy", "burgundy", "indigo", "copper", "graphite"):
                c = await b.new_context(viewport=D, color_scheme=scheme); pg = await c.new_page(); await pg.goto(URL); await pg.wait_for_selector("h1")
                await pg.click(f'[data-theme-pick="{color}"]')
                for step in ["today", "pipeline", "people", "network", "map", "firms", "insights", "questions", "history", "person", "role", "add", "settings", "prep.overview", "prep.next", "prep.practice", "prep.topics", "prep.mistakes", "prep.bank", "prep.stories", "prep.cases", "prep.mocks", "prep.progress", "run", "debrief", "keep.week", "keep.pace", "keep.mine", "keep.theirs", "keep.rules", "wait", "chat"]:
                    if step in ("map", "firms"): await click(f"[data-set=net][data-value={step}]")(pg)
                    elif step == "person": await nav("people")(pg); await click('tr button:has-text("Soren")')(pg)
                    elif step == "role": await pg.keyboard.press("Escape"); await nav("pipeline")(pg); await click('.card:has-text("Osprey")')(pg)
                    elif step == "add": await pg.keyboard.press("Escape"); await click('.top [data-do=add]')(pg); await click('[data-quick=role]')(pg)
                    elif step == "settings": await pg.keyboard.press("Escape"); await pg.wait_for_timeout(100); await pg.keyboard.press("Escape"); await click('aside [data-do=settings]')(pg)
                    elif step.startswith("prep."):
                        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(100); await pg.keyboard.press("Escape"); await nav("prep")(pg); await click(f'.sub [data-value="{step[5:]}"]')(pg)
                    elif step.startswith("keep."):
                        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(100); await pg.keyboard.press("Escape"); await nav("keep")(pg); await click(f'.sub [data-value="{step[5:]}"]')(pg)
                    elif step == "wait": await click('.sub [data-value="week"]')(pg); await click('.one [data-do=wait]')(pg)
                    elif step == "chat": await pg.keyboard.press("Escape"); await click('.page [data-quick=chat]')(pg); await click('.rare summary')(pg)
                    elif step == "run": await click('.sub [data-value="practice"]')(pg); await click('.page [data-do=run]')(pg); await click('dialog [data-do=reveal]')(pg)
                    elif step == "debrief": await pg.keyboard.press("Escape"); await click('.sub [data-value="next"]')(pg); await pg.locator('[data-open^=VR]:has-text("round")').first.click(); await pg.wait_for_timeout(200)
                    else: await nav(step)(pg)
                    issues, low = await pg.evaluate(JS); lowest = min(lowest, low); n += 1
                    for i in issues: bad += 1; print(scheme, color, step, i)
                await c.close()
        await b.close()
    print("screens checked", n, "problems", bad, "lowest contrast", round(lowest, 2))
asyncio.run(main())
