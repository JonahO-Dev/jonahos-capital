"""A new installation must protect a first contact without requiring a page reload."""
import json
import secrets
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
key = secrets.token_hex(32)
server = subprocess.Popen(["node", "tests/serve.mjs", "8818", key], cwd=root,
                          stdout=subprocess.PIPE, text=True)
try:
    for line in server.stdout:
        if line.strip() == "ready":
            break
    else:
        raise RuntimeError("Test Worker did not start")
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(ignore_https_errors=True, viewport={"width": 1440, "height": 960})
        page.set_default_timeout(30000)
        page.goto("https://localhost:8818/")
        page.fill("[name=key]", key)
        page.click("form button")
        page.click(".top [data-do=add]")
        page.click("[data-quick=person]")
        page.fill("[name=name]", "Fable Thimble")
        page.select_option("[name=origin]", "peer")
        page.click("form .main")
        page.wait_for_selector("#toast [data-do=undo]")
        page.keyboard.press("Escape")
        page.click("aside [data-do=settings]")
        page.wait_for_selector("[data-do=backup]")
        assert page.locator("[data-do=reset], [data-restore]").count() == 0
        with page.expect_download() as event:
            page.click("[data-do=backup]")
        backup = json.loads(event.value.path().read_text())
        assert backup["made_up"] is False and len(backup["tables"]["person"]) == 1
        page.reload()
        page.click("aside [data-do=settings]")
        page.wait_for_selector("[data-do=backup]")
        assert page.locator("[data-do=reset], [data-restore]").count() == 0
        browser.close()
        print("PASS first contact hides replacement actions immediately, exports protected data and survives refresh")
finally:
    server.terminate()
    server.wait(timeout=30)
