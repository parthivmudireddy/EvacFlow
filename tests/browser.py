import os
from playwright.sync_api import sync_playwright

errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"), args=["--enable-unsafe-swiftshader"]
    )
    p = b.new_page(viewport={"width": 1440, "height": 900})
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    p.goto("http://127.0.0.1:8770")
    p.wait_for_function("document.querySelector('#status').textContent=='Engine ready'")
    p.wait_for_timeout(800)

    def seek(n):
        p.locator("#scrub").evaluate(
            "(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))}", n
        )
        assert str(n).zfill(3) in p.inner_text("#clock")

    def click(key):
        p.click("#" + key)

    def ready():
        p.wait_for_function(
            "!document.querySelector('#run').disabled && document.querySelector('#status').textContent=='Engine ready'"
        )

    def pixels():
        p.wait_for_timeout(450)
        return p.locator("#map").screenshot()

    original = pixels()
    assert p.is_visible("#map")
    assert p.input_value("#scenario") == "5"
    click("focus")
    assert p.locator("#map").bounding_box()["width"] > 1200
    p.keyboard.press("Escape")
    p.wait_for_timeout(600)
    p.mouse.click(756, 405)
    print("selection", p.text_content("#selection"), p.input_value("#who"))
    assert p.is_visible("#detail")
    who = p.input_value("#who")
    click("forward")
    assert "Tick 1" in p.inner_text("#selection") and who == p.input_value("#who")
    click("back")
    click("analysis")
    click("view")
    plan = pixels()
    assert plan != original
    click("heat")
    assert p.is_visible("#scale") and pixels() != plan
    click("heat")
    click("iso")
    p.mouse.move(660, 390)
    p.mouse.down()
    p.mouse.move(790, 415, steps=4)
    p.mouse.up()
    rotated = pixels()
    click("cameraReset")
    assert pixels() != rotated
    click("guide")
    p.locator("#help button").first.click()
    click("experiment")
    p.wait_for_function("document.querySelector('#compare').getAttribute('aria-pressed')==='true'")
    ready()
    assert p.input_value("#count") == "100"
    assert p.input_value("#scrub") == "0"
    assert p.is_visible("#baseline")
    click("end")
    assert p.input_value("#scrub") == "120"
    print(p.inner_text("#metrics"))
    assert all(str(x) in p.inner_text("#metrics") for x in [513, 403, 99])
    click("person")
    assert "Evacuated" in p.inner_text("#selection")
    click("analysis")
    seek(10)
    p.locator("#exits input").first.check()
    click("branch")
    ready()
    assert "fork 10" in p.inner_text("#event").lower()
    seek(9)
    assert "×" not in p.inner_text("table")
    seek(10)
    assert "×" in p.inner_text("table")
    click("compare")
    click("play")
    p.wait_for_function("document.querySelector('#scrub').value>10")
    click("play")
    assert "Play" in p.inner_text("#play")
    p.select_option("#scenario", "3")
    click("run")
    ready()
    seek(120)
    assert "Unreachable\t100" in p.inner_text("#metrics")
    p.set_viewport_size(dict(width=390, height=840))
    assert p.evaluate("document.body.scrollWidth<=390")
    assert not errors, errors
    print("Browser flow passed")
