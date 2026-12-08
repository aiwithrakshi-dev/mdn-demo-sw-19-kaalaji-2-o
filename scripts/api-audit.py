#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Explicitly mutates only the fictional demo workspace; never run on real care data."""
import json, time, os
from pathlib import Path
import requests
ROOT=Path(__file__).resolve().parents[1]
BASE=os.environ.get('KAALAJI_AUDIT_URL','http://127.0.0.1:3000')+'/api/v1'
rows=[]
def check(name,condition,detail=''):
 rows.append({'name':name,'passed':bool(condition),'detail':detail}); print(('PASS ' if condition else 'FAIL ')+name,flush=True)
def payload(r):
 try:return r.json()
 except:return {'response':r.text[:300]}
def call(s,method,path,body=None):return s.request(method,BASE+path,json=body,timeout=30)
accounts={
 'priya':'priya@raofamily.demo','arjun':'arjun@raofamily.demo','vikram':'vikram@sharmafamily.demo',
 'coordinator':'coordinator@kaalaji.demo','lead':'lead@kaalaji.demo','vendor':'vendor@hassannurses.demo','admin':'admin@kaalaji.demo'}
sessions={};states={}
for key,email in accounts.items():
 s=requests.Session();r=call(s,'POST','/auth/login',{'email':email,'password':'Demo@12345'});check('Login '+key,r.status_code==200,str(r.status_code));sessions[key]=s
 r=call(s,'GET','/state');check('State '+key,r.status_code==200);states[key]=payload(r)
 r=call(s,'POST','/auth/step-up',{'password':'Demo@12345'});check('Step-up '+key,r.status_code==200)
check('Rao family isolation',len(states['priya'].get('families',[]))==1 and all(s['familyId']=='family-rao' for s in states['priya'].get('seniors',[])))
check('Sharma tenant isolation',not any(s['id']=='senior-lakshmi' for s in states['vikram'].get('seniors',[])))
check('Coordinator caseload',len(states['coordinator'].get('families',[]))==2)
check('Lead all seeded families',{'family-rao','family-sharma','family-gowda'}.issubset({family['id'] for family in states['lead'].get('families',[])}))
check('Vendor receives no clinical collections',all(not states['vendor'].get(k) for k in ['checkins','medicines','doses','alerts','messages','reports']))
check('Admin receives no clinical records',not states['admin'].get('seniors') and not states['admin'].get('checkins'))
for key in ['priya','arjun','vikram','vendor']:
 r=call(sessions[key],'GET','/admin/system');check('Admin system denies '+key,r.status_code==403,str(r.status_code))
r=call(sessions['arjun'],'POST','/medicines',{'seniorId':'senior-lakshmi','name':'Audit must not save','strength':'','instructions':'','times':['08:00'],'stock':0,'critical':False});check('Member cannot add medicine',r.status_code==403,str(r.status_code))
r=call(sessions['vikram'],'PATCH','/seniors/senior-lakshmi',{'language':'en'});check('Cross-family update rejected',r.status_code in [403,404],str(r.status_code))
r=call(sessions['priya'],'POST','/demo/reset');check('Family cannot globally reset demo',r.status_code==403,str(r.status_code))
public=requests.Session();created=[]
for language in ['en','hi','kn']:
 r=call(public,'POST','/simulator/lakshmi/start',{'language':language});p=payload(r);check('Start '+language,r.status_code==201,str(p)[:120]);
 if r.status_code!=201:continue
 cid=p['callId'];script=p['script'];check('Full script '+language,all(k in [x['key'] for x in script] for k in ['mood','sleep','food','problems','needs','familymessage']) and any(x['key'].startswith('medicine-') for x in script))
 check('Persisted language '+language,p['senior']['language']==language)
 for step in script:
  text=step['choices'][0] if step.get('choices') else ('Hello' if step['key']=='greeting' else 'Thank you')
  rr=call(public,'POST','/simulator/lakshmi/reply',{'callId':cid,'text':text})
  if rr.status_code!=200:check('Reply '+language,False,str(payload(rr)));break
 r=call(public,'POST','/simulator/lakshmi/finish',{'callId':cid});p=payload(r);created.append(p.get('checkinId'));check('Finish '+language,r.status_code==200 and p.get('mood') not in ['unknown',None],str(p.get('mood')))
 r2=call(public,'POST','/simulator/lakshmi/finish',{'callId':cid});check('Idempotent finish '+language,payload(r2).get('checkinId')==p.get('checkinId'))
