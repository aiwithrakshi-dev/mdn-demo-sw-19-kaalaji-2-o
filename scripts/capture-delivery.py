#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Capture settled viewport slices, then stitch existing screenshot pixels only."""
import io
import json
import math
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'delivery-screenshots'
OUT.mkdir(parents=True, exist_ok=True)
manifest = []

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for width, height in [(1440, 900), (390, 844)]:
        for theme in ['light', 'dark']:
            context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=1)
            page = context.new_page()
            page.goto('http://127.0.0.1:3000/', wait_until='networkidle')
            page.evaluate("theme => document.documentElement.classList.toggle('dark', theme === 'dark')", theme)
            total = page.evaluate('document.documentElement.scrollHeight')
            header_height = math.ceil(page.locator('.site-header').bounding_box()['height'])
            step = height - header_height
            for y in range(0, total, step):
                page.evaluate('y => window.scrollTo(0,y)', y)
                page.wait_for_timeout(120)
            page.evaluate('window.scrollTo(0,0)')
            page.wait_for_timeout(2000)
            total = page.evaluate('document.documentElement.scrollHeight')
            combined = Image.new('RGB', (width, total))
            positions = list(range(0, max(1, total - height), step)) + [max(0, total - height)]
            slices = []
            for index, y in enumerate(dict.fromkeys(positions)):
                page.evaluate('y => window.scrollTo(0,y)', y)
                page.wait_for_timeout(2000)
                actual = round(page.evaluate('scrollY'))
                # A repeated sticky navigation is not document content. Keep it on
                # the first slice, suppress its duplicate from later slices only.
                if index:
                    page.add_style_tag(content='.site-header,.floating-whatsapp{visibility:hidden !important}')
                image = Image.open(io.BytesIO(page.screenshot())).convert('RGB')
                trim_top = header_height if index else 0
                piece = image.crop((0, trim_top, width, height))
                combined.paste(piece, (0, actual + trim_top))
                slices.append({'scrollY': actual, 'trimTop': trim_top})
            name = f'landing-stitched-{theme}-{width}.png'
            combined.save(OUT / name)
            page.evaluate('window.scrollTo(0,0)')
            page.wait_for_timeout(250)
            sections = {}
            for key, selector in [('hero', '.hero'), ('film', '#film'), ('contact', '#contact')]:
                node = page.locator(selector).first
                if not node.count():
                    continue
                box = node.bounding_box()
                if not box:
                    continue
                top = max(0, math.floor(box['y']))
                bottom = min(total, math.ceil(box['y'] + box['height']))
                crop = OUT / f'landing-{key}-{theme}-{width}.png'
                combined.crop((0, top, width, bottom)).save(crop)
                sections[key] = {'file': str(crop), 'top': top, 'bottom': bottom}
            manifest.append({'route': '/', 'theme': theme, 'viewport': [width, height], 'fullPageCaptureMethod': 'stitchedViewportScreenshots', 'warmScroll': True, 'settleMs': 2000, 'file': str(OUT / name), 'height': total, 'slices': slices, 'sections': sections, 'note': 'Repeated sticky header suppressed after first slice; this is capture evidence, not an all-state audit.'})
            print(f'Captured stitched landing {theme} {width}: {len(slices)} settled slices', flush=True)
            context.close()
    browser.close()
(OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
