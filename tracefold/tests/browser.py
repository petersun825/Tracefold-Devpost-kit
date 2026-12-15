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
    requests = []
    page.on("request",lambda req: requests.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    page.goto(url)
    page.context.set_offline(True)
    page.evaluate("document.fonts.ready")
    assert page.is_visible("#tour") and not page.is_visible("#analyzer")
    assert page.locator("#cyclesPlot .cycleBar").count() == 7
    assert "1.83 ms" in page.inner_text("#lateNote")
    def wait_until(predicate):
        # Poll from Playwright so the page never needs unsafe-eval.
        for _ in range(100):
            if page.evaluate(predicate):
                return
            page.wait_for_timeout(50)
        raise AssertionError(predicate)

    page.click("#narrate")
    wait_until("tourVoice.currentTime > 0")
    assert "Tracefold" in page.inner_text("#spoken")
    # Inspecting equipment pauses the tour and must never advance the active story.
    page.click("#equipmentButton")
    page.wait_for_selector("#equipment[open]")
    assert page.input_value("#kernel") == "linux" and page.is_disabled("#kernel")
    assert "No direct" in page.inner_text("#fitHeading")
    assert "39M-34SI.pdf#page=33" in page.locator("#unitSources a").last.get_attribute("href")
    page.click("#gateway")
    assert page.input_value("#kernel") == "unknown" and page.is_enabled("#kernel")
    page.select_option("#kernel", "qnx")
    assert "tracelogger" in page.inner_text("#fitNote")
    page.select_option("#captureKind", "trend")
    assert "kernel trace is required" in page.inner_text("#fitHeading")
    page.select_option("#captureKind", "kev")
    assert "Convert" in page.inner_text("#fitHeading")
    page.select_option("#captureKind", "text")
    assert "Candidate" in page.inner_text("#fitHeading") and "gateway" in page.inner_text("#fitNote")
    page.click("#controller")
    assert page.is_hidden("#equipmentAction") and page.is_disabled("#kernel")
    page.select_option("#unit", index=1)
    assert page.input_value("#kernel") == "unknown" and page.is_enabled("#kernel")
    page.click("#modelList summary")
    rows = page.locator("#modelRows button")
    assert rows.count() == 14 and rows.filter(has_text="OS unknown").count() == 13
    rows.filter(has_text="Skyline").click()
    assert page.input_value("#maker") == "Daikin Applied" and "Main BSP" in page.inner_text("#unitNotes")
    assert "OAH" in page.input_value("#unit") and page.input_value("#kernel") == "unknown"
    for brand in ["Carrier", "Trane", "Daikin Applied", "Johnson Controls", "Siemens"]:
        page.select_option("#maker", brand)
        for i in range(page.locator("#unit option").count()):
            page.select_option("#unit", index=i)
            assert page.locator('#unitSources a[href^="https://"]').count() > 0
            assert page.is_hidden("#equipmentAction")
    page.select_option("#maker", "Other or custom")
    assert page.locator("#unitSources a").count() == 0
    page.select_option("#kernel", "other")
    assert "No direct" in page.inner_text("#fitHeading")
    page.click("#kernelHelp summary")
    assert "procnto-smp-instr" in page.inner_text("#kernelHelp")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Escape")
    page.wait_for_selector("#equipment", state="hidden")
    assert page.is_visible("#cyclesPlot")
    assert page.is_hidden("#spoken")
    assert page.evaluate("tourVoice.paused")
    page.click("#narrate")
    # Seek near the end of each real audio track to exercise automatic progression.
    for step in range(4):
        wait_until("() => !tourVoice.paused && tourVoice.currentTime > 0 && tourVoice.readyState>=2")
        page.evaluate("tourVoice.currentTime=tourVoice.duration-.12")
        if step < 3:
            page.wait_for_selector(f".storyStep:nth-child({step+2}):visible")
    page.wait_for_selector('#narrate:has-text("Replay")')
    page.click("#narrate")
    wait_until("!tourVoice.paused && tourVoice.currentTime > 0")
    page.click("#nextStep")
    assert page.evaluate("tourVoice.paused")
    assert "71%" in page.inner_text("#waitExplanation")
    page.click("#rawEvents")
    assert "THREPLY" in page.inner_text("#content") and "Line 161" in page.inner_text("#content")
    page.click("#close")
    page.click("#nextStep")
    assert "0 of 8 late" in page.inner_text("#runCompare")
    page.fill("#testLimit", "2.5")
    assert "Both runs miss" in page.inner_text("#testVerdict")
    page.fill("#testLimit", "7")
    assert "Both runs pass" in page.inner_text("#testVerdict")
    page.click("#resetLimit")
    assert "5.00 ms" in page.inner_text("#limitValue")
    page.click("#nextStep")
    assert page.inner_text("#dollars") == "$7,200" and "72 hours" in page.inner_text("#hours")
    page.fill("#minutes","30")
    assert page.inner_text("#dollars") == "$4,800"
    page.fill("#rate","0")
    assert page.inner_text("#dollars") == "$0"
    page.fill("#cases","-1")
    assert page.inner_text("#dollars") == "—"
    page.click("#resetCost")
    assert page.inner_text("#dollars") == "$7,200"
    page.click("#prevStep")
    page.keyboard.press("ArrowRight")
    page.click("#nextStep")
    assert page.is_visible("#analyzer")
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
    page.click("#equipmentButton")
    page.select_option("#kernel", "qnx")
    page.select_option("#captureKind", "kev")
    page.click("#equipmentAction")
    page.wait_for_selector("#openFromGuide")
    page.click("#close")
    assert "2.85" in page.inner_text("#metrics")
    page.click("#equipmentButton")
    page.select_option("#captureKind", "text")
    page.click("#equipmentAction")
    page.wait_for_selector("#file", state="attached")
    page.click("#close")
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
    # Replaying the example cannot change imported trace settings or selected thread.
    page.click("#startTour")
    page.click("#nextStep")
    page.click("#rawEvents")
    page.click("#close")
    page.click("#skipTour")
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
    page.click("#startTour")
    for w in [320,375,390,540,600,680,741,768,912,1024,1200,1440,1920]:
        page.set_viewport_size({"width": w, "height": 844})
        for i in range(1,5):
            page.click(f"#steps button:nth-child({i})")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (w,i)
            assert page.evaluate("tourBody.scrollWidth <= tourBody.clientWidth+1"), (w,i)
    page.evaluate("location.hash = 'equipment'")
    page.wait_for_selector("#equipment[open]")
    page.click("#modelList summary")
    for w in [320, 390, 680, 685, 768, 1024, 1440]:
        page.set_viewport_size({"width": w, "height": 844})
        assert page.evaluate("equipment.scrollWidth <= equipment.clientWidth"), w
    page.click("#equipmentClose")
    wait_until("location.hash === ''")
    assert len(requests)==1, requests
    assert not errors, errors
    browser.close()
    print("Browser checks passed offline including equipment, audio, tour at 13 widths and analyzer at 11 widths")
