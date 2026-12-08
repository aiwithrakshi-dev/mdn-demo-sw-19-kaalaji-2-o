#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Finite populated HTTP privacy proof; retain labelled no-call fixture, never reset/delete."""
import datetime as dt
import json
import os
import time
from pathlib import Path
import requests
BASE=os.getenv('KAALAJI_AUDIT_URL','http://localhost:3000').rstrip('/')+'/api/v1'
ROOT=Path(__file__).resolve().parents[1]
rows=[]; sid=None; coord=None; owned={}
allscopes={k:True for k in ['calls','recordings','mood','medicines','messages','healthNotes']}
partial={k:False for k in allscopes if k!='calls'}
def check(name,condition):
 rows.append({'name':name,'passed':bool(condition)}); print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def call(session,method,path,data=None):
 for attempt in range(30 if method=='GET' else 1):
  try: return session.request(method,BASE+path,json=data,timeout=30)
  except requests.ConnectionError:
   if method!='GET' or attempt==29: raise
   time.sleep(1)
def login(email):
 s=requests.Session();r=call(s,'POST','/auth/login',{'email':email,'password':'Demo@12345'});assert r.status_code==200,'Fictional login failed';return s
try:
 coord=login('coordinator@kaalaji.demo');priya=login('priya@raofamily.demo');arjun=login('arjun@raofamily.demo');other=login('vikram@sharmafamily.demo');vendor=login('vendor@hassannurses.demo')
 call(coord,'POST','/auth/step-up',{'password':'Demo@12345'});call(priya,'POST','/auth/step-up',{'password':'Demo@12345'})
 pstate=call(priya,'GET','/state').json();family=pstate['user']['familyId'];priya_id=pstate['user']['id'];arjun_id=call(arjun,'GET','/state').json()['user']['id']
 # Finish only leftover fixtures from earlier interrupted runs of this same named audit.
 for old in call(coord,'GET','/state').json()['seniors']:
  if old['name'].startswith('Fictional member privacy audit ') and any(old.get('consent',{}).values()):
   r=call(coord,'PATCH','/seniors/'+old['id'],{'consent':{k:False for k in allscopes},'reason':'Fictional prior audit cleanup; all permissions withdrawn','evidence':'fictional-member-audit-owned-leftover'})
   check('Prior owned privacy fixture safely consent-disabled',r.status_code==200)
 r=call(coord,'POST','/seniors',{'familyId':family,'name':'Fictional member privacy audit '+str(int(time.time())),'age':75,'area':'Fictional Hassan','language':'en','callwindow':{'start':'08:00','end':'10:00'},'healthNotes':'Fictional private profile audit marker'})
 assert r.status_code==201,'Fictional parent creation failed';sid=r.json()['senior']['id'];owned['seniorId']=sid
 check('New parent starts without consent',not any(r.json()['senior']['consent'].values()))
 r=call(coord,'PATCH',f'/seniors/{sid}',{'consent':allscopes,'reason':'Fictional parent gives scripted audit permission','evidence':'fictional-audit-no-real-person'})
 check('Coordinator records evidenced global consent',r.status_code==200)
 check('Private new-parent simulator requires authentication',call(requests.Session(),'GET',f'/simulator/{sid}').status_code==404)
 check('Assigned coordinator can open private new-parent simulator',call(coord,'GET',f'/simulator/{sid}').status_code==200)
 check('Family member cannot use simulator to bypass sharing',call(arjun,'GET',f'/simulator/{sid}').status_code==404)
 r=call(coord,'POST','/medicines',{'seniorId':sid,'name':'Fictional privacy medicine marker','strength':'Fictional strength','instructions':'Fictional audit only; not a medicine recommendation','times':['08:00'],'stock':10,'critical':False});assert r.status_code==201,'Audit medicine setup failed';mid=r.json()['id'];owned['medicineId']=mid
 r=call(coord,'POST',f'/simulator/{sid}/start',{'language':'en'});assert r.status_code==201,'Audit call setup failed';p=r.json();cid=p['callId'];owned['callId']=cid
 check('Runtime selects an approved script with version provenance',p.get('scriptMetadata',{}).get('source')=='approved' and isinstance(p.get('scriptMetadata',{}).get('version'),int))
 answers={'greeting':'Hello','mood':'I feel well today privacy mood marker','sleep':'Slept well private sleep marker','food':'Ate enough private food marker','problems':'No problem','needs':'I need groceries privacy care marker','familymessage':'Please tell family privacy message marker','warmclose':'Thank you'}
 for step in p['script']:
  answer='Taken' if step['key'].startswith('medicine-') else answers.get(step['key'],'Thank you')
  rr=call(coord,'POST',f'/simulator/{sid}/reply',{'callId':cid,'text':answer});assert rr.status_code==200,'Audit scripted reply failed'
 r=call(coord,'POST',f'/simulator/{sid}/finish',{'callId':cid});assert r.status_code==201 or r.status_code==200,'Audit call finish failed'
 populated=call(coord,'GET','/state').json();owncheck=next(c for c in populated['checkins'] if c['callId']==cid);owned['checkinId']=owncheck['id']
 check('Owned privacy fixture has real persisted transcript and extracted values',len(owncheck['transcript'])>2 and bool(owncheck['sleep']) and bool(owncheck['message']))
 n=call(coord,'POST','/needs',{'seniorId':sid,'kind':'Fictional private visit marker','details':'Fictional private care details marker'});assert n.status_code==201,'Audit need setup failed';owned['needId']=n.json()['id']
 provider=next(v for v in populated['vendors'] if v['verified']);slot=(dt.datetime.now(dt.timezone.utc)+dt.timedelta(days=3)).isoformat()
 b=call(coord,'POST','/bookings',{'needId':owned['needId'],'vendorId':provider['id'],'slot':slot});assert b.status_code==201,'Audit booking setup failed';owned['bookingId']=b.json()['id']
 r=call(priya,'PUT',f'/seniors/{sid}/sharing/{arjun_id}',{'scope':partial,'reason':'Attempted family override','evidence':'fictional-audit'})
 check('Family admin cannot record parent member consent',r.status_code in [403,428])
 r=call(coord,'PUT',f'/seniors/{sid}/sharing/{arjun_id}',{'scope':partial,'reason':'Fictional parent restricts this member','evidence':'fictional-audit-local-parent-instruction'});check('Coordinator persists member-specific restriction',r.status_code==200)
 for session,label,expected in [(arjun,'Restricted member',False),(priya,'Other member',True)]:
  state=call(session,'GET','/state').json();senior=next(s for s in state['seniors'] if s['id']==sid);c=next(c for c in state['checkins'] if c['id']==owncheck['id']);booking=next((b for b in state['bookings'] if b['id']==owned['bookingId']),None)
  check(label+' gets own effective scope after fresh request',all(senior['consent'][k]==expected for k in partial))
  r=call(session,'GET',f'/care/seniors/{sid}/profile');check(label+' care profile follows current scope',r.status_code==(200 if expected else 403))
  check(label+' populated transcript obeys sharing',bool(c['transcript'])==expected)
  check(label+' populated mood and reason obey sharing',(c['mood']!='hidden')==expected and bool(c.get('moodReason'))==expected)
  check(label+' populated sleep food and message obey sharing',bool(c['sleep'])==expected and bool(c['food'])==expected and bool(c['message'])==expected)
  check(label+' populated medicine and dose rows obey sharing',any(m['id']==mid for m in state['medicines'])==expected and any(d['medicineId']==mid for d in state['doses'])==expected)
  booking_visible = booking is not None and 'Fictional private visit marker' in booking['service']
  check(label+' populated booking row obeys sharing',booking_visible==expected and (expected or booking is None))
 r=call(arjun,'GET',f'/seniors/{sid}/sharing');check('Family member sees only own policy',r.status_code==200 and len(r.json()['members'])==1 and r.json()['members'][0]['userId']==arjun_id)
 check('Cross-family privacy GET returns 404',call(other,'GET',f'/seniors/{sid}/sharing').status_code==404)
 check('Vendor privacy GET returns 404',call(vendor,'GET',f'/seniors/{sid}/sharing').status_code==404)
 check('Member scope rejects call permission injection',call(coord,'PUT',f'/seniors/{sid}/sharing/{arjun_id}',{'scope':{**partial,'calls':True},'reason':'Fictional invalid policy','evidence':'fictional-audit'}).status_code==400)
 check('Missing evidence is rejected',call(coord,'PUT',f'/seniors/{sid}/sharing/{arjun_id}',{'scope':partial,'reason':'Fictional no evidence'}).status_code==400)
 otherid=call(other,'GET','/state').json()['user']['id']
 check('Cross-family member target rejected',call(coord,'PUT',f'/seniors/{sid}/sharing/{otherid}',{'scope':partial,'reason':'Fictional cross-family target','evidence':'fictional-audit'}).status_code==404)
 call(coord,'PUT',f'/seniors/{sid}/sharing/{priya_id}',{'scope':partial,'reason':'Fictional parent restricts family administrator','evidence':'fictional-audit-local-instruction'})
 r=call(priya,'PATCH',f'/medicines/{mid}',{'stock':9});check('Restricted family admin known-ID medicine mutation denied',r.status_code==404 and 'Fictional privacy medicine marker' not in r.text)
 r=call(priya,'POST','/doses',{'medicineId':mid,'status':'taken'});check('Restricted family admin known-ID dose mutation denied',r.status_code==404)
 r=call(priya,'PATCH',f'/seniors/{sid}',{'pausedUntil':None});check('Family admin senior mutation returns own restricted consent only',r.status_code==200 and r.json()['consent']['medicines'] is False and r.json()['pausedUntil'] is None)
 r=call(priya,'PATCH','/bookings/'+owned['bookingId'],{'status':'cancelled'});check('Family booking status mutation is forbidden and returns no private details',r.status_code==403 and 'service' not in r.json() and 'note' not in r.json())
 call(coord,'PATCH',f'/seniors/{sid}',{'consent':{'healthNotes':False},'reason':'Fictional parent withdraws global notes','evidence':'fictional-audit'})
 call(coord,'PUT',f'/seniors/{sid}/sharing/{arjun_id}',{'scope':{k:True for k in partial},'reason':'Fictional grant cannot override withdrawal','evidence':'fictional-audit'})
 state=call(arjun,'GET','/state').json();senior=next(s for s in state['seniors'] if s['id']==sid)
 check('Global withdrawal wins over member grant',senior['consent']['healthNotes'] is False)
 check('Booking row disappears after global withdrawal',not any(b['id']==owned['bookingId'] for b in state['bookings']))
 c=next(c for c in state['checkins'] if c['id']==owncheck['id']);check('Previously populated transcript is hidden after current withdrawal',not c['transcript'] and c['sleep'] is None)
except Exception as error:
 check('Audit runner completed without failure',False);print(type(error).__name__+': '+str(error),flush=True)
finally:
 if sid and coord:
  try:
   r=call(coord,'PATCH',f'/seniors/{sid}',{'consent':{k:False for k in allscopes},'reason':'Fictional audit complete; all permissions withdrawn','evidence':'fictional-audit-finished'})
   check('Retained fictional audit parent is consent-disabled',r.status_code==200 and not any(r.json().get('consent',{}).values()))
  except Exception:check('Owned no-call fixture cleanup completed',False)
 result={'generatedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'scope':'Finite populated fictional HTTP member privacy checks including mutation denial; not full acceptance, report PDF, notification dispatch, or restart proof','owned':owned,'passed':sum(x['passed'] for x in rows),'failed':sum(not x['passed'] for x in rows),'checks':rows}
 (ROOT/'docs/MEMBER_PRIVACY_RESULTS.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'passed':result['passed'],'failed':result['failed']}),flush=True)
raise SystemExit(bool(result['failed']))
