"""Exercise the actual Studio WASM host without game skins."""
import functools
import http.server
import pathlib
import shutil
import sys
import threading
from playwright.sync_api import sync_playwright, expect

root = pathlib.Path(__file__).resolve().parents[1]
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root / "web")
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"))
    page = browser.new_page(viewport={"width":1280,"height":846})
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: requests.append(r.url))
    url = f"http://127.0.0.1:{server.server_port}/"
    for width in (390,1440):
        page.set_viewport_size({"width":width,"height":900})
        page.goto(url)
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        assert page.evaluate("Array.from(document.images).every(i => i.naturalWidth > 0)")
        expect(page.get_by_role("link", name="Open Studio", exact=False).first).to_have_attribute("href","studio.html")
        for name, target in [("3D Lab","lab"),("Level Editor","level"),("Engine Studio","studio")]:
            page.get_by_role("button", name=name, exact=True).click()
            expect(page.locator("article:visible")).to_have_attribute("id",target)
    page.set_viewport_size({"width":1280,"height":846})
    page.goto(url+"studio.html")
    expect(page.locator("#st-nodes")).to_have_text("7")
    assert not errors, errors
    assert not any("/ui/" in u or "/assets/dd/" in u for u in requests)
    page.evaluate("document.fonts.ready")
    page.wait_for_function("document.querySelector('#sky-art').naturalWidth > 0")
    sky = page.locator('#sky')
    sample = "() => document.querySelector('canvas').getContext('2d').getImageData(660,95,1,1).data.join()"
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    pixel = page.evaluate(sample)
    initial = page.locator("#st-crc-val").inner_text()
    sky.click()
    expect(sky).to_have_attribute("aria-pressed","false")
    page.wait_for_function(f"p => ({sample})() !== p", arg=pixel, timeout=3000)
    sky.click()
    expect(sky).to_have_attribute('aria-pressed','true')
    page.mouse.move(0,0)
    page.wait_for_function(f"p => ({sample})() === p", arg=pixel, timeout=3000)
    expect(page.locator("#st-crc-val")).to_have_text(initial)
    if "--capture" in sys.argv:
        page.screenshot(path=str(root / "web/studio-preview.png"))
    def act(n):
        page.locator(f'[data-act="{n}"]').click(timeout=3000)
    before = page.locator("#st-crc-val").inner_text()
    page.mouse.move(1180,212)
    page.mouse.down()
    page.mouse.move(1210,212,steps=6)
    page.mouse.up()
    expect(page.locator("#st-crc-val")).not_to_have_text(before)
    act(15)
    expect(page.locator("#st-crc-val")).to_have_text(before)
    act(10)
    expect(page.locator("#st-nodes")).to_have_text("8")
    edited = page.locator("#st-crc-val").inner_text()
    expect(page.locator("#btn-save-bscn")).to_have_text("Save")
    page.select_option("#lang","pl")
    expect(page.locator("#btn-save-bscn")).to_have_text("Zapisz")
    expect(page.locator("#st-crc-val")).to_have_text(edited)
    act(15)
    expect(page.locator("#st-nodes")).to_have_text("7")
    act(16)
    crc = page.locator("#st-crc-val").inner_text()
    act(1)
    act(2)
    act(3)
    act(1)
    expect(page.locator("#st-crc-val")).to_have_text(crc)
    expect(page.locator("#st-seal-text")).to_contain_text("Przywrócono")
    page.select_option("#lang","en")
    expect(page.locator("#btn-load-bscn")).to_have_text("Open")
    expect(page.locator("#st-crc-val")).to_have_text(crc)
    with page.expect_download() as save:
        page.click("#btn-save-bscn")
    act(15)
    page.set_input_files("#file-bscn",save.value.path())
    expect(page.locator("#st-nodes")).to_have_text("8")
    assert not errors, errors
    act(11)
    act(12)
    expect(page.locator("#library")).to_be_hidden()
    page.click("#add")
    act(13)
    expect(page.locator("#st-nodes")).to_have_text("11")
    expect(page.locator("#library")).to_be_hidden()
    assert not errors, errors
    browser.close()
    server.shutdown()
