"""Real browser demonstration; requires a compiled engine and Playwright Chromium."""

import importlib.util
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("bridge", root / "server.py")
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)
if not bridge.EXE.is_file():
    raise SystemExit("Build the Haskell engine first.")

output = root / "demo-output"
output.mkdir(exist_ok=True)
with ThreadingHTTPServer(("127.0.0.1", 0), bridge.Handler) as http:
    thread = Thread(target=http.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=[
                "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
            ])
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{http.server_port}")
                expect(page.locator("#status")).to_have_text("Engine ready", timeout=120000)
                page.locator("#experiment").click()
                expect(page.locator("#compare")).to_have_attribute("aria-pressed", "true", timeout=120000)
                expect(page.locator("#status")).to_have_text("Engine ready")
                expect(page.locator("#clock")).to_contain_text("000")
                page.screenshot(path=str(output / "comparison-tick-0.png"), full_page=True)
                page.locator("#end").click()
                expect(page.locator("#comparisonResult")).to_have_text(
                    "At tick 120: baseline 60 evacuated / alternative 100 evacuated. Compare conflicts and completion below."
                )
                expect(page.locator("#metrics").get_by_role("row").filter(has_text="Conflicts")).to_contain_text("513")
                expect(page.locator("#metrics").get_by_role("row").filter(has_text="Conflicts")).to_contain_text("403")
                assert not errors, errors
                page.screenshot(path=str(output / "comparison-tick-120.png"), full_page=True)
            finally:
                browser.close()
    finally:
        http.shutdown()
        thread.join()

print("Real Chromium comparison passed; screenshots recorded in demo-output/.")
