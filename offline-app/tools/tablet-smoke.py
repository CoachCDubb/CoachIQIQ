"""Exercise the built site with synthetic data and an isolated tablet browser."""
from functools import partial
from http.client import RemoteDisconnected
from urllib.request import urlopen
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
import os
import threading
import traceback

from playwright.sync_api import sync_playwright, expect


class Static(SimpleHTTPRequestHandler):
    unavailable = threading.Event()

    def do_GET(self):
        if self.unavailable.is_set():
            # Drop the transport before sending any HTTP status, even for assets.
            self.close_connection = True
            return
        super().do_GET()

    def log_message(self, *args):
        pass


def exercise(browser, url):
    context = browser.new_context(viewport={"width": 1024, "height": 768}, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)

    def tap(action):
        page.tap(f'[data-action="{action}"]')

    page.goto(url)
    tap("prepare")
    expect(page.locator(".readiness.ready")).to_be_visible(timeout=20000)
    tap("new")
    page.fill("#newTeam", "Smoke team")
    page.fill("#newOpponent", "Visitors")
    page.select_option("#newTracking", "Basic")
    page.locator("#newGameForm").evaluate("(form) => form.requestSubmit()")
    page.tap('[data-action=points][data-points="2"]')
    expect(page.locator(".scoreboard strong").first).to_have_text("2")
    page.tap('[data-action=tag][data-index="0"]')
    expect(page.locator(".tracking-tags")).to_contain_text("×1")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    # WebKit automation can reject navigation before consulting the worker
    # when set_offline is used. Take the origin down for both engines instead.
    Static.unavailable.set()
    # Probe outside the page so the deliberately dropped request cannot
    # produce service-worker page errors that obscure genuine app errors.
    try:
        with urlopen(url + "uncached-probe", timeout=3):
            raise AssertionError("Origin still responds")
    except RemoteDisconnected:
        pass
    if browser.browser_type.name == "chromium":
        context.set_offline(True)
    page.reload()
    tap("open")
    expect(page.locator(".tracking-tags")).to_contain_text("×1")
    tap("game-more")
    tap("recover-save")
    page.tap("#restorePrior")
    expect(page.locator(".tracking-tags")).not_to_contain_text("×1")
    expect(page.locator(".scoreboard strong").first).to_have_text("2")

    Static.unavailable.clear()
    if browser.browser_type.name == "chromium":
        context.set_offline(False)
    stale = context.new_page()
    stale.goto(url)
    stale.tap("[data-action=open]")
    page.tap('[data-action=points][data-points="3"]')
    expect(page.locator(".scoreboard strong").last).to_have_text("3")
    stale.tap('[data-action=points][data-points="2"]')
    expect(stale.locator("#storageError")).to_contain_text("another tab")
    stale.tap("[data-action=latest-game]")
    expect(stale.locator(".scoreboard strong")).to_have_text(["2", "3"])
    expect(stale.locator("#storageError")).to_be_hidden()
    stale.close()

    page.tap("#homeButton")
    tap("device-health")
    expect(page.locator("#modalBody")).to_contain_text("Storage write verified")
    with page.expect_download() as download:
        page.tap("[data-part]")
    payload = download.value.path().read_bytes()
    assert len(json.loads(payload)["games"][0]["possessions"]) == 2

    clean = browser.new_context()
    restored = clean.new_page()
    restored.on("pageerror", lambda error: errors.append(str(error)))
    restored.goto(url)
    expect(restored.locator("[data-action=new]").first).to_be_visible()
    restored.set_input_files("#importFile", {"name": "games.json", "mimeType": "application/json", "buffer": payload})
    expect(restored.locator(".scoreboard strong")).to_have_text(["2", "3"])
    assert not errors, errors
    print("PASS: offline reload, draft, recovery, tab conflict and fresh-profile restore")


if __name__ == "__main__":
    handler = partial(Static, directory=str(Path(__file__).resolve().parents[1] / "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        engine = getattr(pw, os.environ.get("BROWSER", "chromium"))
        browser = engine.launch(executable_path=os.environ.get("BROWSER_PATH"))
        try:
            exercise(browser, f"http://127.0.0.1:{server.server_port}/")
        except Exception as exc:
            # Surface the failing synthetic step in the PR check summary.
            if os.environ.get("GITHUB_ACTIONS"):
                frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == __file__]
                line = frames[-1].lineno if frames else 1
                message = str(exc)[:800].replace("%", "%25").replace("\n", "%0A").replace("\r", "%0D")
                print(f"::error file=offline-app/tools/tablet-smoke.py,line={line}::{message}")
            raise
        finally:
            browser.close()
            server.shutdown()
