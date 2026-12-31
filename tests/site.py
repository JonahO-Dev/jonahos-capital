# The real site in a real browser: sign-in, two devices at once, backup, restore, sign-out.
import asyncio, subprocess, secrets, json, os, shutil
from look import *
SITE, KEY = "https://localhost:8799/", secrets.token_hex(32)
async def main():
    ok, fails, errs = 0, [], []
    def check(name, cond, got=""):
        nonlocal ok
        if cond: ok += 1
        else: fails.append((name, str(got)[:400]))
    srv = subprocess.Popen(["node", "tests/serve.mjs", "8799", KEY], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    bare = subprocess.Popen(["node", "tests/serve.mjs", "8800"], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    for s in (srv, bare):
        while "ready" not in s.stdout.readline(): pass
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async def device(size, zone="America/Los_Angeles"):
                c = await b.new_context(viewport=size, ignore_https_errors=True, timezone_id=zone, accept_downloads=True); pg = await c.new_page()
                pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") and "401" not in m.text and "409" not in m.text else None); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e))); return pg
            text = lambda pg, s: pg.locator(s).first.inner_text(timeout=6000)
            # before the key exists
            x = await device(D); await x.goto("https://localhost:8800/"); check("setup page explains itself", "Make a key" in await text(x, "main")); await x.click("#m"); k = await text(x, "#k"); check("it makes a 64-character key in the browser", len(k) == 64 and all(ch in "0123456789abcdef" for ch in k), k); await x.screenshot(path=OUT + "/setup.png"); await x.close()
            errs.clear()
            pc, phone = await device(D), await device(M)
            await pc.goto(SITE); await pc.screenshot(path=OUT + "/signin.png"); check("signed-out visitor sees only the sign-in", "This site is private" in await text(pc, "main") and "app.js" not in await pc.content())
            await pc.fill("[name=key]", "0" * 64); await pc.click("form button"); check("wrong key explained", "does not match" in await text(pc, "main"))
            for pg in (pc, phone): await pg.goto(SITE); await pg.fill("[name=key]", KEY); await pg.click("form button"); await pg.wait_for_selector("h1:has-text('Today')")
            check("empty site offers the made-up records", "Load made-up records" in await text(pc, "#page")); check("key is not kept in the browser", KEY not in await pc.evaluate("JSON.stringify([localStorage, sessionStorage, document.cookie, location.href])"))
            # load the made-up records
            await click('aside [data-do=settings]')(pc); await pc.click("[data-do=reset]"); check("starting over asks first", "Start over?" in await text(pc, "dialog")); await pc.keyboard.press("Escape"); await pc.click("#page [data-do=wipe]"); await pc.wait_for_selector(".kpi b:has-text('5')", timeout=20000); check("made-up records load", "Fresh made-up records" in await text(pc, "#toast"), await text(pc, "#toast"))
            await phone.reload(); await phone.wait_for_selector(".kpi b:has-text('5')"); check("phone sees them", "Cobbleway" in await text(phone, ".feature")); await phone.screenshot(path=OUT + "/phone-live.png")
            # two devices edit the same person
            await nav("people")(pc); await click('tr button:has-text("Dashiell Orr")')(pc); await click('[data-edit=person]')(pc); await pc.fill("[name=title]", "Vice President"); await pc.fill("[name=next]", "Ask about the new fund")
            await tab("people")(phone); await click('tr button:has-text("Dashiell Orr")')(phone); await click('[data-edit=person]')(phone); await phone.fill("[name=office]", "Chicago"); await phone.fill("[name=next]", "Call him Friday"); await click("form .main")(phone); await phone.wait_for_selector("#toast:has-text('Saved')")
            await click("form .main")(pc); await pc.wait_for_selector("h2:has-text('Check before saving')"); t = await text(pc, "dialog header"); check("conflict names what changed", "office" in t and "next step" in t, t); check("his edits are kept, the newer office is shown", [await pc.input_value(f"[name={n}]") for n in ("title", "next", "office")] == ["Vice President", "Ask about the new fund", "Chicago"]); await pc.screenshot(path=OUT + "/conflict.png")
            await click("form .main")(pc); await pc.wait_for_selector("#toast:has-text('Saved')"); t = await text(pc, "dialog"); check("second save keeps both edits", "Vice President" in t and "Chicago" in t, t[:200]); await pc.keyboard.press("Escape")
            # a save on the phone shows up on the pc with the pc's own next save
            await phone.keyboard.press("Escape"); await phone.keyboard.press("Escape")
            for pg, name in ((phone, "Saved from the phone"), (pc, "Saved from the computer")): await click('.top [data-do=add]')(pg); await click('[data-quick=task]')(pg); await pg.fill("[name=name]", name); await click("form .main")(pg); await pg.wait_for_selector("#toast:has-text('Saved.')"); await pg.wait_for_timeout(400)
            await pc.fill("#find", "Saved from the phone"); await pc.wait_for_timeout(200); check("the computer picked up the phone's save", "Saved from the phone" in await text(pc, "#found"), await text(pc, "#found")); await pc.fill("#find", ""); await pc.keyboard.press("Escape")
            # theme follows him to the other device
            await click('aside [data-do=settings]')(pc); await click("[data-theme-pick=graphite]")(pc); await pc.wait_for_timeout(300); await phone.reload(); await phone.wait_for_selector("h1"); check("theme follows to the phone", await phone.evaluate("document.documentElement.dataset.color") == "graphite")
            # backup, change, restore
            async with pc.expect_download() as d: await pc.click("[data-do=backup]")
            f = await (await d.value).path(); data = json.load(open(f)); check("backup holds everything", len(data["tables"]["person"]) == 34 and len(data["changes"]) > 80 and len(data["revisions"]) > 200, [len(data["tables"]["person"]), len(data["changes"]), len(data["revisions"])]); await pc.keyboard.press("Escape")
            await nav("people")(pc); await click('tr button:has-text("Maren Ashgrove")')(pc); await click("[data-do=archive]")(pc); await pc.wait_for_timeout(300); check("archived on the pc", await pc.locator('tr:has-text("Maren Ashgrove")').count() == 0)
            await click('aside [data-do=settings]')(pc); shutil.copy(f, OUT + "/backup.json"); await pc.set_input_files("[data-restore]", OUT + "/backup.json"); await pc.wait_for_selector("#toast:has-text('restored')", timeout=20000); await nav("people")(pc); check("restore brings her back", await pc.locator('tr:has-text("Maren Ashgrove")').count() == 1)
            await click('aside [data-do=settings]')(pc); open(OUT + "/bad.json", "w").write('{"app":"other"}'); await pc.set_input_files("[data-restore]", OUT + "/bad.json"); await pc.wait_for_timeout(300); check("a wrong file is refused", "not a backup" in await text(pc, "#progress"), await text(pc, "#progress"))
            # offline save keeps the form and does not double save
            await pc.keyboard.press("Escape"); await click('.top [data-do=add]')(pc); await click('[data-quick=task]')(pc); await pc.fill("[name=name]", "Saved after going offline"); await pc.context.set_offline(True); await click("form .main")(pc); await pc.wait_for_timeout(400); check("offline is explained and the form stays", "Check your connection" in await text(pc, ".bad") and await pc.input_value("[name=name]") == "Saved after going offline"); await pc.context.set_offline(False); await click("form .main")(pc); await pc.wait_for_selector("#toast:has-text('Saved')"); await nav("today")(pc)
            check("offline test left no error but the network one", all("ERR_INTERNET_DISCONNECTED" in e for e in errs), errs)
            # history names him, sign out closes the door
            await nav("history")(pc); await pc.wait_for_selector(".page .row"); check("history names the website", "You, on the website" in await text(pc, "#page")); await click('aside [data-do=settings]')(pc); await pc.click("form[action='/signout'] button"); await pc.wait_for_selector("h1:has-text('JonahOS Capital')")
            # Use the same browser session and connection path as the sign-out request.
            r = await pc.goto(SITE + "api/load")
            check("signed out means refused", r.status == 401, r.status)
            await b.close()
    finally:
        srv.terminate(); bare.terminate()
    print("passed", ok, "failed", len(fails)); [print(" FAIL", *f) for f in fails]
asyncio.run(main())
