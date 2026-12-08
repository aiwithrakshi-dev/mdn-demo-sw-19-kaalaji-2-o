#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Bounded quick UI proof only; uses seeded fictional logins and performs no care mutations."""
import json
import pathlib
import re
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3000'
OUT = ROOT / 'docs' / 'screenshots' / 'navigation-lead'
OUT.mkdir(parents=True, exist_ok=True)
CHECKS = []
CAPTURES = []
ERRORS = []
CLEANUP = []
SIZES = [(360, 740), (1440, 900)]
THEMES = ['light', 'dark']
ROLES = {
    'family': 'priya@raofamily.demo',
    'member': 'arjun@raofamily.demo',
    'lead': 'lead@kaalaji.demo',
    'coordinator': 'coordinator@kaalaji.demo',
    'admin': 'admin@kaalaji.demo',
}
LINKS = {
    'Check-ins': '/app/checkins',
    'Messages': '/app/messages',
    'Family and privacy': '/app/family',
    'Settings': '/app/settings',
    'About Kaalaji': '/app/about',
}

def check(name, passed):
    CHECKS.append({'name': name, 'passed': bool(passed)})
    print(('PASS ' if passed else 'FAIL ') + name, flush=True)


def capture(page, role, route, theme, width):
    measurement = page.evaluate("""() => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      topbarOverlap: (() => {
        const nodes = ['.ws-mobile-brand', '.ws-topbar-family-selector', '.ws-top-actions']
          .map(selector => document.querySelector(selector))
          .filter(Boolean).map(node => node.getBoundingClientRect()).filter(r => r.width && r.height);
        return nodes.some((a, i) => nodes.slice(i + 1).some(b =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
      })(),
      credit: document.body.innerText.includes('mydesignnexus'),
      contact: document.body.innerText.includes('+91 8861 241984')
    })""")
    page.add_script_tag(path=str(ROOT / 'node_modules' / 'axe-core' / 'axe.min.js'))
    violations = page.evaluate("""async () => (await axe.run(document, {
      runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']}
    })).violations.filter(v => ['serious', 'critical'].includes(v.impact))
      .map(v => ({id: v.id, impact: v.impact, targets: v.nodes.map(n => n.target)}))""")
    slug = re.sub(r'[^a-zA-Z0-9]+', '-', route).strip('-')
    path = OUT / f'{role}-{slug}-{theme}-{width}.png'
    page.screenshot(path=str(path), full_page=True)
    CAPTURES.append({'role': role, 'route': route, 'theme': theme, 'width': width,
                     **measurement, 'axe': violations, 'screenshot': str(path)})
    check(f'{role} {route} {theme} {width} geometry/credits/axe',
          not measurement['overflow'] and not measurement['topbarOverlap'] and measurement['credit'] and measurement['contact'] and not violations)


def load(page, path, theme):
    page.goto(BASE + path, wait_until='networkidle', timeout=45000)
    page.evaluate("theme => document.documentElement.classList.toggle('dark', theme === 'dark')", theme)
    page.wait_for_timeout(100)


