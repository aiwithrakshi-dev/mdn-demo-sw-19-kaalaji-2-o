#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Explicit fictional UI flow checks. Not a click-every-control acceptance claim."""
import json
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3000'
ROWS = []

def record(name, condition, detail=''):
    ROWS.append({'name': name, 'passed': bool(condition), 'detail': detail})
    print(('PASS ' if condition else 'FAIL ') + name + (': ' + detail if detail else ''), flush=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for width, height in [(390, 844), (1440, 900)]:
        context = browser.new_context(viewport={'width': width, 'height': height})
        page = context.new_page()
        for language in ['en', 'hi', 'kn']:
            try:
                finishes = []
                page.on('response', lambda response: finishes.append(response.status) if response.url.endswith('/simulator/lakshmi/finish') else None)
                page.goto(BASE + '/phone/lakshmi', wait_until='networkidle')
                page.get_by_label('Call language').select_option(language)
                with page.expect_response(lambda r: r.url.endswith('/simulator/lakshmi/start')) as started:
                    page.get_by_role('button', name='Answer check-in').click()
                data = started.value.json()
                record(f'Browser start {language} {width}', started.value.status == 201 and data['senior']['language'] == language)
                for _ in data['script']:
                    choices = page.locator('.phone-key')
                    with page.expect_response(lambda r: r.url.endswith('/simulator/lakshmi/reply')) as replied:
                        if choices.count():
                            choices.first.click()
                        else:
                            page.get_by_role('button', name='Continue', exact=True).click()
                    if replied.value.status != 200:
                        raise RuntimeError('Reply rejected: ' + replied.value.text()[:120])
                    page.wait_for_timeout(80)
                expect(page.get_by_role('heading', name='Check-in saved')).to_be_visible()
                record(f'Browser full keypad save {language} {width}', bool(finishes) and finishes[-1] == 200)
                page.screenshot(path=str(ROOT / f'docs/delivery-screenshots/phone-saved-{language}-{width}.png'), full_page=True)
            except Exception as error:
                record(f'Browser keypad flow {language} {width}', False, str(error))
        context.close()
    context = browser.new_context(viewport={'width': 390, 'height': 844})
    login = context.request.post(BASE + '/api/v1/auth/login', data={'email': 'priya@raofamily.demo', 'password': 'Demo@12345'})
    page = context.new_page()
    try:
        page.goto(BASE + '/app/medicines', wait_until='networkidle')
        page.get_by_role('button', name='Edit prescription', exact=True).first.click()
        edit = page.get_by_role('dialog', name='Edit prescription details')
        expect(edit).to_be_visible()
        before = edit.get_by_label('Medicine name', exact=True).input_value()
        edit.get_by_role('button', name='Save changes', exact=True).click()
        step_up = page.get_by_role('dialog', name='Confirm it’s you')
        expect(step_up).to_be_visible()
        record('Sensitive UI asks for password', True)
        step_up.get_by_label('Your password').fill('Demo@12345')
        with page.expect_response(lambda r: '/api/v1/medicines/' in r.url and r.request.method == 'PATCH') as saved:
            step_up.get_by_role('button', name='Confirm and continue').click()
        expect(edit).not_to_be_visible()
        page.reload(wait_until='networkidle')
        record('Medicine form retries after password and reloads', saved.value.status == 200 and before in page.inner_text('body'), 'Existing fictional prescription saved unchanged')
    except Exception as error:
        record('Sensitive medicine browser flow', False, str(error))
    context.close()
    member = browser.new_context(viewport={'width': 390, 'height': 844})
    member.request.post(BASE + '/api/v1/auth/login', data={'email': 'arjun@raofamily.demo', 'password': 'Demo@12345'})
    page = member.new_page()
    try:
        page.goto(BASE + '/app/medicines', wait_until='networkidle')
        visible = page.get_by_role('button', name='Log taken', exact=True).count() + page.get_by_role('button', name='Add medicine', exact=True).count()
        record('Read-only member has no medicine write controls', visible == 0)
    except Exception as error:
        record('Member control visibility', False, str(error))
    member.close()
    browser.close()
result = {'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'scope': 'Six three-language keypad call flows, existing-prescription step-up/reload, read-only member controls. No actual voice/device or full click crawler.', 'passed': sum(x['passed'] for x in ROWS), 'failed': sum(not x['passed'] for x in ROWS), 'checks': ROWS}
(ROOT / 'docs/BROWSER_FLOW_RESULTS.json').write_text(json.dumps(result, indent=2) + '\n')
raise SystemExit(bool(result['failed']))
