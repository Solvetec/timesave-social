"""Isolated UI localization regression (no external API calls)."""
from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'static'
soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
for tag in soup.find_all(['script','link']):tag.decompose()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':390,'height':844})
 page.route('https://timesave.test/',lambda route: route.fulfill(status=200,content_type='text/html',body='<html></html>'))
 page.goto('https://timesave.test/')
 page.set_content(str(soup))
 page.evaluate("Object.defineProperty(window,'localStorage',{value:{getItem:k=>null,setItem:(k,v)=>{}}})")
 page.add_script_tag(path=str(root/'media-language.js'));page.add_script_tag(path=str(root/'language.js'))
 page.evaluate("document.querySelector('#v17Caption').value='Öffentlich';document.querySelector('#v17YoutubePrivacy').value='unlisted';document.querySelector('#v17TikTokConsent').checked=true;document.querySelector('#v17FinalConsent').checked=true;window.tsLanguage.set('en')")
 assert page.locator('#v17YoutubePrivacy option[value=unlisted]').text_content()=='🔗 Unlisted · anyone with the link'
 assert page.locator('#v17Caption').input_value()=='Öffentlich'
 assert page.locator('#v17YoutubePrivacy').input_value()=='unlisted'
 assert page.locator('#v17TikTokConsent').is_checked() and page.locator('#v17FinalConsent').is_checked()
 assert page.locator('#v17FinalPublish').text_content()=='Confirm publication'
 page.evaluate("window.tsLanguage.set('de')")
 assert page.locator('#v17FinalPublish').text_content()=='Jetzt verbindlich bestätigen'
 assert page.locator('#v17YoutubePrivacy').input_value()=='unlisted'
 assert page.locator('#v17Caption').input_value()=='Öffentlich'
 b.close()
print('Publishing language browser checks passed')