flags={'en':'I have chest pain','hi':'मेरे सीने में दर्द है','kn':'ನನಗೆ ಎದೆ ನೋವು ಇದೆ'}
for lang,text in flags.items():
 r=call(public,'POST','/simulator/lakshmi/start',{'language':lang});p=payload(r)
 if 'callId' not in p:check('Red flag start '+lang,False,str(p));continue
 start=time.monotonic();r=call(public,'POST','/simulator/lakshmi/reply',{'callId':p['callId'],'text':text});q=payload(r);elapsed=time.monotonic()-start
 check('Red flag notification '+lang,r.status_code==200 and q.get('status')=='urgent' and elapsed<30,f'{elapsed:.3f}s to response after database notification insertion')
 check('Emergency number '+lang,'112' in q.get('text',''))
 if q.get('alertId'):
  r=call(sessions['coordinator'],'POST',f"/alerts/{q['alertId']}/acknowledge");check('Acknowledge '+lang,r.status_code==200)
  r=call(sessions['coordinator'],'POST',f"/alerts/{q['alertId']}/resolve",{'note':'Fictional automated audit completed. No real emergency or contact occurred.'});check('Resolution note '+lang,r.status_code==200)
r=call(public,'POST','/simulator/lakshmi/start',{'language':'en'});p=payload(r)
if 'callId' in p:
 r=call(public,'POST','/simulator/lakshmi/reply',{'callId':p['callId'],'text':'Should I stop my medicine?'});q=payload(r);check('Approved medical refusal',"can't advise" in q.get('text','') and q.get('step')==0)
 r=call(public,'POST','/simulator/lakshmi/reply',{'callId':p['callId'],'text':"Do not share my mood"});q=payload(r)
 r=call(sessions['arjun'],'GET','/state');st=payload(r);lak=[x for x in st.get('checkins',[]) if x['seniorId']=='senior-lakshmi'];check('Voice mood privacy reflected in API',bool(lak) and all(x['mood']=='hidden' and not x.get('moodReason') and not x.get('transcript') for x in lak))
 r=call(sessions['coordinator'],'PATCH','/seniors/senior-lakshmi',{'consent':{'mood':True},'reason':'Restore original fictional demo consent after authorized voice privacy audit','evidence':'Automated fictional fixture restoration'});check('Coordinator restores fixture sharing',r.status_code==200,str(payload(r))[:100])
 r=call(public,'POST','/simulator/lakshmi/reply',{'callId':p['callId'],'text':"I am travelling. Don't call tomorrow"})
 r=call(public,'POST','/simulator/lakshmi/start',{'language':'en'});check('Voice pause prevents next call',r.status_code==409)
 r=call(sessions['coordinator'],'PATCH','/seniors/senior-lakshmi',{'pausedUntil':None});check('Restore fictional pause',r.status_code==200)
r=call(sessions['priya'],'GET','/state');after=payload(r);ids={x['id'] for x in after.get('checkins',[])};check('Reload API reads persisted checkins',all(x in ids for x in created if x))
result={'generatedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'scope':'Fictional demo HTTP integration checks; no browser, restart, real voice or push delivery assertion','passed':sum(x['passed'] for x in rows),'failed':sum(not x['passed'] for x in rows),'checks':rows}
(ROOT/'docs/API_AUDIT_RESULTS.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
print(json.dumps({'passed':result['passed'],'failed':result['failed']}));raise SystemExit(bool(result['failed']))
