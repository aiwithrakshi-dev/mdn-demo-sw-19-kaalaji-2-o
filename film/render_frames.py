#!/usr/bin/env python3
#! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
# mydesignnexus
"""Render the React/GSAP film page frame-by-frame into an H.264 silent master."""
from __future__ import annotations
import argparse
import json
import os
import shutil
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

CHROMIUM_BIN = os.environ.get("CHROMIUM_BIN") or shutil.which("chromium") or shutil.which("google-chrome")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--timeline", required=True)
    parser.add_argument("--out", required=True)
    ns = parser.parse_args()
    timeline = json.loads(Path(ns.timeline).read_text())
    fps = int(timeline["fps"])
    duration = float(timeline["duration"])
    output = Path(ns.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = subprocess.Popen([
        "ffmpeg", "-y", "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
        "-an", "-c:v", "libx264", "-profile:v", "high", "-crf", "20", "-pix_fmt", "yuv420p",
        "-r", str(fps), "-movflags", "+faststart", str(output)
    ], stdin=subprocess.PIPE)
    last_key = None
    last_png = None
    frames = int(duration * fps + 0.5)
    with sync_playwright() as p:
        launch_kwargs = {"headless": True, "args": ["--no-sandbox"]}
        if CHROMIUM_BIN:
            launch_kwargs["executable_path"] = CHROMIUM_BIN
        browser = p.chromium.launch(**launch_kwargs)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto(ns.url, wait_until="networkidle", timeout=60000)
        page.wait_for_function("() => window.__FILM_READY__ === true", timeout=30000)
        for frame in range(frames):
            time = frame / fps
            page.evaluate("t => window.__FILM__.seek(t)", time)
            key = page.evaluate("t => window.__FILM__.frameKey(t)", time)
            if key != last_key or last_png is None:
                last_png = page.screenshot(type="png")
                last_key = key
            assert ffmpeg.stdin is not None
            ffmpeg.stdin.write(last_png)
        browser.close()
    assert ffmpeg.stdin is not None
    ffmpeg.stdin.close()
    status = ffmpeg.wait()
    if status:
        raise SystemExit(f"ffmpeg frame encoder failed with {status}")
    print(f"[film] rendered {frames} frames at {fps} fps; repeated hold PNGs when frameKey was stable")

if __name__ == "__main__":
    main()
