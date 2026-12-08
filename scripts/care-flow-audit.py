#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Finite HTTP checks that create clearly labelled fictional care audit records only."""
import concurrent.futures
import datetime
import json
import os
import time
import uuid
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('KAALAJI_AUDIT_URL', 'http://127.0.0.1:3000') + '/api/v1'
RESULTS = []
CREATED = {}

def check(name, result, detail=''):
    RESULTS.append({'name': name, 'passed': bool(result), 'detail': detail})
    print(('PASS ' if result else 'FAIL ') + name, flush=True)

def call(session, method, path, data=None):
    response = session.request(method, BASE + path, json=data, timeout=30)
    try:
        body = response.json()
    except ValueError:
        body = {'error': response.text[:200]}
    return response.status_code, body

def login(email):
    session = requests.Session()
    status, body = call(session, 'POST', '/auth/login', {'email': email, 'password': 'Demo@12345'})
    if status != 200:
        raise RuntimeError('Audit login failed for ' + email)
    return session, body['user']

try:
    family, _ = login('priya@raofamily.demo')
    coordinator, _ = login('coordinator@kaalaji.demo')
    vendor, vendor_user = login('vendor@hassannurses.demo')
    unrelated, _ = login('vikram@sharmafamily.demo')
    status, state = call(coordinator, 'GET', '/state')
    if status != 200:
        raise RuntimeError('Scoped care state unavailable')
    provider_id = vendor_user['familyId']
    own_provider = next(x for x in state['vendors'] if x['id'] == provider_id)
    other_provider = next(x for x in state['vendors'] if x['id'] != provider_id and x['verified'])
    unverified = next(x for x in state['vendors'] if not x['verified'])
    status, body = call(family, 'POST', '/needs', {
        'seniorId': 'senior-lakshmi', 'kind': 'Fictional audit visit',
        'details': 'Automated fictional booking audit only. No actual visit or contact.'})
    check('Family request stored', status == 201)
    need_id = body.get('id')
    CREATED['needId'] = need_id
    slot = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=2)).isoformat()
    status, body = call(coordinator, 'POST', '/bookings', {'needId': need_id, 'vendorId': unverified['id'], 'slot': slot})
    check('Unverified vendor cannot be booked', status == 404)
    status, body = call(coordinator, 'POST', '/bookings', {'needId': need_id, 'vendorId': own_provider['id'], 'slot': slot})
    check('Coordinator creates verified booking', status == 201 and body.get('status') == 'requested')
    booking_id = body.get('id')
    CREATED['bookingId'] = booking_id
    status, refreshed = call(family, 'GET', '/state')
    check('Reload shows booked need', any(x['id'] == need_id and x['status'] == 'booked' for x in refreshed.get('needs', [])))
    status, _ = call(family, 'PATCH', '/bookings/' + str(booking_id), {'status': 'accepted'})
    check('Family cannot accept as vendor', status == 403)
    status, _ = call(unrelated, 'PATCH', '/bookings/' + str(booking_id), {'status': 'cancelled'})
    check('Other tenant cannot update booking', status == 404)
    status, body = call(vendor, 'PATCH', '/bookings/' + str(booking_id), {'status': 'accepted'})
    check('Owning vendor accepts', status == 200 and body.get('status') == 'accepted')
    status, _ = call(vendor, 'PATCH', '/bookings/' + str(booking_id), {'status': 'completed'})
    check('Completion without note rejected', status == 400)
    status, body = call(vendor, 'PATCH', '/bookings/' + str(booking_id), {
        'status': 'completed', 'note': 'Fictional automated audit complete. No actual visit occurred.'})
    check('Vendor completes with person note', status == 200 and body.get('status') == 'completed')
    status, refreshed = call(family, 'GET', '/state')
    check('Family reload reads completion', any(x['id'] == booking_id and x['status'] == 'completed' for x in refreshed.get('bookings', [])))
    foreign_booking = next((x for x in state['bookings'] if x['vendorId'] != provider_id), None)
    if foreign_booking:
        status, _ = call(vendor, 'PATCH', '/bookings/' + foreign_booking['id'], {'status': 'accepted'})
        check('Vendor cannot update other provider', status in (403, 404), 'HTTP ' + str(status) + '; strict not-found parity pending if 403')
    email = 'audit-' + uuid.uuid4().hex[:12] + '@raofamily.demo'
    CREATED['inviteEmail'] = email
    status, body = call(family, 'POST', '/auth/invite', {'email': email, 'role': 'family_member'})
    token = str(body.get('demoLink', '')).split('/')[-1]
    check('Family invite creates demo link', status == 201 and len(token) > 20)
    invitee = requests.Session()
    status, body = call(invitee, 'POST', '/auth/invite', {'token': token, 'name': 'Fictional audit member', 'password': 'Demo@12345'})
    check('Invite creates scoped member', status == 201 and body.get('user', {}).get('familyId') == 'family-rao')
    status, _ = call(requests.Session(), 'POST', '/auth/invite', {'token': token, 'name': 'Fictional replay', 'password': 'Demo@12345'})
    check('Sequential invite replay rejected', status == 400)
    status, body = call(requests.Session(), 'POST', '/auth/forgot-password', {'email': email})
    token = str(body.get('demoLink', '')).split('/')[-1]
    check('Demo reset link returned honestly', status == 200 and len(token) > 20 and 'simulated' in body.get('message', ''))
    status, _ = call(requests.Session(), 'POST', '/auth/reset-password', {'token': token, 'password': 'Demo@12345'})
    check('Password reset succeeds for audit member', status == 200)
    status, _ = call(requests.Session(), 'POST', '/auth/reset-password', {'token': token, 'password': 'Demo@12345'})
    check('Sequential reset replay rejected', status == 400)
    status, body = call(requests.Session(), 'POST', '/auth/login', {'email': email, 'password': 'Demo@12345'})
    check('Reset credential signs in', status == 200)
except Exception as error:
    check('Audit runner completed', False, str(error))

result = {
    'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    'scope': 'Fictional care HTTP flow, sequential invitation/reset single-use; no actual visit, browser click or reminder-call assertion',
    'passed': sum(x['passed'] for x in RESULTS),
    'failed': sum(not x['passed'] for x in RESULTS),
    'created': CREATED,
    'checks': RESULTS,
}
(ROOT / 'docs/CARE_FLOW_RESULTS.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps({'passed': result['passed'], 'failed': result['failed']}), flush=True)
raise SystemExit(bool(result['failed']))
