"""Try the lead screen as an unsigned coach in an offline sandbox."""
import os, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
html=subprocess.check_output(['node','-e',"process.stdout.write(require('./build.cjs')(true))"],cwd=root,text=True)
out=os.getenv('COURT_SHOTS')
with sync_playwright() as pw:
    browser=pw.webkit.launch() if os.getenv("BROWSER")=="webkit" else pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox'])
    for w,h in [(768,1024),(1024,768)]:
        page=browser.new_context(has_touch=True,viewport={'width':w,'height':h}).new_page()
        page.set_default_timeout(7000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        # Give the sandbox a real parent origin like the hosted sign-in page.
        # Chromium can crash creating a sandboxed srcdoc under about:blank.
        url='http://localhost/first-game'
        shell='<!doctype html><style>body{margin:0}iframe{height:calc(100vh - 56px);width:100%;border:none}</style><iframe sandbox="allow-scripts"></iframe>'
        page.route(url,lambda route:route.fulfill(content_type='text/html',body=shell))
        page.goto(url)
        # WebKit refuses even a locally fulfilled navigation in offline mode.
        # Disconnect before injecting any CoachIQ code or starting the drill.
        page.context.set_offline(True)
        page.locator('iframe').evaluate('(f,html)=>f.srcdoc=html',html)
        court=page.frame_locator('iframe')
        def tap(name,root=court):
            root.get_by_role('button',name=name,exact=True).tap()
        def step(n):
            expect(court.locator('.guide small')).to_have_text(f'STEP {n} OF 11')
            assert court.locator('body').evaluate('b=>b.scrollWidth<=innerWidth')
        step(1)
        if w==768:
            tap('Show hint')
            tap('Make 2 PT')
            tap('Retry step')
            step(1)
            tap('Next period');tap('Start period 2');tap('Retry step')
            expect(court.locator('.score b')).to_have_text('Period 1')
            tap('Hide hint')
        if out: page.screenshot(path=Path(out)/f'Start-{w}.png')
        tap('Set our starting five')
        for n in ['00','0','2','3','4']:tap('#'+n,court.locator('dialog'))
        tap('Confirm five');step(2)
        tap('#00');tap('Make 3 PT');step(3)
        if w==1024:
            bottom,height=court.locator(".log").evaluate("el=>[el.getBoundingClientRect().bottom,innerHeight]")
            assert bottom<=height,(bottom,height)
        if out:page.screenshot(path=Path(out)/f'Correct-{w}.png')
        tap('Correct');court.get_by_label('Shot value').select_option('2');tap('Save correction');step(4)
        tap('Flintvale');tap('Make 2 PT');step(5)
        tap('Other jersey');tap('Select')
        expect(court.locator('[role=alert]')).to_contain_text('1 to 3 digits')
        court.get_by_label('Player',exact=True).fill('8')
        tap('Select');tap('Miss 3 PT');step(6)
        expect(court.get_by_role('button',name='#8',exact=True)).to_be_visible()
        tap('Emberbay');tap('#0');tap('Defensive rebounds');step(7)
        court.get_by_role('button',name='Change five').tap()
        for n in ['00','5']:tap('#'+n,court.locator('dialog'))
        tap('Confirm five');step(8)
        tap('Next period');tap('Start period 2');step(9)
        tap('#5');tap('Make FT');step(10)
        tap('Box score');step(11)
        tap('Finish game');tap('Save final')
        expect(court.locator('.guide')).to_contain_text('Final · 3–2')
        expect(court.get_by_text('Save game file')).to_have_count(0)
        tap('Restart');tap('Start over');step(1)
        tap('Explore GameDay');tap('Explore')
        tap('Offense');tap('Make')
        court.locator('.map35').tap(position={'x':15,'y':20})
        tap('#00',court.locator('dialog'))
        tap('Shot chart')
        expect(court.locator('.shot-areas')).to_contain_text('1 of 1')
        assert court.locator('body').evaluate('b=>b.scrollWidth<=innerWidth')
        assert not errors,errors
        print('PASS · guided sample',w,h)
    browser.close()
