"""Isolated browser check for the localization layer (Playwright + Chromium)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]/'static'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844})
    soup=BeautifulSoup((ROOT/'index.html').read_text(),'html.parser')
    for tag in soup.find_all(['script','link']): tag.decompose()
    page.route('https://timesave.test/',lambda route: route.fulfill(status=200,content_type='text/html',body='<html></html>'))
    page.goto('https://timesave.test/')
    page.set_content(str(soup))
    page.evaluate("Object.defineProperty(window,'localStorage',{value:{getItem:k=>window.savedLanguage||null,setItem:(k,v)=>window.savedLanguage=v}})")
    page.add_script_tag(path=str(ROOT/'media-language.js'))
    page.add_script_tag(path=str(ROOT/'language.js'))
    assert page.locator('#v18EmailLoginBtn').inner_text()=='Anmelden →'
    page.locator('#loginScreen [data-ts-language]').select_option('en')
    assert page.locator('#v18EmailLoginBtn').inner_text()=='Sign in →'
    assert page.locator('#v18LoginPass').get_attribute('placeholder')=='Your password'
    assert page.evaluate('window.savedLanguage')=='en'
    page.locator('#v18LoginEmail').fill('test@example.com')
    page.locator('#loginScreen [data-ts-language]').select_option('de')
    assert page.locator('#v18EmailLoginBtn').inner_text()=='Anmelden →'
    assert page.locator('#v18LoginEmail').input_value()=='test@example.com'
    page.locator('#loginScreen [data-ts-language]').select_option('en')
    page.evaluate("document.querySelector('#loginMessage').textContent='Bitte E-Mail und Passwort eingeben.'")
    page.wait_for_function("document.querySelector('#loginMessage').textContent==='Enter your email and password.'")
    page.evaluate("document.querySelector('#pageTitle').textContent='Planung & Archiv'")
    page.wait_for_function("document.querySelector('#pageTitle').textContent==='Schedule & archive'")
    page.evaluate("document.querySelector('#v2203RegHeading').textContent='Konto erstellen'")
    page.wait_for_function("document.querySelector('#v2203RegHeading').textContent==='Create account'")
    assert page.locator('#dashboard h2').inner_text() == 'Your ideas.\nYour stories.'
    assert page.locator('#v17HubSort option[value=big]').inner_text() == 'Largest first'
    assert page.locator('#tsUploadChoose').inner_text() == 'Choose files'
    assert page.locator('#studioFit option[value=contain]').inner_text() == 'Fit entire image'
    page.evaluate("document.querySelector('#studioText').value='Entfernen'")
    page.evaluate("document.querySelector('#v2320PreviewTitle').textContent='Entfernen'")
    page.locator('#loginScreen [data-ts-language]').select_option('de')
    assert page.locator('#studioText').input_value() == 'Entfernen'
    assert page.locator('#v2320PreviewTitle').text_content() == 'Entfernen'
    assert page.locator('#studioFit option[value=contain]').inner_text() == 'Ganzes Motiv zeigen'
    assert page.locator('#tsUploadChoose').inner_text() == 'Dateien auswählen'
    browser.close()
print('Language browser checks passed')
