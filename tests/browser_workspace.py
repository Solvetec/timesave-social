# Optional isolated Chromium UI check; run from project root with Playwright and Chromium installed.
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
html=Path('static/index.html').read_text()
html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S|re.I)
html=re.sub(r'<link[^>]*>','',html)
html=html.replace('</head>','<style>'+Path('static/app.css').read_text()+'</style></head>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844})
 page.set_content(html)
 page.evaluate('''() => { document.querySelectorAll('body > :not(#appShell)').forEach(e=>e.hidden=true); document.querySelector('#appShell').hidden=false; document.querySelectorAll('.pane').forEach(e=>e.classList.toggle('active',e.id==='publish')); window.$=id=>document.getElementById(id); window.nav=id=>{}; window.v1725Logout=()=>{}; }''')
 page.add_script_tag(path='static/v182.js')
 for w in [320,390,768,860,861,1280,1600]:
  page.set_viewport_size({'width':w,'height':844}); page.wait_for_timeout(80)
  assert page.locator('#tsWorkspaceToggle').is_visible()==(w<=860),w
  assert page.locator('#tsWorkspaceActions').is_visible()==(w>860),w
  assert page.locator('.ts-publish-jumps').is_visible()==(w<=860),w
  if w<=860:
   page.locator('#tsWorkspaceToggle').click(); assert page.locator('#tsWorkspaceActions').is_visible()
   page.locator('#v18ThemeToggle').focus(); page.keyboard.press('Escape'); assert not page.locator('#tsWorkspaceActions').is_visible()
   page.locator('[data-ts-jump="tsPublishTargets"]').click(); assert page.evaluate('document.activeElement.id')=='tsPublishTargets'
   page.evaluate('scrollTo(0,0)')
  print(w,'ok', page.locator('#publish .v17-pub-grid').evaluate('(e)=>getComputedStyle(e).gridTemplateColumns'))
 b.close()
