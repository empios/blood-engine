"""Browser integration test. Requires Playwright and Chromium on PATH."""
import functools
import http.server
import pathlib
import shutil
import sys
import threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1] / "web"
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    browser = pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"),
                                args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "gpu-test.html" + ("?bench" if "--bench" in sys.argv else ""))
    page.wait_for_function("document.querySelector('pre').textContent !== 'RUNNING'")
    result = page.locator("pre").inner_text()
    print(browser.version, result, flush=True)
    assert result.startswith("PASS"), result
    page.add_init_script("""const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text,...args) {
        if (text.startsWith('WEBGL2') || text.startsWith('PURE BLOOD')) window.backend=text;
        return fill.call(this,text,...args);
      };
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        const ctx=get.call(this,type,...args);
        if(type==='webgl2') window.device=ctx;
        return ctx;
      };""")
    page.goto(url + "lab3d.html?renderer=webgl2", wait_until="domcontentloaded")
    page.wait_for_function("window.backend?.startsWith('WEBGL2 · 1')")
    page.evaluate("window.loss=device.getExtension('WEBGL_lose_context'); loss.loseContext()")
    page.wait_for_function("window.backend?.startsWith('PURE BLOOD')")
    page.evaluate("loss.restoreContext()")
    page.wait_for_function("window.backend?.startsWith('WEBGL2 · 1')")
    assert not errors, errors
    print("Lab 3D WebGL2 → Canvas → WebGL2 PASS")
    browser.close()
    server.shutdown()