try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        for role, email in ROLES.items():
            context = browser.new_context()
            page = context.new_page()
            page_errors = []
            page.on('pageerror', lambda error: page_errors.append(str(error)))
            try:
                response = context.request.post(BASE + '/api/v1/auth/login', data={'email': email, 'password': 'Demo@12345'})
                check(f'{role} seeded fictional login', response.ok)
                if not response.ok:
                    raise RuntimeError('fictional_login_failed_' + role)
                for width, height in SIZES:
                    page.set_viewport_size({'width': width, 'height': height})
                    for theme in THEMES:
                        if role in ['family', 'member']:
                            load(page, '/app', theme)
                            trigger = page.get_by_role('button', name='Open family account menu', exact=True)
                            trigger.focus()
                            page.keyboard.press('Enter')
                            dialog = page.get_by_role('dialog')
                            dialog.wait_for(state='visible')
                            check(f'{role} {theme} {width} keyboard account opening', dialog.is_visible())
                            capture(page, role, '/app/account-menu', theme, width)
                            page.keyboard.press('Escape')
                            dialog.wait_for(state='hidden')
                            check(f'{role} {theme} {width} Escape focus restoration', trigger.evaluate('(node) => node === document.activeElement'))
                            for label, path in LINKS.items():
                                trigger.click()
                                page.get_by_role('dialog').get_by_role('link', name=label, exact=True).click()
                                page.wait_for_url(BASE + path)
                                page.wait_for_timeout(150)
                                check(f'{role} {theme} {width} navigation {path}', page.url.endswith(path) and page.get_by_role('dialog').count() == 0)
                                if path == '/app/about':
                                    check(f'{role} {theme} {width} explicit About view', page.get_by_role('heading', name='About Kaalaji', exact=True).count() == 1)
                                capture(page, role, path, theme, width)
                            load(page, '/app', theme)
                            notice = page.get_by_role('region', name='Demo workspace')
                            check(f'{role} {theme} {width} demo notice present', notice.count() == 1)
                            page.get_by_role('button', name='Dismiss demo workspace notice').click()
                            check(f'{role} {theme} {width} demo notice dismissed', notice.count() == 0)
                            load(page, '/app/not-a-page', theme)
                            check(f'{role} {theme} {width} unknown family route explicit', page.get_by_role('heading', name='Family page not found', exact=True).count() == 1)
                        elif role == 'lead':
                            load(page, '/console/lead', theme)
                            check(f'lead {theme} {width} reachable assignment workflow', page.get_by_role('heading', name='Lead management', exact=True).count() == 1 and page.get_by_role('button', name='Save assignments', exact=True).count() > 0)
                            capture(page, role, '/console/lead', theme, width)
                            load(page, '/console/vendors', theme)
                            check(f'lead {theme} {width} verification controls', page.get_by_role('button', name=re.compile('verify', re.I)).count() > 0)
                            capture(page, role, '/console/vendors', theme, width)
                        elif role == 'coordinator':
                            load(page, '/console/lead', theme)
                            check(f'coordinator {theme} {width} lead workflow blocked', page.get_by_role('heading', name='403 · Lead management is restricted', exact=True).count() == 1 and page.get_by_role('button', name='Save assignments', exact=True).count() == 0)
                            load(page, '/console/vendors', theme)
                            check(f'coordinator {theme} {width} no verification controls', page.get_by_role('button', name=re.compile('verify', re.I)).count() == 0)
                            capture(page, role, '/console/vendors', theme, width)
                        else:
                            load(page, '/admin', theme)
                            check(f'admin {theme} {width} no assignment navigation', page.get_by_role('link', name='Coordinators', exact=True).count() == 0 and page.get_by_role('button', name='Save assignments', exact=True).count() == 0)
                            load(page, '/console/lead', theme)
                            check(f'admin {theme} {width} console blocked', page.get_by_role('heading', name='403 · Not available for this role', exact=True).count() == 1)
                check(f'{role} no unhandled page errors', not page_errors)
            except Exception as error:
                ERRORS.append({'role': role, 'type': type(error).__name__})
                check(role + ' complete quick pass', False)
            finally:
                try:
                    logout = context.request.post(BASE + '/api/v1/auth/logout')
                    CLEANUP.append({'role': role, 'logoutSucceeded': logout.ok})
                except Exception:
                    CLEANUP.append({'role': role, 'logoutSucceeded': False})
                context.close()
        browser.close()
finally:
    passed = sum(c['passed'] for c in CHECKS)
    receipt = {
        'generatedAt': datetime.now(timezone.utc).isoformat(),
        'credit': 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/',
        'scope': 'Bounded quick UI: two widths/two themes, seeded fictional login, family navigation/About/demo notice and read-only lead/admin/coordinator controls. Not all-viewports/states/languages, a full crawler, manual assistive-technology or device acceptance.',
        'careMutations': False, 'providerContacted': False, 'filmRendered': False, 'published': False,
        'passed': passed, 'failed': len(CHECKS) - passed,
        'errors': ERRORS, 'sessionCleanup': CLEANUP,
        'cleanupComplete': len(CLEANUP) == len(ROLES) and all(r['logoutSucceeded'] for r in CLEANUP),
        'checks': CHECKS, 'captures': CAPTURES,
    }
    (ROOT / 'docs' / 'NAVIGATION_LEAD_UI_RESULTS.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(f'Finished {passed} passed, {len(CHECKS) - passed} failed; {len(CAPTURES)} captures', flush=True)
    if receipt['failed'] or ERRORS or not receipt['cleanupComplete']:
        raise SystemExit(1)
