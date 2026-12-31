# Clicks through every everyday action in the preview: add, edit, undo, answer, search, archive.
import asyncio
from look import *
async def main():
    ok = 0; fails = []
    def check(name, cond, got=""):
        nonlocal ok
        if cond: ok += 1
        else: fails.append((name, str(got)[:300]))
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport=D, timezone_id="America/Los_Angeles"); pg = await c.new_page(); errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e)))
        await pg.goto(URL); await pg.wait_for_selector("h1"); T_ = lambda s: pg.locator(s).first.inner_text(timeout=4000); toast = lambda: T_("#toast")
        # log a chat with a person
        await nav("people")(pg); await click('tr button:has-text("Yara Pemberton")')(pg); await click('[data-quick=chat]')(pg)
        check("chat form knows the person", await pg.eval_on_selector('[name=person]', 'e => e.selectedOptions[0].text') == "Yara Pemberton, Quillgate Partners")
        check("source prefilled from how they met", await pg.input_value('[name=came_from]') == "email")
        await pg.fill('[name=body]', 'She said the <b>San Francisco</b> team is small.'); await click('.main[class~=btn]:has-text("Save")')(pg)
        check("chat saved", "Saved." in await toast(), await toast()); body = await T_("dialog"); check("note shown as plain text", "<b>San Francisco</b>" in body); check("relationship rises to warm after a chat", "Warm" in body)
        # undo it
        await click('#toast [data-do=undo]')(pg); body = await T_("dialog"); check("undo removes the note", "San Francisco</b>" not in body); check("undo restores the relationship", "Responded" in body)
        await pg.keyboard.press("Escape")
        # required field
        await click('.top [data-do=add]')(pg); await click('[data-quick=task]')(pg); await click('form .main')(pg); check("required field explained", "Task is required." in await T_(".bad"), await T_(".bad")); await pg.fill('[name=name]', 'Send thank-you notes'); await click('form .main')(pg); check("task saved", "Added task: Send thank-you notes" in await toast(), await toast())
        # new role at a brand new firm
        await pg.keyboard.press("Escape"); await click('.top [data-do=add]')(pg); await click('[data-quick=role]')(pg); await pg.fill('[name=firm]', 'Brindle & Lark'); await pg.fill('[name=name]', 'Credit Summer Analyst'); await pg.fill('[name=deadline]', '2027-01-08'); await pg.select_option('[name=certainty]', 'confirmed'); await click('form .main')(pg)
        check("role and firm saved together", "Saved." in await toast(), await toast()); await pg.keyboard.press("Escape"); await nav("network")(pg); await click("[data-value=firms]")(pg); check("new firm listed", "Brindle & Lark" in await T_("#page"))
        # submit an application, status follows from the step
        await nav("pipeline")(pg); await click('.card:has-text("Marrowstone Credit")')(pg); await click('[data-quick=step]')(pg); check("step form starts at submitted", await pg.input_value('[name=stage]') == "submitted"); await click('form .main')(pg)
        check("status became pending", "Pending" in await T_("dialog header"), await T_("dialog header")); await click('[data-quick=step]')(pg); await pg.select_option('[name=stage]', 'rejected'); await click('form .main')(pg); check("status became rejected", "Rejected" in await T_("dialog header")); await click('#toast [data-do=undo]')(pg); check("undo returns to pending", "Pending" in await T_("dialog header")); await pg.keyboard.press("Escape")
        # edit, history, bring back
        await nav("people")(pg); await click('tr button:has-text("Dashiell Orr")')(pg); await click('[data-edit=person]')(pg); await pg.fill('[name=title]', 'Vice President'); await click('form .main')(pg); check("edit saved", "Vice President" in await T_("dialog header")); await click('[data-past=person]')(pg); h = await T_("dialog"); check("history shows the change", "Associate" in h and "Vice President" in h, h); await click('[data-do=bring]')(pg); check("older version is back", "Associate" in await T_("dialog header"), await T_("dialog header")); await pg.keyboard.press("Escape")
        # answer a question
        await nav("questions")(pg); asked = await pg.locator(".asks").count(); check("five questions, the offer first", asked == 5 and "Accept or decline" in await pg.locator(".asks").first.inner_text()); await click('.asks:has-text("Which Penhallow") button:has-text("Chicago")')(pg); check("answer saved", await pg.locator(".asks").count() == asked - 1, await toast()); await nav("pipeline")(pg); check("Chicago moved to interview", await pg.locator('.board section:has(h2:has-text("Interview")) .card:has-text("Penhallow")').count() == 1)
        # the offer decision asks twice
        await nav("questions")(pg); await click('.asks button:has-text("Accept")')(pg); d = await T_("dialog"); check("offer asks again", "Accept this offer?" in d and "does not contact the organization" in d, d); await click('dialog button:has-text("Not yet")')(pg); check("not yet leaves it open", await pg.locator(".asks").count() == asked - 1); await click('.asks button:has-text("Decline")')(pg); await click('dialog [data-do=decide]')(pg); check("decision recorded", await pg.locator(".asks").count() == asked - 2, await toast()); await nav("pipeline")(pg); check("declined offer is closed", await pg.locator('.panel .row:has-text("Cobbleway") .st:has-text("Closed")').count() == 1)
        await nav("history")(pg); await click('button:has-text("Undo")')(pg); await nav("questions")(pg); check("undo reopens the offer", await pg.locator(".asks:has-text('Cobbleway')").count() == 1)
        # search and keyboard
        await pg.keyboard.press("Control+k"); await pg.keyboard.type("spaniels"); await pg.wait_for_timeout(150); check("search reads notes about people", "Tamsin Colebrook" in await T_("#found"), await T_("#found")); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(200); check("enter opens the first hit", "Tamsin Colebrook" in await T_("dialog header")); await pg.keyboard.press("Escape"); check("escape closes", not await pg.evaluate("document.querySelector('dialog').open"))
        # archive and undo
        await nav("people")(pg); n = await pg.locator("tbody tr").count(); await click('tr button:has-text("Perrin Lockridge")')(pg); await click('[data-do=archive]')(pg); check("archived person leaves the list", await pg.locator("tbody tr").count() == n - 1); await click('#toast [data-do=undo]')(pg); check("undo brings them back", await pg.locator("tbody tr").count() == n)
        # insights lists, themes, back button
        await nav("insights")(pg); await click('.sum .count >> nth=1')(pg); check("number opens its list", "12 records" in await T_("dialog"), await T_("dialog header")); await pg.keyboard.press("Escape")
        await click('[data-theme-pick=copper]')(pg); check("theme applies", await pg.evaluate("document.documentElement.dataset.color") == "copper"); await click('[data-look-pick=dark]')(pg); check("dark applies", await pg.evaluate("getComputedStyle(document.documentElement).colorScheme") == "dark")
        await nav("network")(pg); await pg.go_back(); await pg.wait_for_timeout(200); check("back button works", "Insights" in await T_("h1"), await T_("h1"))
        await pg.reload(); await pg.wait_for_selector("h1"); check("theme remembered", await pg.evaluate("document.documentElement.dataset.color") == "copper")
        # finish a task and an assessment from the list
        await nav("today")(pg); await click('button.tick')(pg); check("tick saves", "Undo" in await toast(), await toast()); await click('.row button:has-text("Wexcombe numerical test")')(pg); await click('dialog [data-do=finish]')(pg); await pg.keyboard.press("Escape"); await nav("pipeline")(pg); check("finished test returns the application to pending", await pg.locator('.board section:has(h2:has-text("Pending")) .card:has-text("Markets")').count() == 1)
        check("no page errors", not errs, errs); await b.close()
    print("passed", ok, "failed", len(fails)); [print(" FAIL", *f) for f in fails]
asyncio.run(main())
