#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Recheck affected routes; merge only matching capture rows, never invent coverage."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='http://127.0.0.1:3000'
SIZES=[(360,740),(390,844),(768,1024),(1024,768),(1280,800),(1440,900),(1920,1080)]
rows=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for role,email,route in [('family','priya@raofamily.demo','/app/medicines'),('coordinator','coordinator@kaalaji.demo','/console/seniors/senior-lakshmi')]:
  context=browser.new_context()
  login=context.request.post(BASE+'/api/v1/auth/login',data={'email':email,'password':'Demo@12345'})
  assert login.ok,'Fictional audit login failed'
  page=context.new_page()
  for theme in ['light','dark']:
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h})
    errors=[]
    handler=lambda message: errors.append(message.text) if message.type=='error' else None
    page.on('console',handler)
    page.goto(BASE+route,wait_until='networkidle')
    page.evaluate("t=>document.documentElement.classList.toggle('dark',t==='dark')",theme)
    page.wait_for_timeout(150)
    measure=page.evaluate("""()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,width:document.documentElement.scrollWidth,credit:document.body.innerText.includes('mydesignnexus'),contact:document.body.innerText.includes('+91 8861 241984'),h1:document.querySelectorAll('h1').length,tiny:[]})""")
    page.add_script_tag(path=str(ROOT/'node_modules/axe-core/axe.min.js'))
    axe=page.evaluate("async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>n.target)}))")
    slug=route.strip('/').replace('/','-')
    shot=ROOT/f'docs/screenshots/{role}-{slug}-{theme}-{w}.png'
    page.screenshot(path=str(shot),full_page=True)
    row={'role':role,'route':route,'theme':theme,'viewport':f'{w}x{h}',**measure,'axe':axe,'consoleErrors':errors,'screenshot':str(shot),'targetedRecheck':True}
    if role=='coordinator':
     row['profileVisible']=page.get_by_label('Doctor contact',exact=True).count()==1
    rows.append(row)
    page.remove_listener('console',handler)
  context.close()
  print('Rechecked '+route,flush=True)
 browser.close()
path=ROOT/'docs/UI_AUDIT_RESULTS.json'
old=json.loads(path.read_text())
backup=ROOT/'docs/UI_AUDIT_MATRIX_PRE_FIX_RESULTS.json'
if not backup.exists():backup.write_text(json.dumps(old,indent=2)+'\n')
key=lambda row:(row['role'],row['route'],row['theme'],row['viewport'])
updates={key(row):row for row in rows}
merged=[updates.pop(key(row),row) for row in old]+list(updates.values())
path.write_text(json.dumps(merged,indent=2)+'\n')
(ROOT/'docs/UI_TARGETED_RESULTS.json').write_text(json.dumps(rows,indent=2)+'\n')
fails=[r for r in merged if r['overflow'] or not r['credit'] or not r['contact'] or r['axe'] or r['consoleErrors'] or r.get('profileVisible') is False]
report=['<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->','# Targeted UI automated results',f'{len(merged)} merged route/theme/viewport records after {len(rows)} targeted recaptures. {len(fails)} records flagged by this subset.','Scope: horizontal page overflow, credit/contact presence, console errors and serious/critical axe on medicine/profile routes. This is not full Section 15 acceptance.','Manual findings and their current status remain in docs/UI_AUDIT_REPORT.md; this generated file never overwrites that ledger.']
for row in fails:report.append(f"- {row['route']} {row['theme']} {row['viewport']}: axe={row['axe']}; console={row['consoleErrors']}; overflow={row['overflow']}")
(ROOT/'docs/UI_AUDIT_TARGETED_REPORT.md').write_text('\n\n'.join(report)+'\n')
print(f'{len(rows)} targeted checks; {len(fails)} automated flags. Full acceptance remains open.')
raise SystemExit(bool(fails))
