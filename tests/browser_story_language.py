"""Isolated actual dialog localization in Chromium, no media requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]/'static'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page()
    soup=BeautifulSoup((ROOT/'index.html').read_text(),'html.parser')
    for tag in soup.find_all(['script','link']): tag.decompose()
    page.route('https://timesave.test/',lambda route: route.fulfill(status=200,content_type='text/html',body='<html></html>'))
    page.goto('https://timesave.test/')
    page.set_content(str(soup))
    page.evaluate("window.$=id=>document.getElementById(id); Object.defineProperty(window,'localStorage',{value:{getItem:k=>null,setItem:(k,v)=>{}}})")
    page.add_script_tag(path=str(ROOT/'v178.js'))
    page.add_script_tag(path=str(ROOT/'media-language.js'))
    page.add_script_tag(path=str(ROOT/'language.js'))
    page.evaluate("v178Text($('v178Save'),'1 · Status-Datei speichern'); $('v178Name').textContent='Datei'; v178Text($('v178Status'),'Datei bereit. WhatsApp → Mein Status auswählen.'); tsLanguage.set('en')")
    assert page.locator('#v178Save').text_content()=='1 · Save status file'
    assert page.locator('#v178Status').text_content()=='File ready. Select WhatsApp → My status.'
    assert page.locator('#v178Name').text_content()=='Datei'
    assert page.locator('#v178Close').get_attribute('aria-label')=='Close'
    page.evaluate("tsLanguage.set('de')")
    assert page.locator('#v178Save').text_content()=='1 · Status-Datei speichern'
    assert page.locator('#v178Close').get_attribute('aria-label')=='Schließen'
    browser.close()
print('Story localization checks passed')
