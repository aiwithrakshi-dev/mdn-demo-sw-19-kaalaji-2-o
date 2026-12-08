#!/usr/bin/env python3
# Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""Read-only UI-M01 regression: public header contact, not full Section 15 acceptance."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'contact-rechecks'
OUT.mkdir(exist_ok=True)
SIZES = [(360,740),(390,844),(768,1024),(1024,768),(1280,800),(1440,900),(1920,1080)]
ROUTES = ['/', '/how-calls-work', '/safety', '/privacy', '/terms', '/guides']
rows = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for route in ROUTES:
        for theme in ['light','dark']:
            for width,height in SIZES:
                context = browser.new_context(viewport={'width':width,'height':height}, reduced_motion='reduce')
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda msg: errors.append(msg.text) if msg.type=='error' else None)
                page.goto('http://127.0.0.1:3000'+route, wait_until='networkidle')
                page.evaluate("theme => document.documentElement.classList.toggle('dark',theme==='dark')",theme)
                page.add_script_tag(path=str(ROOT/'node_modules/axe-core/axe.min.js'))
                measure = page.evaluate('''() => {
                  const button=document.querySelector('.floating-whatsapp'), header=document.querySelector('.site-header'), main=document.querySelector('main');
                  const b=button.getBoundingClientRect(),h=header.getBoundingClientRect(),m=main.getBoundingClientRect();
                  return {overflow:document.documentElement.scrollWidth>innerWidth+1,contactReserved:b.top>=h.top&&b.bottom<=h.bottom&&b.left>=0&&b.right<=innerWidth,contactBeforeContent:b.bottom<=m.top,contactSize:b.width===56&&b.height===56,credit:document.body.innerText.includes('mydesignnexus'),contact:document.body.innerText.includes('+91 8861 241984')};
                }''')
                axe = page.evaluate("async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>n.target)}))")
                # The menu must open beneath, not over, the reserved contact row.
                menu_clear = True
                sign_in_reachable = True
                if width < 1024 and page.locator('.nav-toggle').is_visible():
                    page.get_by_role('button',name='Toggle navigation').click()
                    menu_clear = page.evaluate("()=>document.querySelector('.nav-links').getBoundingClientRect().top>=document.querySelector('.site-header').getBoundingClientRect().bottom-1")
                    sign_in_reachable = page.locator('.nav-links').get_by_role('link',name='Sign in',exact=True).is_visible()
                    page.get_by_role('button',name='Toggle navigation').click()
                shot = OUT / f"{route.strip('/').replace('/','-') or 'landing'}-{theme}-{width}.png"
                page.screenshot(path=str(shot), full_page=True)
                row={'route':route,'theme':theme,'viewport':f'{width}x{height}',**measure,'menuClear':menu_clear,'signInReachable':sign_in_reachable,'axe':axe,'consoleErrors':errors,'screenshot':str(shot)}
                row['passed']=not row['overflow'] and all(row[k] for k in ['contactReserved','contactBeforeContent','contactSize','credit','contact','menuClear','signInReachable']) and not axe and not errors
                rows.append(row)
                context.close()
        print('Contact rechecked '+route,flush=True)
    browser.close()
result={'generatedAt':__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),'scope':'Read-only UI-M01 public contact/header regression across six marketing routes, seven widths, both themes. Geometry and axe subset, not global acceptance.','passed':sum(r['passed'] for r in rows),'failed':sum(not r['passed'] for r in rows),'checks':rows}
(ROOT/'docs/PUBLIC_CONTACT_RESULTS.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:result[k] for k in ['passed','failed']}))
raise SystemExit(bool(result['failed']))
