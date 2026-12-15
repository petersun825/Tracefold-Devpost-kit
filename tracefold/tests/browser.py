"""Optional end-to-end checks. Run after npm start in a separate terminal."""
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.environ.get("TRACEFOLD_URL", "http://127.0.0.1:3000/")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 1360, "height": 830})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)
    page.goto(url)
    page.evaluate("document.fonts.ready")
    assert "6.83" in page.inner_text("#metrics")
    assert page.locator(".track").count() == 8
    page.click("#cycles")
    assert "Cycle 4" in page.inner_text("#results")
    page.click("#focus")
    assert page.inner_text("#factor") != "1×"
    page.click("#source")
    assert "THREPLY" in page.inner_text("#content")
    assert "THRUNNING" in page.inner_text("#content")
    page.click("#close")
    page.click("#fit")
    page.click("#waits")
    page.click('tr[data-line="2"]')
    assert "affinity" in page.inner_text("#inspector")
    page.click("#compare")
    page.click('[data-sample="1"]')
    assert "2.85 ms" in page.inner_text("#content")
    page.click("#use")
    assert "2.85" in page.inner_text("#metrics")
    page.click("#guide")
    page.click("#openFromGuide")
    page.set_input_files("#file", {"name": "bad.kev", "mimeType": "application/octet-stream", "buffer": b"\0bad"})
    page.wait_for_selector("#error:not(:empty)")
    assert "traceprinter" in page.inner_text("#error")
    page.set_input_files("#file", root/"examples"/"ahu.txt")
    page.wait_for_selector("#dialog", state="hidden")
    page.click("#settings")
    page.fill("#budget", "3")
    page.fill("#limit", "7")
    page.click("#limits .solid")
    assert page.locator("tr[data-line]").count() == 1
    page.click("#export")
    with page.expect_download() as dl:
        page.click("#json")
    report = json.loads(dl.value.path().read_text())
    assert report["budgetUs"] == 3000 and report["controlLoop"]["late"] == 0
    assert len(report["overruns"]) == 1
    page.click("#filter")
    page.fill("#search", "fan")
    page.click("#apply")
    assert page.locator(".timeline").count() == 1
    page.click("#clearFilter")
    page.click(".timeline:nth-child(2) button")
    page.click("#pick")
    assert "Cycle 4" in page.inner_text("#results")
    page.click("#switch")
    page.click('[data-sample="2"]')
    assert "pump_drive" in page.inner_text("#metrics")
    page.click("#import")
    payload = (root/"examples"/"ahu.txt").read_bytes().replace(b"fan_ctrl", b"<img onerror=test>")
    page.set_input_files("#file", {"name": "<script>.txt", "mimeType": "text/plain", "buffer": payload})
    page.wait_for_selector("#dialog", state="hidden")
    assert page.locator("img").count() == 0
    page.click("#switch")
    page.click('[data-sample="0"]')
    for w in [320,375,390,600,680,768,912,1024,1200,1440,1920]:
        page.set_viewport_size({"width": w, "height": 844})
        page.wait_for_timeout(120)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        assert page.evaluate("[...document.querySelectorAll('canvas')].every(c=>c.width>0)")
    assert not errors, errors
    browser.close()
    print("Browser checks passed including 11 viewport widths")
