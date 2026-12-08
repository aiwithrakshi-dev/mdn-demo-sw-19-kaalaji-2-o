#!/usr/bin/env python3
#! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
# mydesignnexus
"""Record real Kaalaji route clips with headed Chromium under Xvfb.

This is deliberately strict: a route failure is fatal; a static screenshot is never substituted.
Playwright recordVideo is the documented fallback when x11grab is unavailable.
"""
from __future__ import annotations
import argparse
import json
import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError

ROOT = Path(__file__).resolve().parents[1]
FILM = ROOT / "film"
CLIPS = FILM / "clips"
GENERATED = FILM / ".generated"
LOGIN_EMAIL = "priya@raofamily.demo"
LOGIN_PASSWORD = "Demo@12345"
ROUTES = {
    "01-intro": "/app",
    "02-check-in": "/phone/lakshmi",
    "03-understood": "/app/checkins",
    "04-medicines": "/app/medicines",
    "05-alerts": "/app/alerts",
    "06-help-at-home": "/app/needs",
    "07-family-app": "/app",
    "08-weekly-report": "/app/reports",
}
ACTIONS = {
    "01-intro": [],
    "02-check-in": [r"call now|start|answer|sample reply|keypad"],
    "03-understood": [r"check.?ins|read|transcript"],
    "04-medicines": [r"medicines|dose|refill"],
    "05-alerts": [r"alerts|acknowledge|resolution"],
    "06-help-at-home": [r"needs|request|book|accept"],
    "07-family-app": [r"today|family|privacy|pause"],
    "08-weekly-report": [r"reports|weekly|pdf|console"],
}
CHROMIUM_BIN = os.environ.get("CHROMIUM_BIN") or shutil.which("chromium") or shutil.which("google-chrome")

