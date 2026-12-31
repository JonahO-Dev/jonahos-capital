# What Phase 3 shows him, in a real browser: what was saved without him, limits, tests, emails to read,
# and connecting his email on a signed-in site.
import asyncio, subprocess, secrets, json, os, ssl, urllib.request, datetime
from look import *
SITE, KEY = "https://localhost:8801/", secrets.token_hex(32)
def post(path, body, key):
    r = urllib.request.Request(SITE + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "Authorization": "Bearer " + key}); ctx = ssl._create_unverified_context()
    try:
        with urllib.request.urlopen(r, context=ctx) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
async def main():
    ok, fails, errs = 0, [], []
    def check(name, cond, got=""):
        nonlocal ok
        if cond: ok += 1
        else: fails.append((name, str(got)[:400]))
    view = lambda v: click(f'[data-set="view"][data-value="{v}"]')
    def listen(pg): pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") and "401" not in m.text else None); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e))); return pg
    srv = subprocess.Popen(["node", "tests/serve.mjs", "8801", KEY], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    while "ready" not in srv.stdout.readline(): pass
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # 1. The preview, with made-up records
            c = await b.new_context(viewport=D, timezone_id="America/Los_Angeles"); pg = listen(await c.new_page()); await pg.goto(URL); await pg.wait_for_selector("h1"); T_ = lambda s, q=pg: q.locator(s).first.inner_text(timeout=5000)
            await click('.news button:has-text("Show all")')(pg); news = await T_(".news"); check("the list names what happened and which email said so", "Offer received: Cobbleway Lending" in news and "Email of" in news and "“Your offer”" in news, news); check("an assistant is named", "Claude" in news, news)
            n = await pg.locator(".news [data-do=undo]").count(); await click('.news .row:has-text("Reply from Yara Pemberton") [data-do=undo]')(pg); check("undo takes it off the list", await pg.locator('.news .row:has-text("Yara Pemberton")').count() == 0 and "Undone" in await T_("#toast"), await T_("#toast"))
            await click('.news .row:has-text("Offer received") button.grow')(pg); check("opening one shows the role it is about", "Cobbleway Lending" in await T_("dialog header") and "Offer" in await T_("dialog header"), await T_("dialog header")); await pg.keyboard.press("Escape")
            await click('.news [data-do=seen]')(pg); check("clearing the list empties it", await pg.locator(".news").count() == 0); await nav("history")(pg); await pg.wait_for_selector(".page .row"); check("and History still has it", "Offer received" in await T_("#page"))
            await nav("pipeline")(pg); await view("limits")(pg); t = await T_("#page"); check("limits show what is used and what is left", "3 of 4 left" in t and "Used on" in t and "Best use of what is left" in t, t[:300]); check("a role still open is ranked first", "Leveraged Finance Summer Analyst" in await T_(".limit .rank + .grow"), await T_(".limit .rank + .grow")); check("firms with no limit saved are named", "No limit saved" in t and "Quillgate Partners" in t)
            await click('.row:has-text("Quillgate Partners") [data-edit=firm]')(pg); await pg.fill('[name=cap]', '3'); await click('form .main')(pg); await pg.keyboard.press("Escape"); t = await T_("#page"); check("adding a limit moves the firm up", "Quillgate Partners" in t.split("No limit saved")[0], t[-300:])
            await click('.limit:has-text("Wexcombe Group") [data-quick=role]')(pg); check("adding a role there knows the firm", await pg.input_value('[name=firm]') == "Wexcombe Group", await pg.input_value('[name=firm]')); await pg.keyboard.press("Escape")
            await view("tests")(pg); t = await T_("#page"); check("tests to do, unclear ones and results stand apart", all(x in t for x in ("To do", "Not clear if you did these", "Results you have", "Wexcombe numerical test", "Tidewell written task")), t[:400]); check("an older result from the same company is pointed out, not promised", "You finished Halden Pike numerical test" in t and "marked as one you can use again" in t, t[:600])
            await click('.row:has-text("Wexcombe numerical test") .tick')(pg); t = await T_("#page"); check("ticking a test finishes it", "Wexcombe numerical test" not in t.split("Results you have")[0], t[:300])
            await nav("questions")(pg); t = await T_("#page"); check("emails to read have a place of their own", "Emails to read" in t and "A note about your candidacy" in t, t[:300]); k = await pg.locator(".asks").count(); await click('.asks:has-text("A note about your candidacy") button:has-text("Nothing to save")')(pg); check("nothing to save closes it", await pg.locator(".asks").count() == k - 1 and "Emails to read" not in await T_("#page")); await c.close()
            # 2. The signed-in site
            c = await b.new_context(viewport=D, ignore_https_errors=True, timezone_id="America/Los_Angeles"); await c.grant_permissions(["clipboard-read", "clipboard-write"], origin=SITE[:-1]); pc = listen(await c.new_page()); await pc.goto(SITE); await pc.fill("[name=key]", KEY); await pc.click("form button"); await pc.wait_for_selector("h1:has-text('Today')"); await pc.click("#page [data-do=wipe]"); await pc.wait_for_selector(".kpi b:has-text('5')", timeout=20000); T2 = lambda s: T_(s, pc)
            await click('aside [data-do=settings]')(pc); check("settings explain what connecting does", "sends only the few lines that matter" in await T2("dialog"), await T2("dialog")); await click('[data-do=mail]')(pc); await pc.wait_for_selector(".key"); key = await pc.input_value(".key"); check("the key is shown once, with where it goes", key.startswith("mail_") and len(key) == 48 and "Script Properties" in await T2("dialog"), await T2("dialog")); await click('[data-do=copy]')(pc); await pc.wait_for_timeout(200); check("copying works", await pc.evaluate("navigator.clipboard.readText()") == key); await pc.screenshot(path=OUT + "/email-key.png"); await click('dialog [data-do=close]')(pc); check("the page keeps no copy of it", key not in await pc.content() and key not in await pc.evaluate("JSON.stringify([localStorage, sessionStorage, location.href])"))
            now = datetime.datetime.now(datetime.timezone.utc); iso = lambda h: (now - datetime.timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ")
            s, r = post("mail", {"step": "news", "mail": {"key": "M-browser-1", "at": iso(2), "subject": "Thank you for applying to Osprey Ledger", "lines": ["We received your application for Debt Capital Markets Summer Analyst in New York."], "domain": "jobs.example"}}, key); check("an email saves itself", s == 200 and r["did"] == "saved", r)
            post("mail", {"step": "done", "newest": iso(1), "text": iso(60), "waiting": 1, "problems": 0, "did": [{"key": "M-browser-1", "at": iso(2), "subject": "Thank you for applying to Osprey Ledger", "did": r["did"], "what": r["what"], "seq": r["seq"]}, {"key": "M-browser-2", "at": iso(3), "subject": "Our winter newsletter", "did": "nothing", "what": None}]}, key)
            await pc.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pc.wait_for_selector(".news:has-text('Osprey Ledger')", timeout=8000); check("an open page shows it without a reload", "Osprey Ledger" in await T2(".news") and "Thank you for applying" in await T2(".news"), await T2(".news")); foot = await T2("aside footer"); check("the side menu says when email was last read", "Email read just now" in foot, foot); check("and points out that the text of emails has stopped", await pc.locator("aside footer .late:has-text('Email read')").count() == 1)
            await click('aside [data-do=settings]')(pc); t = await T2("dialog"); check("settings say so in words", "The text of your emails stopped arriving" in t and "1 newer email is still waiting" in t, t); await click('[data-do=mailLog]')(pc); await pc.wait_for_selector("dialog h2:has-text('What it did')"); t = await T2("dialog"); check("he can see what it did with each email", "Saved" in t and "Osprey Ledger" in t and "1 email with no news in it" in t, t); await pc.screenshot(path=OUT + "/email-log.png"); await pc.keyboard.press("Escape")
            await click('.news [data-do=seen]')(pc); await pc.wait_for_timeout(300); await pc.reload(); await pc.wait_for_selector("h1"); check("a cleared list stays cleared", await pc.locator('.news:has-text("Osprey Ledger")').count() == 0)
            await click('aside [data-do=settings]')(pc); await click('[data-do=unmail]')(pc); await pc.wait_for_timeout(300); check("disconnecting stops the key at once", post("mail", {"step": "start"}, key)[0] == 401); check("and the side menu says nothing more about it", "Email read" not in await T2("aside footer")); await c.close()
            # 3. On a phone
            for look, scheme in (("light", "light"), ("dark", "dark")):
                c = await b.new_context(viewport=M, color_scheme=scheme, timezone_id="America/Los_Angeles"); ph = listen(await c.new_page()); await ph.goto(URL); await ph.wait_for_selector("h1")
                for v in ("limits", "tests"): await tab("pipeline")(ph); await view(v)(ph); wide = await ph.evaluate("document.documentElement.scrollWidth - innerWidth"); check(f"{v} fits a phone, {look}", wide == 0, wide)
                await c.close()
            check("no errors in the console", not errs, errs); await b.close()
    finally: srv.terminate()
    print("passed", ok, "failed", len(fails)); [print(" FAIL", *f) for f in fails]
asyncio.run(main())
