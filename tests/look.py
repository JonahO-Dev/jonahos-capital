# Opens the preview in a real browser, collects errors, and saves pictures to look at.
import sys, asyncio, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tests", "pictures"); os.makedirs(OUT, exist_ok=True)
URL = "file://" + os.path.join(ROOT, "crm", "dist", "preview.html").replace(os.sep, "/")
D = {"width": 1300, "height": 900}; T = {"width": 900, "height": 900}; M = {"width": 390, "height": 844}
def click(sel, n=0):
    async def f(pg):
        await pg.locator(sel).nth(n).click(); await pg.wait_for_timeout(250)
    return f
def fill(sel, text):
    async def f(pg): await pg.fill(sel, text)
    return f
async def shots(steps):
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, size, scheme, color, actions in steps:
            c = await b.new_context(viewport=size, color_scheme=scheme, timezone_id="America/Los_Angeles")
            page = await c.new_page(); errs = []
            page.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
            page.on("pageerror", lambda e: errs.append("PAGE " + str(e)))
            await page.goto(URL); await page.wait_for_selector("h1")
            if color: await page.evaluate("c => document.documentElement.dataset.color = c", color)
            for a in actions: await a(page)
            wide = await page.evaluate("document.documentElement.scrollWidth - innerWidth")
            await page.screenshot(path=f"{OUT}/{name}.png", full_page=name.endswith("-full"))
            if wide or errs: bad += 1
            print(name, "overflow", wide, "errors", errs)
            await c.close()
        await b.close()
    return bad
nav = lambda k: click(f'aside [data-go="{k}"]')
tab = lambda k: click(f'.tabs [data-go="{k}"]')