def run_ffmpeg(source: Path, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    command = ["ffmpeg", "-y", "-i", str(source), "-an", "-c:v", "libx264", "-profile:v", "high", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", str(output)]
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(f"ffmpeg clip transcode failed for {source}: {result.stderr[-1200:]}")

def click_anchor(page, pattern: str, log: list[dict[str, Any]], chapter_id: str, started: float) -> bool:
    locator = page.get_by_text(re.compile(pattern, re.I)).first
    try:
        if locator.is_visible(timeout=1000):
            box = locator.bounding_box()
            if box:
                page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                log.append({"chapter": chapter_id, "time": round(time.monotonic() - started, 3), "anchor": pattern, "text": locator.inner_text()})
                return True
    except PlaywrightTimeoutError:
        return False
    return False

def dismiss_banner(page) -> None:
    page.evaluate("""
      () => {
        for (const node of document.querySelectorAll('[data-demo-banner], [data-simulated-banner]')) node.remove();
        for (const node of document.querySelectorAll('body *')) {
          if (node.children.length === 0 && /demo mode|simulated banner/i.test(node.textContent || '')) {
            const parent = node.closest('[role=banner], header, aside, section, div');
            if (parent) parent.style.display = 'none';
          }
        }
      }
    """)

def add_cursor(page) -> None:
    page.add_style_tag(content="""
      #film-cursor{position:fixed;z-index:2147483647;width:12px;height:12px;border:2px solid #fff;border-radius:50%;background:#3E6B57;box-shadow:0 1px 5px rgba(0,0,0,.25);pointer-events:none;transform:translate(-50%,-50%)}
      .film-click-ripple{position:fixed;z-index:2147483646;width:42px;height:42px;border:2px solid #3E6B57;border-radius:50%;pointer-events:none;transform:translate(-50%,-50%);animation:film-ripple .45s ease-out forwards}@keyframes film-ripple{to{opacity:0;transform:translate(-50%,-50%) scale(1.6)}}
    """)
    page.evaluate("""
      () => { const c=document.createElement('div'); c.id='film-cursor'; document.body.appendChild(c); document.addEventListener('mousemove', e => { c.style.left=e.clientX+'px'; c.style.top=e.clientY+'px'; }); document.addEventListener('click', e => { const r=document.createElement('div'); r.className='film-click-ripple'; r.style.left=e.clientX+'px'; r.style.top=e.clientY+'px'; document.body.appendChild(r); setTimeout(()=>r.remove(),500); }); }
    """)

def ensure_auth(page, base_url: str) -> None:
    if "/login" not in page.url and not page.get_by_text(re.compile(r"sign in|log in", re.I)).count():
        return
    email = page.locator('input[type="email"], input[name="email"]').first
    password = page.locator('input[type="password"], input[name="password"]').first
    if not email.count() or not password.count():
        raise RuntimeError(f"Authentication required at {page.url}, but login fields were not found.")
    email.fill(LOGIN_EMAIL)
    password.fill(LOGIN_PASSWORD)
    page.get_by_role("button", name=re.compile(r"sign in|log in|continue", re.I)).first.click()
    page.wait_for_load_state("networkidle", timeout=15000)
    if "/login" in page.url:
        raise RuntimeError("Demo login did not leave the login route.")

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--timeline", required=True)
    ns = parser.parse_args()
    timeline = json.loads(Path(ns.timeline).read_text())
    GENERATED.mkdir(parents=True, exist_ok=True)
    CLIPS.mkdir(parents=True, exist_ok=True)
    if not os.environ.get("DISPLAY"):
        xvfb = subprocess.Popen(["Xvfb", ":99", "-screen", "0", "1440x934x24", "-nolisten", "tcp"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.environ["DISPLAY"] = ":99"
    else:
        xvfb = None
    recorder_log: list[dict[str, Any]] = []
    try:
        with sync_playwright() as p:
            launch_kwargs = {"headless": False, "args": ["--no-sandbox"]}
            if CHROMIUM_BIN:
                launch_kwargs["executable_path"] = CHROMIUM_BIN
            browser = p.chromium.launch(**launch_kwargs)
            context = browser.new_context(viewport={"width": 1440, "height": 934}, record_video_dir=str(GENERATED / "recorded"), record_video_size={"width": 1440, "height": 934})
            for segment in timeline["chapters"]:
                chapter_id = segment["id"]
                if chapter_id not in ROUTES:
                    continue
                page = context.new_page()
                started = time.monotonic()
                page.goto(ns.base_url.rstrip("/") + ROUTES[chapter_id], wait_until="domcontentloaded", timeout=45000)
                response_status = page.evaluate("() => performance.getEntriesByType('navigation')[0]?.responseStatus || 200")
                if int(response_status) >= 400:
                    raise RuntimeError(f"Route {ROUTES[chapter_id]} returned HTTP {response_status}.")
                ensure_auth(page, ns.base_url)
                page.wait_for_timeout(800)
                dismiss_banner(page)
                add_cursor(page)
                actions: list[dict[str, Any]] = []
                missing_anchors: list[str] = []
                for pattern in ACTIONS[chapter_id]:
                    if not click_anchor(page, pattern, actions, chapter_id, started):
                        missing_anchors.append(pattern)
                    page.wait_for_timeout(250)
                page.mouse.move(720, 467)
                page.wait_for_timeout(max(1000, int(segment["duration"] * 1000)))
                video = page.video
                page.close()
                if video is None:
                    raise RuntimeError(f"No Playwright video was produced for {chapter_id}.")
                raw_path = Path(video.path())
                raw_copy = GENERATED / "recorded" / f"{chapter_id}.webm"
                if raw_path.resolve() != raw_copy.resolve():
                    shutil.copy2(raw_path, raw_copy)
                output = CLIPS / f"{chapter_id}.recorded.mp4"
                run_ffmpeg(raw_copy, output)
                recorder_log.append({"chapter": chapter_id, "route": ROUTES[chapter_id], "duration": segment["duration"], "viewport": {"width": 1440, "height": 934}, "capture": "Playwright recordVideo fallback under Xvfb", "status": "non-ready/illustrative" if missing_anchors else "ready", "missingAnchors": missing_anchors, "actions": actions, "output": str(output.relative_to(ROOT))})
            context.close()
            browser.close()
    finally:
        if xvfb:
            xvfb.terminate()
    (GENERATED / "recorder-log.json").write_text(json.dumps({"baseUrl": ns.base_url, "chapters": recorder_log, "nonReady": [row["chapter"] for row in recorder_log if row["status"] != "ready"]}, indent=2) + "\n")
    non_ready = [row["chapter"] for row in recorder_log if row["status"] != "ready"]
    if non_ready:
        raise RuntimeError(f"Recorded clips are non-ready/illustrative because expected interactions were absent: {', '.join(non_ready)}")
    print(f"[film] recorded {len(recorder_log)} real route clips")

if __name__ == "__main__":
    main()
