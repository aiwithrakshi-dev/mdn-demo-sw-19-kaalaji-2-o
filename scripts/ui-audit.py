#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
import json, pathlib, argparse, re
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='http://127.0.0.1:3000'
OUT=ROOT/'docs'/'screenshots';OUT.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser();parser.add_argument('--quick',action='store_true');args=parser.parse_args()
sizes=[(360,740),(390,844),(768,1024),(1024,768),(1280,800),(1440,900),(1920,1080)]
roles={'public':None,'family':'priya@raofamily.demo','coordinator':'coordinator@kaalaji.demo','vendor':'vendor@hassannurses.demo','admin':'admin@kaalaji.demo'}
routes={'public':['/','/how-calls-work','/safety','/privacy','/terms','/guides','/login','/signup','/forgot-password','/phone/lakshmi'], 'family':['/app','/app/alerts','/app/checkins','/app/medicines','/app/needs','/app/reports','/app/messages','/app/family','/app/settings','/app/about'], 'coordinator':['/console','/console/families','/console/calls','/console/vendors','/console/bookings','/console/reports','/console/activity','/console/design-system','/console/about','/console/settings'], 'vendor':['/vendor','/vendor/bookings','/vendor/profile'], 'admin':['/admin','/admin/plans','/admin/scripts','/admin/coordinators','/admin/watermark','/admin/system']}
results=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for role,email in roles.items():
  context=browser.new_context();page=context.new_page()
  if email:
   response=context.request.post(BASE+'/api/v1/auth/login',data={'email':email,'password':'Demo@12345'})
   if not response.ok: raise RuntimeError('Audit sign-in failed '+role+' '+response.text())
  for route in routes[role]:
   for theme in ['light','dark']:
    for w,h in ([(360,740),(1440,900)] if args.quick else sizes):
     page.set_viewport_size({'width':w,'height':h});errors=[]
     handler=lambda msg: errors.append(msg.text) if msg.type=='error' else None
     page.on('console',handler)
     page.goto(BASE+route,wait_until='networkidle',timeout=45000)
     page.evaluate("theme=>document.documentElement.classList.toggle('dark',theme==='dark')",theme)
     page.wait_for_timeout(150)
     measurements=page.evaluate("""()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,width:document.documentElement.scrollWidth,credit:document.body.innerText.includes('mydesignnexus'),contact:document.body.innerText.includes('+91 8861 241984'),h1:document.querySelectorAll('h1').length,tiny:[...document.querySelectorAll('button')].filter(x=>{let r=x.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<40}).map(x=>x.innerText||x.getAttribute('aria-label'))})""")
     axe=[]
     if w==360:
      page.add_script_tag(path=str(ROOT/'node_modules/axe-core/axe.min.js'))
      axe=page.evaluate("async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>n.target)}))")
     slug=re.sub(r'[^a-zA-Z0-9]+','-',route).strip('-') or 'landing'
     shot=OUT/f'{role}-{slug}-{theme}-{w}.png'
     page.screenshot(path=str(shot),full_page=True)
     row={'role':role,'route':route,'theme':theme,'viewport':f'{w}x{h}',**measurements,'axe':axe,'consoleErrors':errors,'screenshot':str(shot)};results.append(row)
     page.remove_listener('console',handler)
   print(f'Captured {role} {route}',flush=True)
  context.close()
 browser.close()
(ROOT/'docs/UI_AUDIT_RESULTS.json').write_text(json.dumps(results,indent=2))
fails=[r for r in results if r['overflow'] or not r['credit'] or not r['contact'] or r['axe'] or r['consoleErrors']]
lines=['<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->','# UI audit results',f'{len(results)} route/theme/viewport captures. {len(fails)} captures with flagged issues.','Automated scope: page horizontal overflow, visible credit/contact, console errors, serious/critical axe violations on phone viewport. Not a full expert score, screen reader or older-adult study.']
for r in fails: lines.append(f"- {r['role']} {r['route']} {r['viewport']} {r['theme']}: overflow={r['overflow']}; credit={r['credit']}; contact={r['contact']}; axe={r['axe']}; console={r['consoleErrors']}")
lines.append('Manual findings and current acceptance status remain in docs/UI_AUDIT_REPORT.md; this generated report does not replace them.')
(ROOT/'docs/UI_AUDIT_AUTOMATED_REPORT.md').write_text('\n\n'.join(lines)+'\n')
print(f'Finished {len(results)} captures; {len(fails)} flagged.')
raise SystemExit(1 if fails else 0)
