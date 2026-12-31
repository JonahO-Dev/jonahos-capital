# Clicks through Prep in the preview: every page, a full practice run, a mock interview, a debrief, a
# story, a disputed mark, the keyboard, and a phone.
import asyncio
from look import *
async def main():
    ok = 0; fails = []
    def check(name, cond, got=""):
        nonlocal ok
        if cond: ok += 1
        else: fails.append((name, str(got)[:300])); print("FAIL", name, str(got)[:300], flush=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport=D, timezone_id="America/Los_Angeles"); await c.grant_permissions(["clipboard-read", "clipboard-write"]); pg = await c.new_page(); pg.set_default_timeout(6000); errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e)))
        await pg.goto(URL); await pg.wait_for_selector("h1"); T_ = lambda s: pg.locator(s).first.inner_text(timeout=4000); toast = lambda: T_("#toast"); part = lambda k: click(f'.sub [data-value="{k}"]'); shut = lambda: pg.keyboard.press("Escape")
        funnel = lambda: pg.evaluate("[...document.querySelectorAll('.funnel .count')].map(e => e.textContent).join()")
        await nav("insights")(pg); before = await funnel()
        # from Today to the page of the next interview
        await nav("today")(pg); await click('.panel [data-set=brief]')(pg); check("Today leads to the interview", "Interviews" in await T_("h1") and "What it tests" in await T_("#page"))
        check("a round that is not confirmed is not assumed", "No further round is confirmed" in await (await pg.locator('.pills button:has-text("Cobbleway")').first.click() or pg.locator("#page")).inner_text())
        # overview: the time he has changes what is offered
        await part("overview")(pg); text = await T_("#page"); check("overview answers the main questions", all(w in text for w in ["Due again", "Interviews ahead", "Open mistakes", "What fits the time you have", "Where to spend time", "Better than before"]), text)
        n15 = await pg.locator('.panel:has-text("What fits") [data-open^=VQ]').count(); await click('[data-set=time][data-value="5"]')(pg); n5 = await pg.locator('.panel:has-text("What fits") [data-open^=VQ]').count(); await click('[data-set=time][data-value="60"]')(pg); n60 = await pg.locator('.panel:has-text("What fits") [data-open^=VQ]').count(); check("more time, more questions", 0 < n5 < n15 < n60, (n5, n15, n60)); await click('[data-set=time][data-value="15"]')(pg)
        # a practice run: a hint, a miss with a reason, a good answer, one after seeing the solution
        await part("practice")(pg); await click('.page [data-do=run]')(pg); check("the answer is hidden at first", "A good answer covers" not in await T_("dialog")); total = int((await T_("dialog h2")).split(" of ")[1]); await pg.select_option("[data-run=confidence]", "2"); await click('dialog [data-do=hint]')(pg); check("a hint shows", "Hint:" in await T_("dialog")); check("what he chose stays", await pg.input_value("[data-run=confidence]") == "2"); await click('dialog [data-do=reveal]')(pg); check("then the answer", "A good answer covers" in await T_("dialog"))
        await pg.fill("[data-run=wrong]", "Forgot the <b>tax</b> effect"); await pg.select_option("[data-run=cause]", "concept"); await click('dialog [data-score="1"]')(pg); check("saved at once", "Saved" in await toast(), await toast()); check("next question", "Question 2 of" in await T_("dialog h2"))
        await click('dialog [data-do=reveal][data-help=shown]')(pg); check("after seeing it, good is not on offer", await pg.locator('dialog [data-score="3"]').count() == 0 and await pg.locator('dialog [data-score="2"]').count() == 1); await click('dialog [data-score="2"]')(pg)
        for _ in range(total - 2): await click('dialog [data-do=reveal]')(pg); await click('dialog [data-score="3"]')(pg)
        d = await T_("dialog"); check("a summary at the end", "Done" in d and "With a hint" in d and "After seeing the answer" in d, d); await click('dialog .tools [data-do=close]')(pg)
        await part("mistakes")(pg); check("the reason became a mistake, as plain text", "Forgot the <b>tax</b> effect" in await T_("#page")); await pg.locator('.row:has-text("Forgot the")').first.click(); check("with its cause and how to fix it", "Misunderstood the idea" in await T_("dialog") and "Two good answers" in await T_("dialog"), await T_("dialog")); await shut()
        await part("mocks")(pg); check("one session holds the run", await pg.locator('.panel:has(h2:text-is("Done")) .row').count() == 6, await pg.locator('.panel:has(h2:text-is("Done")) .row').count())
        await nav("insights")(pg); check("practice changes no number about real interviews", await funnel() == before, (before, await funnel())); await nav("prep")(pg)
        # mock interview: set up, copied into a chat, then dropped
        await part("mocks")(pg); await click('.title [data-do=mock]')(pg); await click('form .main')(pg); check("the format is required", "Format is required" in await T_(".bad"), await T_(".bad")); await pg.select_option("[name=format]", "superday"); await pg.fill("[name=minutes]", "45"); await pg.fill("[name=style]", "Skeptical"); await click('form .main')(pg); d = await pg.input_value("dialog textarea"); check("the text names the session and hides the key from him", "VS0008" in d and "Do not show what a good answer covers" in d and "[VQ" in d, d); await click('dialog [data-do=copy]')(pg); check("copied", (await pg.evaluate("navigator.clipboard.readText()")) == d); await shut()
        check("a planned mock is not a result", "Set up, not done yet" in await T_("#page"))
        # a debrief for an interview that took place, then a question they asked
        await part("overview")(pg); await click('button:has-text("Write it down")')(pg); check("only interviews that took place are offered", "Penhallow" not in await T_("[name=stage]"), await T_("[name=stage]")); await pg.select_option("[name=format]", "video"); await pg.select_option("[name=record]", "memory"); await pg.fill("[name=covered]", "Terms of a loan"); await pg.fill("[name=gaps]", "The last question"); await click('form .main')(pg); check("debrief saved", "Added interview debrief" in await toast(), await toast())
        await part("next")(pg); await pg.locator('[data-open^=VR]:has-text("round")').first.click(); await pg.wait_for_timeout(200); await click('[data-quick=asked]')(pg); await pg.fill("[name=words]", "What would you ask the owner first?"); await pg.select_option("[name=wording]", "paraphrased"); await pg.fill("[name=topic]", "Commercial judgment"); await pg.select_option("[name=kind]", "case"); await pg.select_option("[name=result]", "partly"); await click('form .main')(pg); check("the question is there, marked as a paraphrase", "What would you ask the owner first?" in await T_("dialog") and "Paraphrased" in await T_("dialog")); await shut()
        await part("bank")(pg); await pg.select_option("[data-pick=bfrom]", "asked"); check("the bank tells asked from prepared", "What would you ask the owner first?" in await T_("#page") and "Walk me through a DCF" not in await T_("#page")); await pg.select_option("[data-pick=bfrom]", ""); await pg.fill("[data-find=words]", "covenant"); check("search narrows", await pg.locator('.panel [data-open^=VQ]').count() == 2, await pg.locator('.panel [data-open^=VQ]').count()); await pg.fill("[data-find=words]", "")
        # his own question
        await click('.title [data-new=drill]')(pg); await pg.fill("[name=text]", "How would you value a toll road?"); await pg.fill("[name=topic]", "Valuation"); await click('form .main')(pg); check("own question saved", "How would you value a toll road?" in await toast(), await toast()); await pg.keyboard.press("Escape")
        # a mark he does not agree with
        await part("mocks")(pg); await pg.locator('.row:has-text("Mock: technical")').first.click(); await pg.wait_for_timeout(200); await pg.locator("dialog summary").first.click(); await pg.locator("dialog [data-quick=dispute]").first.click(); await pg.wait_for_timeout(200); await click('form .main')(pg); check("a reason is needed", "wrong with it? is required" in await T_(".bad"), await T_(".bad")); await pg.fill("[name=why]", "I did say the tax rate"); await pg.fill("[name=score]", "4"); await click('form .main')(pg); check("the dispute is saved", "Disputed" in await toast(), await toast()); await pg.locator("dialog summary").first.click(); check("both marks stay visible", "I did say the tax rate" in await T_("dialog") and "Disputed" in await T_("dialog")); await shut()
        # stories
        await part("stories")(pg); check("gaps are named", "None" in await T_("table") and "The budget nobody could read" in await T_("table")); await pg.locator('.row:has-text("Two views")').click(); await pg.wait_for_timeout(200); await click('dialog [data-do=ready]')(pg); check("an unsettled story cannot be called ready", "still to be confirmed" in await toast(), await toast()); await click('dialog [data-do=chat]')(pg); d = await pg.input_value("dialog textarea"); check("the chat is told what is not confirmed", "Not confirmed yet, so do not use as fact" in d and "do not fill it in" in d, d); await shut()
        # progress, edit and undo, links that open one record, and history
        await part("progress")(pg); check("the chart has a table", await pg.locator("svg.weeks").count() == 1 and await pg.locator("details table").count() == 1); check("no promise about offers", "nothing here predicts an offer" in await T_("#page"))
        await part("topics")(pg); await pg.select_option("[data-pick=tapp]", label="Saltmarsh Capital"); check("readiness says what it is not", "not your chance of an offer" in await T_("#page")); await pg.goto(URL + "#prep/VM0001"); await pg.reload(); await pg.wait_for_selector("dialog[open] h2"); check("a link opens one record", "twice in a buyout" in await T_("dialog h2")); await click('dialog [data-past=mistake]')(pg); check("it has a history", "Version 1" in await T_("dialog")); await shut()
        await pg.goto(URL + "#prep.stories"); await pg.reload(); await pg.wait_for_selector(".sub"); check("a link opens one Prep page", "Stories" == (await T_("h1")).strip(), await T_("h1"))
        # keyboard
        await pg.locator('.sub button').first.focus(); await pg.keyboard.press("Tab"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(150); check("the row of pages works from the keyboard", "Interviews" in await T_("h1"))
        await c.close()
        # a phone, light and dark, every page and one panel
        for scheme in ("light", "dark"):
            c = await b.new_context(viewport=M, color_scheme=scheme, has_touch=True, is_mobile=True, timezone_id="America/Los_Angeles"); pg = await c.new_page(); pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e)))
            await pg.goto(URL); await pg.wait_for_selector("h1"); await tab("prep")(pg)
            for k in ("overview", "next", "practice", "topics", "mistakes", "bank", "stories", "cases", "mocks", "progress"):
                await click(f'.sub [data-value="{k}"]')(pg); wide = await pg.evaluate("document.documentElement.scrollWidth - innerWidth"); seen = await pg.evaluate("(() => { const s = document.querySelector('.sub'), e = s.querySelector('[aria-current]').getBoundingClientRect(), r = s.getBoundingClientRect(); return e.left >= r.left - 1 && e.right <= r.right + 1; })()"); check(f"{k} fits a phone, {scheme}", wide <= 0 and seen, (wide, seen)); await pg.screenshot(path=f"{OUT}/prep-{k}-{scheme}.png", full_page=True)
            small = await pg.evaluate("[...document.querySelectorAll('.page button.btn, .sub button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.textContent)"); check(f"buttons are big enough for a finger, {scheme}", not small, small)
            await click('.sub [data-value="practice"]')(pg); await click('.page [data-do=run]')(pg); await click('dialog [data-do=reveal]')(pg); check(f"practice fits a phone, {scheme}", await pg.evaluate("document.querySelector('dialog .body').scrollWidth <= document.querySelector('dialog .body').clientWidth")); await c.close()
        await b.close()
    check("no errors in the console", not errs, errs)
    print(ok, "Prep checks passed"); sys.exit(bool(fails))
asyncio.run(main())
