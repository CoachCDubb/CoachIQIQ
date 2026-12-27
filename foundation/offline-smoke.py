"""Run only under the demo Firebase emulators with a fresh Chromium profile."""
import json, shutil, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.request import urlopen, Request
from playwright.sync_api import sync_playwright, expect

server = ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='public'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'

def provision(page):
    auth='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:'
    body={'email':'owner@example.org','password':'demo-secret-123'}
    def post(action,data):
        req=Request(auth+action+'?key=demo',json.dumps(data).encode(),{'Content-Type':'application/json','Authorization':'Bearer owner'})
        return json.load(urlopen(req))
    account=post('signUp',body)
    post('update',{'localId':account['localId'],'emailVerified':True})
    page.fill('#email',body['email'])
    page.fill('#password',body['password'])
    page.click('#credentials button')
    def tap(name):
        page.click('[data-act='+name+']')
    def save():
        page.click('#editor form button')
        expect(page.locator('#editor')).not_to_be_visible()
    tap('new')
    page.fill('[name=name]','West')
    page.fill('[name=season]','2026')
    save()
    tap('team')
    page.fill('[name=team]','Varsity')
    save()
    tap('game')
    page.fill('[name=day]','2026-12-01')
    page.fill('[name=opponent]','East')
    save()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox'])
    context=browser.new_context(has_touch=True,viewport={'width':1024,'height':768})
    def open_page():
        page=context.new_page()
        page.on('pageerror',lambda e:print('Browser error',str(e)[:140]))
        page.set_default_timeout(15000)
        page.goto(url)
        return page
    page=open_page()
    provision(page)
    expect(page.locator("#status")).to_contain_text("Connected")
    page.tap('[data-act=track]')
    page.check('[name=trusted]')
    page.tap('#editor form button')
    frame=page.frame_locator('.court iframe')
    expect(frame.locator('#newOpponent')).to_have_value('East')
    frame.locator('#newTracking').select_option('Basic')
    frame.locator('#newGameForm').evaluate('form=>form.requestSubmit()')
    expect(frame.locator('.scoreboard')).to_be_visible()
    page.once('dialog',lambda d:d.accept())
    page.get_by_role('button',name='Share live',exact=True).tap()
    viewer=open_page()
    viewer.tap('[data-act=watch]')
    expect(viewer.locator('.watch table').first).to_contain_text('Score')
    frame.locator('[data-action=points][data-points="2"]').tap()
    expect(viewer.locator('.watch tr').nth(1).locator('td').first).to_have_text('2')
    expect(viewer.locator('.watch svg')).to_have_count(2)
    context.set_offline(True)
    expect(viewer.locator('.watch .bar')).to_contain_text('Offline')
    frame.locator('[data-action=points][data-points="2"]').tap()
    expect(frame.locator('.scoreboard strong').first).to_have_text('2')
    expect(frame.locator('.scoreboard strong').nth(1)).to_have_text('2')
    context.set_offline(False)
    expect(viewer.locator('.watch tr').nth(1).locator('td').nth(1)).to_have_text('2',timeout=25000)
    context.set_offline(True)
    page.close()
    page=open_page()
    page.tap('[data-act=resume]')
    frame=page.frame_locator('.court iframe')
    frame.locator('#modalBody [data-action=open]').tap()
    expect(frame.locator('.scoreboard strong').first).to_have_text('2')
    frame.locator('[data-action=points][data-points="2"]').tap()
    expect(frame.locator('.scoreboard strong').first).to_have_text('4')
    frame.locator('[data-action=game-more]').tap()
    frame.locator('[data-action=finish]').tap()
    frame.locator('#finishForm button[type=submit]').tap()
    frame.locator('#modal [data-close]').first.tap()
    frame.locator('[data-action=send-final]').tap()
    frame.locator('[data-action=confirm-send]').tap()
    expect(frame.locator('#finalControl')).to_contain_text('Queued')
    context.set_offline(False)
    expect(page.locator('.row')).to_contain_text('W 4',timeout=25000)
    expect(viewer.locator('.watch .bar')).to_contain_text('Final',timeout=25000)
    print('Offline reopening, score recovery and final delivery passed')
    browser.close()
