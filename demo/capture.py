"""Capture the real Worker. Never attaches to an existing site or uses saved sign-in data."""
import os, subprocess, tempfile, time, re, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs/images'
OUT.mkdir(parents=True,exist_ok=True)
env = dict(os.environ, RELEASE='1', CLOUDFLARE_CF_FETCH_ENABLED='false')
SITE = 'https://localhost:8799/'
with tempfile.NamedTemporaryFile(mode="w+",encoding="utf-8") as log:
    proc = subprocess.Popen(['node','demo/serve.mjs'],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT)
    try:
        for _ in range(1100):
            output = pathlib.Path(log.name).read_text()
            match = re.search(r'Temporary local owner key \(keep private\): ([a-f0-9]{64})', output)
            if match: break
            if proc.poll() is not None: raise RuntimeError(re.sub('[a-f0-9]{64}','(hidden)',output[-1000:]))
            time.sleep(.25)
        else: raise RuntimeError('Local Worker never became ready')
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            print(browser.version,flush=True)
            errors=[]
            def open_site(width,height,scheme='light'):
                ctx=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=1.5 if width>800 else 2,timezone_id='America/New_York',locale='en-US',ignore_https_errors=True,color_scheme=scheme)
                ctx.route('**/*',lambda r: r.continue_() if r.request.url.startswith(SITE) else r.abort())
                p=ctx.new_page()
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.set_default_timeout(35000)
                p.goto(SITE)
                p.wait_for_selector('form [name=key]')
                return p
            def login():
                p.fill('form [name=key]',match[1])
                p.click('form button')
                p.wait_for_selector('.kpi')
            def shot(name):
                p.mouse.move(1,1)
                p.wait_for_timeout(480)
                assert not p.locator('input[name=key]').count() or not p.input_value('[name=key]')
                assert not p.locator('dialog[open] .key:not(.plainkey)').count()
                assert not re.search(r'\b[a-f0-9]{64}\b',p.locator('body').inner_text())
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
                p.screenshot(path=OUT/(name+'.png'),animations='disabled')
                print(name,p.locator('h1').first.inner_text(),flush=True)
            def hit(s):
                p.locator(s).first.click()
                p.wait_for_timeout(300)
            def nav(k):
                while p.locator('dialog[open]').count():
                    p.keyboard.press('Escape')
                    p.wait_for_timeout(200)
                hit('aside [data-go="'+k+'"]')
                p.evaluate('scrollTo(0,0)')
            def sub(x):
                hit('.sub [data-value="'+x+'"]')
            def pill(k,v):
                hit(f'[data-set="{k}"][data-value="{v}"]')
            p=open_site(1440,960)
            shot('sign-in')
            login()
            assert 'Pocket Orchard' in p.locator('main').inner_text()
            shot('today')
            if p.locator('.news').count():
                if p.locator('.news button:has-text("Show all")').count():hit('.news button:has-text("Show all")')
                p.locator('.news').first.evaluate("e=>e.scrollIntoView({block:'center'})")
                shot('mail')
            nav('pipeline')
            shot('pipeline')
            pill('view','tests')
            shot('assessments')
            pill('view','limits')
            shot('limits')
            nav('people')
            pill('who','all')
            shot('contacts')
            hit('tr button:has-text("Maren Ashgrove")')
            shot('profile')
            hit('dialog [data-past=person]')
            shot('versions')
            nav('people')
            pill('who','all')
            hit('tr button:has-text("Elia Fern")')
            shot('friend')
            nav('keep')
            shot('relationships')
            sub('theirs')
            shot('moments')
            sub('mine')
            shot('news')
            nav('network')
            pill('net','firms')
            shot('organizations')
            pill('net','intros')
            shot('introductions')
            pill('net','map')
            p.wait_for_selector('.map .dot')
            shot('map')
            nav('prep')
            p.wait_for_selector('.sub')
            shot('prep')
            sub('next')
            shot('interviews')
            sub('practice')
            shot('practice')
            hit('.page [data-do=chat]')
            p.wait_for_selector('dialog textarea')
            shot('assistant')
            nav('insights')
            shot('insights')
            nav('questions')
            shot('questions')
            nav('history')
            p.wait_for_selector('.page .row')
            shot('history')
            nav('today')
            hit('aside [data-do=settings]')
            shot('settings')
            p.context.close()
            p=open_site(1440,960,'dark')
            login()
            shot('dark')
            p.context.close()
            for width in (390,430):
                p=open_site(width,844 if width==390 else 932,'light' if width==390 else 'dark')
                login()
                shot('phone-today' if width==390 else 'phone-dark')
                hit('.tabs [data-go=keep]')
                shot('phone-relationships' if width==390 else 'phone-follow-up')
                hit('.tabs [data-go=pipeline]')
                shot('phone-pipeline' if width==390 else 'phone-applications')
                p.context.close()
            browser.close()
            assert not errors,errors
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:proc.wait(12)
            except subprocess.TimeoutExpired:proc.kill()
