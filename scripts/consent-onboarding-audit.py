#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Finite local HTTP proof: real STT, signed evidence, scopes; no outbound call or deletion."""
import base64
import datetime as dt
import json
import os
import time
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
BASE = os.getenv('KAALAJI_AUDIT_URL', 'http://localhost:3000').rstrip('/') + '/api/v1'
SCOPES = ['calls', 'recordings', 'mood', 'medicines', 'healthNotes', 'messages']
rows, fixtures, sessions = [], [], []
coord = requests.Session()
def call(s, method, path, body=None):
    return s.request(method, BASE+path, json=body, timeout=40)
def check(name, condition):
    rows.append({'name':name, 'passed':bool(condition)})
    print(('PASS ' if condition else 'FAIL ')+name, flush=True)
def login(email):
    s=requests.Session(); r=call(s,'POST','/auth/login',{'email':email,'password':'Demo@12345'})
    assert r.status_code==200, 'Fictional demo login failed'; return s
try:
    coord=login('coordinator@kaalaji.demo'); family=login('priya@raofamily.demo'); other=login('vikram@sharmafamily.demo'); lead=login('lead@kaalaji.demo')
    assert call(coord,'POST','/auth/step-up',{'password':'Demo@12345'}).status_code==200
    assert call(lead,'POST','/auth/step-up',{'password':'Demo@12345'}).status_code==200
    for language in ['en','hi','kn']:
        r=call(coord,'POST','/seniors',{'familyId':'family-rao','name':f'Fictional consent audit {language} {int(time.time())}','age':75,'area':'Fictional Hassan','language':language,'callwindow':{'start':'08:00','end':'10:00'}})
        assert r.status_code==201, 'Fictional parent creation failed'
        sid=r.json()['senior']['id']; fixtures.append(sid)
        audio=base64.b64encode((ROOT/f'examples/voice-replies/consent-yes-{language}.wav').read_bytes()).decode()
        if language=='en':
            check('Coordinator reason is mandatory',call(coord,'POST',f'/seniors/{sid}/consent-onboarding/start',{'language':language}).status_code==400)
            check('Family cannot record consent on parent behalf',call(family,'POST',f'/seniors/{sid}/consent-onboarding/start',{'language':language,'reason':'Fictional local audit requested by parent'}).status_code in [403,428])
            check('Unassigned family cannot start consent',call(other,'POST',f'/seniors/{sid}/consent-onboarding/start',{'language':language,'reason':'Fictional cross-family audit attempt'}).status_code in [403,404,428])
        r=call(coord,'POST',f'/seniors/{sid}/consent-onboarding/start',{'language':language,'reason':'Fictional in-person parent choices for consent audit'})
        assert r.status_code==201, 'Consent setup did not start'
        p=r.json(); session=p['sessionId']; sessions.append(session)
        check(language+': starts locally with six prompts and no service call',p['step']==0 and p['totalSteps']==6 and not p['recordingAllowed'] and p['serviceCallStarted'] is False and bool(p['prompt']))
        r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'calls','answer':'maybe','channel':'text'})
        check(language+': ambiguous answer repeats without granting',r.status_code==200 and r.json()['step']==0 and r.json()['decision']=='unknown' and not r.json()['consent']['calls'])
        r=call(coord,'POST','/simulator/voice',{'base64audio':audio,'language':language,'mimeType':'audio/wav','consentContext':{'sessionId':session,'prompt':'calls'}})
        check(language+': server denies capture before recording permission',r.status_code==403)
        for scope in ['calls','recordings']:
            r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':scope,'answer':'1','channel':'keypad'})
            assert r.status_code==200, 'Explicit initial keypad permission was not saved'
        check(language+': separate call and recording choices persisted',r.json()['step']==2 and r.json()['recordingAllowed'] and r.json()['consent']['calls'])
        fake={'source':'server-transcription','endpoint':'/api/v1/simulator/voice','sessionId':session,'prompt':'mood','transcript':'yes','language':language,'transcribedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'proof':'browser-forged'}
        r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'mood','answer':'yes','channel':'voice','voiceEvidence':fake})
        check(language+': browser-forged voice provenance rejected',r.status_code==400)
        start=time.monotonic()
        r=call(coord,'POST','/simulator/voice',{'base64audio':audio,'language':language,'mimeType':'audio/wav','consentContext':{'sessionId':session,'prompt':'mood'}})
        elapsed=round(time.monotonic()-start,3)
        check(language+': real transcription returns signed evidence',r.status_code==200 and bool(r.json().get('voiceEvidence',{}).get('proof')))
        if r.status_code!=200: raise RuntimeError('Real transcription failed with HTTP '+str(r.status_code))
        evidence=r.json()['voiceEvidence']; text=r.json()['text']
        rows.append({'name':language+': measured real voice service latency','passed':elapsed<4,'seconds':elapsed,'requirement':'under 4s; actual measured, not a unit-test assertion'})
        tampered={**evidence,'transcript':'no'}
        r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'mood','answer':'no','channel':'voice','voiceEvidence':tampered})
        check(language+': signed transcript cannot be changed to another choice',r.status_code==400)
        r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'mood','answer':text,'channel':'voice','voiceEvidence':evidence})
        check(language+': actual voice choice is durably accepted',r.status_code==200 and r.json()['step']==3 and r.json()['consent']['mood'] is True and r.json()['evidence']['channel']=='voice')
        r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'medicines','answer':text,'channel':'voice','voiceEvidence':evidence})
        check(language+': signed reply cannot replay for another question',r.status_code==400)
        if language=='en':
            check('Different coordinator cannot reply to owned session',call(lead,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'medicines','answer':'1','channel':'keypad'}).status_code==404)
        for scope,answer in [('medicines','1'),('healthNotes','2'),('messages','1')]:
            r=call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':scope,'answer':answer,'channel':'keypad'})
            assert r.status_code==200,'Explicit scope answer was not saved'
        check(language+': completed choices remain independent',r.json()['status']=='completed' and r.json()['consent']['mood'] and not r.json()['consent']['healthNotes'] and r.json()['consent']['messages'])
        check(language+': completed session cannot append another decision',call(coord,'POST',f'/consent-onboarding/{session}/reply',{'prompt':'messages','answer':'2','channel':'keypad'}).status_code==409)
        state=call(family,'GET','/state').json(); senior=next(s for s in state['seniors'] if s['id']==sid)
        check(language+': fresh family API sees only current permission projection',senior['consent']['mood'] and not senior['consent']['healthNotes'])
        if language=='en':
            r=call(coord,'POST',f'/seniors/{sid}/consent-onboarding/start',{'language':language,'reason':'Fictional parent requested a pause during follow-up'})
            paused_session=r.json()['sessionId']
            future=(dt.datetime.now(dt.timezone.utc)+dt.timedelta(days=1)).isoformat()
            call(coord,'PATCH',f'/seniors/{sid}',{'pausedUntil':future})
            check('Pause prevents further onboarding changes',call(coord,'POST',f'/consent-onboarding/{paused_session}/reply',{'prompt':'calls','answer':'1','channel':'keypad'}).status_code==423)
            check('Paused parent cannot start a new consent session',call(coord,'POST',f'/seniors/{sid}/consent-onboarding/start',{'language':language,'reason':'Fictional paused onboarding attempt'}).status_code==423)
except Exception as error:
    check('Audit completed without runner failure',False)
    print(type(error).__name__+': '+str(error),flush=True)
finally:
    for sid in fixtures:
        try:
            r=call(coord,'PATCH',f'/seniors/{sid}',{'consent':{k:False for k in SCOPES},'pausedUntil':None,'reason':'Fictional audit complete; no calls permitted','evidence':'fictional-consent-audit-finished'})
            check('Owned fixture returned to no-call state '+sid,r.status_code==200 and not any(r.json().get('consent',{}).values()) and r.json().get('pausedUntil') is None)
        except Exception:
            check('Owned fixture no-call cleanup '+sid,False)
    result={'generatedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'scope':'Finite local in-person coordinator consent flow with initial explicit keypad permission followed by real Manus STT for voice sharing choice; not a live first call, browser microphone/device test, restart proof, or full acceptance','fictionalSeniorIds':fixtures,'sessionIds':sessions,'passed':sum(r['passed'] for r in rows),'failed':sum(not r['passed'] for r in rows),'checks':rows}
    (ROOT/'docs/CONSENT_ONBOARDING_RESULTS.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({'passed':result['passed'],'failed':result['failed']}),flush=True)
raise SystemExit(bool(result['failed']))
