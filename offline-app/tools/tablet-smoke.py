"""Exercise the built site with synthetic data and an isolated tablet browser."""
from functools import partial
from http.client import RemoteDisconnected
from urllib.request import urlopen
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
import os
import threading
import traceback

from playwright.sync_api import sync_playwright, expect


class Static(SimpleHTTPRequestHandler):
    unavailable = threading.Event()

    def do_GET(self):
        if self.unavailable.is_set():
            # Drop the transport before sending any HTTP status, even for assets.
            self.close_connection = True
            return
        super().do_GET()

    def log_message(self, *args):
        pass


def check_courtside(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.set_default_timeout(8000)
    page.goto(url)
    page.tap('[data-action=prepare]')
    expect(page.locator('.readiness.ready')).to_be_visible(timeout=20000)
    page.tap('[data-action=new]')
    page.fill('#newTeam', 'Blue')
    page.fill('#newOpponent', 'East')
    page.select_option('#newTracking', 'Basic')
    page.locator('#newGameForm').evaluate('form => form.requestSubmit()')
    pad = page.locator('[data-action=points][data-points="2"]')
    pad.wait_for()
    print("Phone opening layout", pad.evaluate("""btn => ({
        top: btn.getBoundingClientRect().top, height: innerHeight, scroll: scrollY,
        sections: [...document.querySelectorAll('.app-header,.courtside,.scoreboard,.tracker-heading')].map(el=>el.offsetHeight)
    })"""))
    expect(pad).to_be_in_viewport(ratio=1)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    expect(page.locator('.timer-bar')).to_have_count(0)
    page.tap('[data-action=game-more]')
    page.check('#timerOn')
    page.fill('#timerLength','24')
    page.tap('#timerForm button')
    expect(page.locator('#timerCount')).to_have_text('24')
    page.tap('#timerStart')
    expect(page.locator('#timerCount')).to_have_text('23')
    page.tap('[data-action=timer-reset]')
    expect(page.locator('#timerCount')).to_have_text('24')
    page.tap('[data-action=game-more]')
    page.uncheck('#timerOn')
    page.tap('#timerForm button')
    expect(page.locator('.timer-bar')).to_have_count(0)
    page.tap('[data-action=quick-entry]')
    page.tap('[data-action=enable-keys]')
    page.keyboard.press('2')
    scores = page.locator('.scoreboard strong')
    expect(scores).to_have_text(['2', '0'])
    page.tap('[data-action=pulse]')
    expect(page.locator('.pulse-plot')).to_have_count(0)
    expect(page.locator('.pulse-grid')).to_be_hidden()
    expect(page.locator('.pulse .cb-tile')).to_have_count(6)
    page.tap('.play-detail summary')
    page.keyboard.press('3')
    page.tap('[data-window=period]')
    page.tap('[data-shooting=defense]')
    expect(page.locator('.pulse-play')).to_have_count(1)
    page.tap('.pulse [data-action=analytics]')
    expect(page.locator('.gd-score b')).to_have_text(['2','0'])
    page.keyboard.press('3')
    page.tap('[data-gd=tab][data-value=Lineups]')
    expect(page.locator('.gd-analysis')).to_contain_text('No complete lineups')
    page.tap('#modal .close')
    page.keyboard.press('3')
    expect(scores).to_have_text(['2', '3'])
    expect(page.locator('.tracker .ball-role')).to_have_text("Offense")
    page.tap('.jump-arrow [data-side=our]')
    expect(page.locator('.jump-arrow [data-side=our]')).to_have_attribute("aria-pressed","true")
    page.tap('[data-action=undo-quick]')
    expect(page.locator('.jump-arrow [data-side=our]')).to_have_attribute("aria-pressed","true")
    expect(scores).to_have_text(['2', '0'])
    expect(page.locator('.tracker .ball-role')).to_have_text("Defense")
    page.tap('[data-action=enable-keys]')
    page.keyboard.press('3')
    # Use the same origin outage as the tablet case. WebKit aborts navigation
    # before the service worker can answer when set_offline is used.
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    Static.unavailable.set()
    try:
        page.reload()
        expect(page.locator('[data-action=open]').first).to_be_visible()
        page.locator('[data-action=open]').first.tap()
        expect(scores).to_have_text(['2', '0'])
        expect(page.locator('[data-action=enable-keys]')).to_have_count(0)
    finally:
        Static.unavailable.clear()
    page.close()


def check_desk(browser, url, restart=False):
    page = browser.new_page(viewport={"width": 1024, "height": 768}, has_touch=True)
    page.set_default_timeout(6000)
    page.route("**/coach-host", lambda route: route.fulfill(content_type="text/html", body="<body></body>"))
    page.goto(url + "coach-host")
    root = Path(__file__).resolve().parents[2]
    client = (root / "Scripts.html").read_text()
    page.add_script_tag(content=client[client.index("function openGameDayDesk_("):client.index("function downloadGameDayTeams_(")])
    page.evaluate("""bundle=>{
        const link={format:'coachiq-team-link',schema:1,schoolName:'Test',season:'2026',teams:['Blue']};
        const prep={team:'Blue',opponent:'East',gameDate:'2026-11-01',season:'2026',objectives:[]};
        window.google={script:{run:{withSuccessHandler(ok){this.ok=ok;return this},withFailureHandler(f){this.fail=f;return this},
          coachIQStaffBoard(r){
            if(r.action==='watch')return this.ok({...window.lastBoard,age:0});
            window.lastBoard=r;
            this.ok({code:'AABBCCDDEE',token:'example'});
          },
          openCoachIQGameDay(){this.ok({link,prep:window.watching?null:prep,bundle,scope:'test'})},
          importCoachIQOfflineResult(g){window.sends=(window.sends||0)+1;window.result=g;this.ok({message:'Final saved'})},
          getLiveGameSetupData(){this.ok({})}
        }}};
        openGameDayDesk_('test');
    }""", (root / "GameDayBundle.html").read_text())
    desk = page.frame_locator("#coachDesk iframe")
    expect(desk.locator("#newOpponent")).to_have_value("East")
    desk.locator("#newTracking").select_option("Basic")
    desk.locator("#newGameForm").evaluate("(form)=>form.requestSubmit()")
    desk.locator("#feedLabel").tap()
    desk.locator("[data-action=toggle-feed]").tap()
    expect(desk.locator("#feedLabel")).to_contain_text("AABBCCDDEE")
    page.context.set_offline(True)
    expect(desk.locator("#deskNotice")).to_contain_text("Keep CoachIQ open")
    desk.locator('[data-action=points][data-points="2"]').tap()
    expect(desk.locator(".scoreboard strong").first).to_have_text("2")
    page.context.set_offline(False)
    page.wait_for_function("window.lastBoard.stats.values[0]===2")
    page.tap("#coachDesk > div button")
    page.wait_for_selector("#coachDesk", state="detached")
    page.evaluate("window.watching=true;openGameDayDesk_()")
    desk.locator("[data-action=watch-feed]").tap()
    desk.locator("#feedCode").fill("aabbccddee")
    desk.locator("#watchForm button").tap()
    expect(desk.locator(".staff-score tbody tr").first.locator("td")).to_have_text(["2","0"])
    page.evaluate("window.watching=false")
    page.tap("#coachDesk > div button")
    page.wait_for_selector("#coachDesk", state="detached")
    page.evaluate("openGameDayDesk_('test')")
    expect(desk.locator("#modalBody [data-action=open]")).to_contain_text("2–0")
    desk.locator("#modalBody [data-action=open]").tap()
    expect(desk.locator(".scoreboard strong").first).to_have_text("2")
    desk.locator("[data-action=quick-entry]").tap()
    desk.locator("[data-result=made3]").tap()
    expect(desk.locator(".scoreboard strong").nth(1)).to_have_text("3")
    desk.locator("[data-action=undo-quick]").tap()
    expect(desk.locator(".scoreboard strong").nth(1)).to_have_text("0")
    page.context.set_offline(True)
    desk.locator("[data-action=game-more]").tap()
    desk.locator("[data-action=finish]").tap()
    expect(desk.locator(".check-score")).to_contain_text("Quarter 1")
    desk.locator("#finalOpponent").fill("2")
    expect(desk.locator("#finishForm button[type=submit]")).to_be_disabled()
    desk.locator("#finalOpponent").fill("1")
    expect(desk.locator("#finishNote")).to_contain_text("Player stats")
    desk.locator("#finalOpponent").fill("0")
    desk.locator("#finishForm button[type=submit]").tap()
    desk.locator("#modal [data-close]").first.tap()
    desk.locator("[data-action=send-final]").tap()
    desk.locator("[data-action=confirm-send]").tap()
    expect(desk.locator("#modalTitle")).to_contain_text("Final saved on this device")
    assert page.evaluate("!window.result")
    expect(desk.locator("#finalControl")).to_contain_text("Queued")
    if restart:
        page.tap("#coachDesk > div button")
        page.wait_for_selector("#coachDesk", state="detached")
        page.context.set_offline(False)
        page.evaluate("openGameDayDesk_('test')")
        expect(desk.locator("#modalBody [data-action=open]")).to_contain_text("Saved to CoachIQ")
    else:
        page.context.set_offline(False)
        expect(desk.locator("#deskNotice")).to_be_hidden()
        expect(desk.locator("#modalTitle")).to_contain_text("Saved to CoachIQ")
        expect(desk.locator("#modalBody")).to_contain_text("Final saved")
    assert page.evaluate("sends === 1 && result.transferLocked && result.finalScore.our === 2")
    page.tap("#coachDesk > div button")
    page.wait_for_selector("#coachDesk", state="detached")
    page.evaluate("openGameDayDesk_('test')")
    expect(desk.locator("#modalBody [data-action=open]")).to_contain_text("Saved to CoachIQ")
    assert page.evaluate("sends === 1")
    page.close()


def check_bonus(browser, url):
    page = browser.new_page(viewport={"width": 889, "height": 1280}, has_touch=True)
    page.set_default_timeout(7000)
    page.goto(url)
    page.evaluate("""async () => {
        const M=await import('./model.js'), B=await import('./basketball.js'), D=await import('./db.js');
        const game=M.createGame({team:'Blue',opponent:'West',gameDate:'2026-12-26'});
        B.apply(game,B.preset('Basic'));
        for(let i=0;i<4;i++){
            game.draft.jersey='10';
            M.finishPossession(game,2);
            M.finishPossession(game,0);
        }
        const duplicate=M.clone(game);
        duplicate.id='OFFGAME-'+crypto.randomUUID();
        duplicate.opponent=' WEST ';
        const results=await Promise.allSettled([game,duplicate].map(g=>D.putGame(g,0,false,[])));
        if(results.filter(r=>r.status==='fulfilled').length!==1 ||
           !results.some(r=>r.reason?.matches?.length===1) || (await D.listGames()).length!==1)
            throw Error('Concurrent game starts should save only one matchup');
        await D.putGame({id:'WORKSPACE-STYLE',theme:'Dark'},0);
    }""")
    page.reload()
    page.locator("[data-action=open]").first.tap()
    page.tap('[data-action=tag][data-index="0"]')
    page.tap('[data-action=and-one][data-points="2"]')
    page.tap('[data-action=save-foul][data-jersey=""]')
    expect(page.locator(".bonus-step")).to_be_visible()
    expect(page.locator("[data-action=ft-finish]")).to_be_disabled()
    for selector in [".free-throw-panel", ".possession-chip", ".role-strip", "[data-action=ft-finish]"]:
        item = page.locator(selector).first
        expect(item).to_be_visible()
        contrast = item.evaluate("""el => {
            const luminance = rgb => rgb.match(/[0-9]+/g).slice(0,3).reduce((v,c,i)=>{
                const x=Number(c)/255;
                return v+[0.2126,0.7152,0.0722][i]*(x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
            },0);
            const css=getComputedStyle(el);
            const a=luminance(css.color), b=luminance(css.backgroundColor);
            return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
        }""")
        assert contrast >= 4.5, (selector, contrast)
    page.tap("[data-action=ft-made]")
    expect(page.locator("[data-action=ft-finish]")).to_be_enabled()
    page.tap("[data-action=ft-finish]")
    expect(page.locator(".scoreboard strong")).to_have_text(["11", "0"])
    page.context.close()


def open_player_game(browser, url):
    page = browser.new_page(viewport={"width": 1280, "height": 800}, has_touch=True)
    page.set_default_timeout(6000)
    page.goto(url)
    page.evaluate("""async () => {
        const M=await import('./model.js'), B=await import('./basketball.js'), D=await import('./db.js');
        const g=M.createGame({team:'Emberbay Comets',opponent:'Flintvale',gameDate:'2026-12-26'});
        B.apply(g,{...B.preset('Standard'),assist:true,lineups:true});
        g.ourRoster=['44','12','21','3','2','11','0','15','7','1','17','18'].map(jersey=>({jersey,name:'Player '+jersey}));
        g.opponentRoster=[{jersey:'22',name:'East'},{jersey:'4',name:'West'}];
        B.saveUnit(g,['21','3','0','44','12']);
        const canvas=document.createElement('canvas');
        await D.putGame({id:B.photoKey(g,'3'),image:canvas.toDataURL('image/jpeg')},0);
        await D.putGame(g,0);
    }""")
    page.reload()
    page.locator("[data-action=open]").first.tap()
    return page


def check_coach_brief(browser,url):
    page=browser.new_page(viewport={"width":1024,"height":768},has_touch=True)
    page.set_default_timeout(6000)
    page.goto(url)
    page.evaluate("""async()=>{
        const M=await import('./model.js'), A=await import('./alerts.js'), D=await import('./db.js');
        const g=M.createGame({team:'Emberbay Comets',opponent:'Flintvale',gameDate:'2026-12-26'});
        for(let i=0;i<5;i++){
            M.finishPossession(g,0,i<3);
            M.finishPossession(g,i===4?3:2);
        }
        A.sync(g);
        await D.putGame(g,0);
    }""")
    page.reload()
    page.locator('[data-action=open]').first.tap()
    expect(page.locator('.coach-banner,.tracker .coach-card')).to_have_count(0)
    page.tap('[data-action=pulse]')
    expect(page.locator('.pulse .cb-tile')).to_have_count(6)
    # Dialog padding, dragging out and moving along the backdrop are not taps.
    pane=page.locator('#modal')
    bounds=pane.bounding_box()
    assert bounds['x']>5
    page.mouse.click(bounds['x']+12,bounds['y']+24)
    page.mouse.move(bounds['x']+12,bounds['y']+24)
    page.mouse.down()
    page.mouse.move(5,240,steps=5)
    page.mouse.up()
    page.mouse.down()
    page.mouse.move(5,360,steps=5)
    page.mouse.up()
    expect(pane).to_be_visible()
    page.tap('.pulse [data-action=quick]')
    expect(page.locator('.quick-tabs')).to_be_visible()
    page.touchscreen.tap(5,360)
    expect(page.locator('.pulse')).to_be_visible()
    page.tap('[data-board-edit]')
    page.touchscreen.tap(5,360)
    expect(page.locator('dialog.cb-editor')).to_have_count(0)
    expect(page.locator('.pulse')).to_be_visible()
    # Finish the touch sequence, then move the mouse to a fresh target.
    page.touchscreen.tap(5,360)
    expect(pane).to_be_hidden()
    page.tap('[data-action=pulse]')
    expect(pane).to_be_visible()
    page.evaluate('''()=>{
      window.tapTrace=[];
      for(const name of ['pointerdown','mousedown','pointerup','mouseup','click','pointercancel'])
        document.addEventListener(name,e=>window.tapTrace.push([name,e.target.id||e.target.tagName,e.clientX,e.clientY,e.pointerId,e.isPrimary]),{capture:true,once:true});
    }''')
    page.mouse.move(40,310,steps=4)
    page.mouse.click(40,310,delay=60)
    try:
        expect(pane).to_be_hidden()
    except AssertionError as error:
        raise AssertionError(str(page.evaluate('window.tapTrace'))) from error
    page.tap('[data-action=pulse]')
    expect(page.locator('.pulse')).not_to_contain_text('outlet')
    page.tap('[data-card=losses] summary')
    expect(page.locator('[data-card=losses] .cb-lines')).to_contain_text('Unclassified · 3')
    page.tap('[data-card=losses] summary')
    page.tap('[data-board-edit]')
    editor=page.locator('dialog.cb-editor')
    expect(editor).to_contain_text("Sample preview")
    editor.get_by_text('Defensive Identity',exact=True).tap()
    editor.get_by_role('button',name='Move Rebounds up').tap()
    editor.get_by_text('Timeout',exact=True).tap()
    editor.get_by_text('Fast-Paced',exact=True).tap()
    editor.get_by_text('Alerts',exact=True).tap()
    editor.locator('[data-rule=ftMiss] select').select_option('popup')
    editor.locator('[data-rule=ftMiss] input').fill('2')
    editor.get_by_text('Save board',exact=True).tap()
    expect(page.locator('.pulse .cb-label').first).to_contain_text('Rebounds')
    page.tap('[data-board-view=timeout]')
    expect(page.locator('.pulse .cb-tile')).to_have_count(4)
    page.tap('[data-board-view=half]')
    expect(page.locator('.pulse .cb-tile')).to_have_count(8)
    page.tap('[data-board-view=live]')
    page.tap('[data-board-edit]')
    editor.get_by_text('Build my own',exact=True).tap()
    page.once('dialog',lambda prompt:prompt.dismiss())
    page.touchscreen.tap(5,360)
    expect(editor).to_be_visible()
    page.once('dialog',lambda prompt:prompt.accept())
    page.touchscreen.tap(5,360)
    expect(editor).to_have_count(0)
    expect(page.locator('.pulse .cb-label').first).to_contain_text('Rebounds')
    expect(page.locator('.play-detail')).not_to_have_attribute('open','')
    expect(page.locator('.pulse [data-close]')).to_be_in_viewport(ratio=1)
    page.tap('.pulse [data-close]')
    page.tap('[data-action=alerts]')
    expect(page.locator('.alert-inbox > .coach-card')).to_have_count(2)
    expect(page.locator('.alert-inbox')).to_contain_text('Flintvale scored 11 straight points')
    expect(page.locator('.alert-inbox .coach-card:visible')).to_have_count(2)
    expect(page.locator('.alert-inbox > .coach-card').last).to_contain_text('3 turnovers')
    page.locator('[data-action=alert-dismiss]').first.tap()
    expect(page.locator('.coach-history')).to_be_hidden()
    page.get_by_text('History (1)',exact=True).tap()
    expect(page.locator('.coach-history')).to_contain_text('Dismissed')
    page.tap('.alert-inbox [data-action=close]')
    expect(page.locator('.scoreboard strong')).to_have_text(['0','11'])
    page.reload()
    page.locator('[data-action=open]').first.tap()
    page.tap('[data-action=pulse]')
    expect(page.locator('.pulse .cb-label').first).to_contain_text('Rebounds')
    page.tap('[data-board-edit]')
    editor.get_by_text('Alerts',exact=True).tap()
    expect(editor.locator('[data-rule=ftMiss] input')).to_have_value('2')
    expect(editor.locator('[data-rule=ftMiss] select')).to_have_value('popup')
    page.context.close()


def check_moving_drop(browser, url):
    page=open_player_game(browser, url)
    roles=page.locator(".tracker .ball-role")
    left=page.locator(".jump-arrow [data-side=our]")
    right=page.locator(".jump-arrow [data-side=opponent]")
    expect(roles).to_have_text(["Offense"])
    left.tap()
    expect(left).to_have_attribute("aria-pressed","true")
    right.tap()
    expect(right).to_have_attribute("aria-pressed","true")
    expect(left).to_have_attribute("aria-pressed","false")
    expect(roles).to_have_text(["Offense"])
    expect(page.locator(".tracker .role-team")).to_have_text("Emberbay Comets")
    switch=page.get_by_role("button",name="Switch sides",exact=True)
    switch.tap()
    expect(roles).to_have_text(["Defense"])
    expect(page.locator(".tracker .role-team")).to_have_text("Emberbay Comets")
    expect(page.locator(".scoreboard strong")).to_have_text(["0","0"])
    expect(right).to_have_attribute("aria-pressed","true")
    page.tap('[data-action=make]')
    expect(page.locator(".shot-role .ball-role")).to_have_text("Defense")
    expect(page.locator(".shot-for b")).to_have_text("Flintvale")
    page.keyboard.press("Escape")
    switch.tap()
    expect(roles).to_have_text(["Offense"])
    for width in [320,390,768,1024,1280]:
        page.set_viewport_size({"width":width,"height":800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert left.bounding_box()["width"] >= 44
        assert roles.evaluate("el=>parseFloat(getComputedStyle(el).fontSize)>=24 && el.scrollWidth<=el.clientWidth+1")
        expect(roles).to_be_in_viewport(ratio=1)
        page.locator(".tracker").evaluate("el=>window.scrollBy(0,el.getBoundingClientRect().top+80)")
        expect(roles).to_be_in_viewport(ratio=1)
        page.evaluate("window.scrollTo(0,0)")
    page.click('[data-action=make]')
    photo=page.locator('[data-player="3"] img')
    expect(photo).to_be_visible()
    rect=page.locator('#shotSurface svg').bounding_box()
    photo.hover()
    page.mouse.down()
    page.mouse.move(rect["x"]+2,rect["y"]+2)
    page.mouse.move(rect["x"]-10,rect["y"]+50)
    page.mouse.up()
    expect(page.locator(".shot-ghost")).to_have_count(0)
    expect(page.locator("#shotSurface")).to_be_visible()
    photo.hover()
    page.mouse.down()
    page.mouse.move(rect["x"]+8,rect["y"]+10)
    page.mouse.move(rect["x"]+rect["width"]*.5,rect["y"]+rect["height"]*.2)
    page.mouse.up()
    page.mouse.move(5,5)
    expect(page.locator(".scoreboard strong")).to_have_text(["2","0"])
    expect(roles).to_have_text(["Defense"])
    expect(right).to_have_attribute("aria-pressed","true")
    plays=page.evaluate("""async()=> (await (await import('./db.js')).listGames())[0].possessions.flatMap(p=>p.playEvents)""")
    assert len(plays)==1 and plays[0]["jersey"]=="3", plays
    spot=plays[0]["spot"]
    assert abs(spot["x"]-250)<=2 and abs(spot["y"]-84)<=2, spot
    page.context.close()


def check_player_choices(browser, url):
    page=open_player_game(browser, url)
    page.set_viewport_size({"width":768,"height":1024})
    cards=page.locator(".shot-cards [data-player]:visible b")
    five=["#0","#3","#12","#21","#44"]
    page.tap('[data-action=points][data-points="0"]')
    expect(cards).to_have_text(five)
    page.tap('.floor-toggle')
    expect(cards).to_have_count(12)
    page.tap('.floor-toggle')
    expect(cards).to_have_text(five)
    page.keyboard.press("Escape")
    page.set_viewport_size({"width":1024,"height":768})
    page.tap('[data-action=make]')
    expect(cards).to_have_text(five)
    expect(page.locator('[data-player="3"] img')).to_be_visible()
    page.tap('[data-player="3"]')
    page.tap('[data-action=skip-two]')
    bar=page.locator('.extra-live')
    expect(bar).to_contain_text("Assist")
    assert bar.locator('[data-number]').evaluate_all("els=>els.map(e=>e.dataset.number)") == ['0','12','21','44','none']
    for width,height in [(768,1024),(1024,768)]:
        page.set_viewport_size({"width":width,"height":height})
        assert bar.evaluate("el=>el.querySelector('.extra-row>div').scrollWidth<=el.clientWidth")
        expect(bar.locator('button').last).to_be_in_viewport(ratio=1)
    page.tap('.extra-live [data-number="12"]')
    expect(bar).to_have_count(0)
    page.tap('[data-action=make]')
    expect(cards).to_have_text(['#4','#22'])
    page.tap('.shot-cards [data-player="4"]')
    court=page.locator("#shotSurface")
    rect=court.bounding_box()
    court.tap(position={"x":rect["width"]*.5,"y":rect["height"]*.18})
    expect(page.locator(".scoreboard strong")).to_have_text(["2","2"])
    page.close()


def exercise(browser, url):
    check_coach_brief(browser, url)
    check_moving_drop(browser, url)
    check_player_choices(browser, url)
    check_desk(browser, url)
    check_desk(browser, url, restart=True)
    check_bonus(browser, url)
    profile = browser.new_page(viewport={"width": 1024, "height": 768}, has_touch=True)
    profile.set_default_timeout(6000)
    profile.goto(url)
    profile.tap("[data-action=tour]")
    profile.get_by_role("button", name="Next", exact=True).tap()
    expect(profile.locator("#modalTitle")).to_have_text("Prepare for game day")
    profile.keyboard.press("Escape")
    profile.tap("[data-action=workspace-settings]")
    profile.tap("[data-action=program-setup]")
    profile.select_option("#prname", "NCAA men")
    expect(profile.locator("#newFormat")).to_have_value("Halves")
    profile.fill("#prdreb", "78")
    profile.fill("#prallowed", "90")
    expect(profile.locator("#hintallowed")).to_contain_text("Use 0.90")
    profile.tap("#hintallowed button")
    expect(profile.locator("#prallowed")).to_have_value("0.90")
    profile.tap("#fillGoals")
    expect(profile.locator("#prdreb")).to_have_value("78")
    expect(profile.locator("#prppp")).to_have_value("1.00")
    profile.tap("#programForm button[type=submit]")
    profile.tap("[data-action=new]")
    profile.tap("#newGameForm details summary >> nth=0")
    expect(profile.locator("#newMinutes")).to_have_value("20")
    profile.select_option("#prname", "FIBA")
    expect(profile.locator("#prclock")).to_have_value("24")
    profile.fill("#newTeam", "Blue")
    profile.tap("#setupRosters summary")
    profile.fill("#newOurRoster", "0, Avery\n1, Blair\n2, Cameron\n3, Drew\n4, Eden")
    profile.tap("#pregame summary")
    expect(profile.locator("#preStorage")).to_contain_text("Storage write verified")
    for n in range(5):
        profile.tap(f'[data-starter="{n}"]')
    expect(profile.locator("#preCount")).to_contain_text("5 of 5")
    profile.fill("#newOpponent", "Green")
    profile.locator("#newGameForm").evaluate("(form) => form.requestSubmit()")
    expect(profile.locator("[data-out]")).to_have_count(5)
    profile.tap("[data-action=game-more]")
    profile.tap("[data-action=tracking-settings]")
    expect(profile.locator("#opt-assist")).not_to_be_checked()
    profile.tap("#opt-assist")
    profile.tap("#applyTracking")
    expect(profile.locator("#modal")).not_to_be_visible()
    profile.tap("[data-action=game-more]")
    profile.tap("#modalBody [data-action=focus]")
    profile.fill("#editFocusPanel-offense [data-custom]", "Horns")
    profile.tap("#editFocusPanel-offense [data-add]")
    profile.select_option('[aria-label="Color for Horns"]', "purple")
    profile.tap('[aria-label="Move up Horns"]')
    profile.tap('[aria-label="Move up Horns"]')
    profile.tap('#editLayouts [data-side=defense]')
    profile.select_option("#editFocusPanel-defense [data-built]", "deflection")
    profile.tap("#editLayouts summary")
    profile.fill("[data-name]", "Press")
    profile.tap("[data-save]")
    expect(profile.locator("[data-message]")).to_contain_text("Saved Press")
    profile.tap("#focusForm button[type=submit]")
    expect(profile.locator(".tracking-tags button").first).to_have_attribute("data-tone", "purple")
    profile.tap(".tracking-tags button[data-tone=purple]")
    expect(profile.locator(".tracking-tags")).to_contain_text("Horns ✓")
    profile.tap("[data-action=table-status]")
    expect(profile.locator("#modalBody")).to_contain_text("24s shot clock")
    expect(profile.locator("#modalBody")).to_contain_text("≥78%")
    profile.tap("[data-action=set-arrow][data-side=our]")
    expect(profile.locator(".table-status")).to_contain_text("←")
    # Hold a touch across the preceding tag save. The original target must
    # survive until release, and the single click must enable Quick Entry.
    profile.evaluate("""() => {
        const mode = document.querySelector('[data-action=quick-entry]');
        document.querySelector('.tracking-tags button[data-tone=purple]').click();
        mode.dispatchEvent(new PointerEvent('pointerdown', {isPrimary:true, pointerId:81, bubbles:true}));
        window.heldMode = mode;
    }""")
    profile.wait_for_timeout(150)
    assert profile.evaluate("""() => {
        const mode = window.heldMode;
        mode.dispatchEvent(new PointerEvent('pointerup', {isPrimary:true, pointerId:81, bubbles:true}));
        mode.click();
        return mode.isConnected;
    }""")
    expect(profile.locator("[data-result=made3]")).to_be_visible()
    # A queued score after a tag is accepted, a duplicate for the old trip is ignored.
    profile.evaluate("""() => {
        document.querySelector('.tracking-tags button[data-tone=purple]').click();
        queueMicrotask(() => {
            const shot = document.querySelector('[data-result=made3]');
            shot.click();
            shot.click();
        });
    }""")
    expect(profile.locator(".scoreboard strong")).to_have_text(["3", "0"])
    expect(profile.locator(".tracking-tags")).to_contain_text("Deflection")
    expect(profile.locator(".tracking-tags")).not_to_contain_text("Horns")
    expect(profile.locator(".extra-live")).to_contain_text("Assist")
    expect(profile.locator("#modal")).not_to_be_visible()
    profile.tap("[data-action=enable-keys]")
    profile.keyboard.press("j")
    expect(profile.locator("#boardBar")).to_be_visible()
    profile.keyboard.press("2")
    profile.tap("[data-action=pulse]")
    expect(profile.locator(".pulse-play")).to_have_count(1)
    expect(profile.locator(".pulse")).to_contain_text("Rebound pending")
    profile.tap(".pulse [data-close]")
    profile.tap(".jump-arrow [data-side=opponent]")
    expect(profile.locator(".jump-arrow [data-side=opponent]")).to_have_attribute("aria-pressed","true")
    profile.reload()
    profile.locator("[data-action=open]").first.tap()
    expect(profile.locator("#boardBar")).to_be_visible()
    profile.tap("[data-action=quick-entry]")
    profile.tap("[data-action=live-board][data-kind=offensive]")
    profile.tap("[data-result=made2]")
    expect(profile.locator(".scoreboard strong")).to_have_text(["3", "2"])
    expect(profile.locator(".trip-lane b:last-of-type")).to_have_text(["3", "2"])
    profile.tap(".extra-live [data-number=none]")
    expect(profile.locator(".extra-live")).not_to_be_visible()
    profile.tap("[data-action=pulse]")
    profile.tap("[data-action=quick]")
    profile.tap('[data-tab="Players"]')
    expect(profile.locator(".extra-review")).to_contain_text("1 unanswered")
    profile.tap(".extra-review > summary")
    profile.locator(".extra-review details").last.locator("summary").tap()
    profile.locator('.extra-review details').last.locator('[data-number="1"]').tap()
    expect(profile.locator(".extra-review")).to_contain_text("0 unanswered")
    profile.keyboard.press("Escape")
    expect(profile.locator(".scoreboard strong")).to_have_text(["3", "2"])
    profile.tap("[data-action=flow]")
    expect(profile.locator("#modalBody")).to_contain_text("What changed?")
    profile.keyboard.press("Escape")
    profile.tap("[data-action=pulse]")
    profile.tap("[data-action=report]")
    expect(profile.locator(".instant .cb-tile")).to_have_count(4)
    expect(profile.locator(".instant")).to_be_visible()
    expect(profile.locator(".bench-read")).to_contain_text("Scored / trip")
    profile.get_by_text("Game trends & coaching notes",exact=True).tap()
    expect(profile.locator(".bench-read .court-cards")).to_be_visible()
    expect(profile.locator(".huddle-return [data-action=close]")).to_be_in_viewport(ratio=1)
    expect(profile.locator(".game-brief")).to_contain_text("Second chance")
    copy_button = profile.locator(".huddle-return [data-action=save-copy]")
    profile.evaluate("""()=>{
        Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
        Object.defineProperty(navigator,'share',{configurable:true,value:async ({files})=>{
            window.copy=JSON.parse(await files[0].text());
            throw new DOMException('cancel','AbortError');
        }});
    }""")
    copy_button.tap()
    expect(profile.locator(".copy-status")).to_contain_text("canceled")
    assert profile.evaluate("copy.status==='live' && copy.possessions.length>0")
    profile.evaluate("Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});void 0")
    with profile.expect_download() as saved_copy:
        copy_button.tap()
    assert json.loads(saved_copy.value.path().read_bytes()) == profile.evaluate("window.copy")
    profile.tap(".huddle-return [data-action=close]")
    profile.tap("[data-result=made2]")
    expect(profile.locator(".scoreboard strong")).to_have_text(["5", "2"])
    profile.tap("[data-action=pulse]")
    profile.tap("[data-action=quick]")
    expect(profile.locator(".coach-score strong")).to_have_text(["5","2"])
    expect(profile.locator(".quick-grid")).to_be_hidden()
    profile.tap('[data-tab="Situations"]')
    expect(profile.locator("#modalBody")).to_contain_text("First four possessions")
    profile.tap('[data-tab="Overview"]')
    profile.get_by_text("Advanced view", exact=True).tap()
    expect(profile.locator(".quick-grid")).to_be_visible()
    expect(profile.locator(".game-brief")).to_contain_text("Since last timeout report")
    expect(profile.locator(".game-brief")).to_contain_text("Us 2 – 0 them")
    profile.keyboard.press("Escape")
    profile.tap("[data-action=pulse]")
    profile.tap("[data-action=report]")
    expect(profile.locator(".bench-read")).to_contain_text("Us 2 – 0 them")
    expect(profile.locator(".game-brief")).to_contain_text("Us 2 – 0 them")
    profile.tap(".huddle-return [data-action=close]")
    profile.tap("[data-action=quick-entry]")
    expect(profile.locator("[data-action=make]")).to_be_visible()
    profile.reload()
    profile.tap("[data-action=new]")
    expect(profile.locator("#prname")).to_have_value("NCAA men")
    profile.get_by_text("Tracking buttons & saved layouts", exact=True).tap()
    profile.select_option("#newLayouts [data-library]", label="Press")
    profile.tap("#newLayouts [data-load]")
    expect(profile.locator("#inheritFocus")).not_to_be_checked()
    expect(profile.locator("#newFocusPanel-offense strong").first).to_have_text("Horns")
    profile.context.close()
    context = browser.new_context(viewport={"width": 1024, "height": 768}, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)

    def tap(action):
        page.tap(f'[data-action="{action}"]')

    page.goto(url)
    tap("prepare")
    expect(page.locator(".readiness.ready")).to_be_visible(timeout=20000)
    tap("new")
    page.fill("#newTeam", "Smoke team")
    page.fill("#newOpponent", "Visitors")
    page.select_option("#newTracking", "Basic")
    page.locator("#newGameForm").evaluate("(form) => form.requestSubmit()")
    page.tap('[data-action=points][data-points="2"]')
    expect(page.locator(".scoreboard strong").first).to_have_text("2")
    page.tap('[data-action=tag][data-index="0"]')
    expect(page.locator(".tracking-tags")).to_contain_text("×1")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    # WebKit automation can reject navigation before consulting the worker
    # when set_offline is used. Take the origin down for both engines instead.
    Static.unavailable.set()
    # Probe outside the page so the deliberately dropped request cannot
    # produce service-worker page errors that obscure genuine app errors.
    try:
        with urlopen(url + "uncached-probe", timeout=3):
            raise AssertionError("Origin still responds")
    except RemoteDisconnected:
        pass
    if browser.browser_type.name == "chromium":
        context.set_offline(True)
    page.reload()
    tap("toggle-practice")
    expect(page.locator(".training-bar")).to_be_visible()
    expect(page.locator(".game-card")).to_have_count(6)
    # Offline practice final with multiple periods, players, fives and mapped shots.
    page.locator('.game-card').filter(has_text='Comets').locator('[data-action=open]').tap()
    page.tap('#modalBody [data-action=analytics]')
    expect(page.locator('.gd-score b')).to_have_text(['54','52'])
    page.tap('[data-step-play="-1"]')
    expect(page.locator('.gd-score b')).to_have_text(['52','52'])
    page.select_option('[data-gd=scope]','1')
    expect(page.locator('.gd-scrub input')).to_have_attribute('max','24')
    page.tap('[data-gd=tab][data-value=Players]')
    page.locator('[data-gd=player]').first.tap()
    expect(page.locator('.gd-map svg')).to_be_visible()
    page.locator('[data-gd=zone]').nth(1).tap()
    expect(page.locator('[data-gd=zone][aria-pressed=true]')).to_have_count(1)
    page.tap('[data-gd=tab][data-value=Lineups]')
    page.tap('[data-gd=group][data-value=individuals]')
    page.locator('[data-gd=unit]').first.tap()
    page.tap('.gd-call summary')
    expect(page.locator('.gd-trip').first).to_be_visible()
    page.tap('#modal .close')
    page.tap('#homeButton')
    page.fill("#findGame","pines")
    expect(page.locator(".game-card:visible")).to_have_count(2)
    page.select_option("#gameStatus","live")
    expect(page.locator(".game-card:visible")).to_have_count(0)
    page.tap("#clearGames")
    expect(page.locator(".game-card:visible")).to_have_count(6)
    page.get_by_role("button",name="Resume game",exact=True).first.tap()
    tap("pulse")
    tap("quick")
    page.tap('[data-tab="Shooting"]')
    page.locator(".zones summary").first.tap()
    expect(page.locator(".zones").first).to_contain_text("Pts/shot")
    expect(page.locator(".zones").first).to_contain_text("Season FG")
    expect(page.locator(".zones svg text").first).to_be_visible()
    page.keyboard.press("Escape")
    tap("pulse")
    tap("report")
    expect(page.locator(".bench-read")).to_contain_text("Season · 5 completed games")
    page.tap(".huddle-return [data-action=close]")
    tap("game-more")
    expect(page.locator("[data-action=period]")).to_have_text("Start Quarter 2")
    tap("period")
    page.tap(".huddle-return [data-action=close]")
    tap("quick-entry")
    page.tap("[data-result=made2]")
    expect(page.locator(".trip-lane").first).to_be_visible()
    tap("game-more")
    tap("period")
    expect(page.locator("#modalTitle")).to_contain_text("Halftime report")
    expect(page.locator(".bench-read")).to_contain_text("First half")
    expect(page.locator(".instant .cb-tile")).to_have_count(8)
    page.get_by_text("Game trends & coaching notes",exact=True).tap()
    expect(page.locator(".bench-read .court-cards")).to_be_visible()
    expect(page.locator(".bench-read")).to_contain_text("Q2")
    page.tap(".huddle-return [data-action=close]")
    page.tap("#homeButton")
    tap("season")
    expect(page.locator(".season-kpis")).to_contain_text("3–2")
    page.select_option('[data-intel=metric]', 'margin')
    page.tap('[data-pick="0"]')
    page.tap('[data-inspect]')
    page.select_option('.si-detail [data-gd=scope]', '1')
    expect(page.locator('.si-detail .gd-scrub input')).to_have_attribute('max','24')
    page.tap('[data-return]')
    expect(page.locator('[data-intel=metric]')).to_have_value('margin')
    page.tap('[data-view=Players]')
    page.select_option('[data-intel=person]', '1')
    expect(page.locator('.si-player-bars div')).to_have_count(5)
    page.tap('[data-view=Lineups]')
    page.select_option('[data-intel=group]', 'pairs')
    page.select_option('[data-intel=minimum]', '15')
    expect(page.locator('[data-intel=row] option')).to_have_count(14)
    page.tap('[data-view=Matchups]')
    expect(page.locator('[data-intel=rival] option')).to_have_count(4)
    page.tap('[data-view=Trends]')
    page.tap('#seasonPanel [data-action=appearance]')
    page.fill('#brandName', 'Harbor Athletics')
    page.set_input_files('#reportLogo', {'name':'bad.png','mimeType':'image/png','buffer':b'broken'})
    expect(page.locator('#logoStatus')).to_contain_text('Could not open')
    page.set_input_files('#reportLogo', str(Path(__file__).resolve().parents[1] / 'dist/icon-192.png'))
    expect(page.locator('#logoPreview')).to_be_visible()
    page.tap('#lookForm button[type=submit], #lookForm button.primary')
    expect(page.locator('#modal')).not_to_be_visible()
    expect(page.locator('.brand-mark img')).to_be_visible()
    page.tap('#seasonPrint')
    expect(page.locator('#modalBody .report-brand img')).to_be_visible()
    expect(page.locator('#modalBody .report-brand')).to_contain_text('Harbor Athletics')
    page.keyboard.press("Escape")
    page.select_option('#opponent', 'Pines')
    page.tap('#seasonPrint')
    expect(page.locator('#modalBody .opponent-book')).to_contain_text('2 meetings')
    expect(page.locator('#modalBody .opponent-book')).to_contain_text('Opponent scoring')
    page.evaluate("window.print=()=>{}")
    page.tap('#modalBody [data-action=print]')
    expect(page.locator('#printReportRoot .report-brand img')).to_have_count(1)
    if browser.browser_type.name == "chromium":
        pdf = page.pdf(format="Letter", print_background=True)
        assert pdf.startswith(b"%PDF") and len(pdf) > 10000
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    page.keyboard.press("Escape")
    tap("toggle-practice")
    expect(page.locator(".game-card")).to_have_count(1)
    tap("open")
    expect(page.locator(".tracking-tags")).to_contain_text("×1")
    tap("game-more")
    tap("recover-save")
    page.tap("#restorePrior")
    expect(page.locator(".tracking-tags")).not_to_contain_text("×1")
    expect(page.locator(".scoreboard strong").first).to_have_text("2")

    Static.unavailable.clear()
    if browser.browser_type.name == "chromium":
        context.set_offline(False)
    stale = context.new_page()
    stale.goto(url)
    stale.tap("[data-action=open]")
    page.tap('[data-action=points][data-points="3"]')
    expect(page.locator(".scoreboard strong").last).to_have_text("3")
    stale.tap('[data-action=points][data-points="2"]')
    expect(stale.locator("#storageError")).to_contain_text("another tab")
    stale.tap("[data-action=latest-game]")
    expect(stale.locator(".scoreboard strong")).to_have_text(["2", "3"])
    expect(stale.locator("#storageError")).to_be_hidden()
    stale.close()

    page.tap("#homeButton")
    tap("workspace-settings")
    tap("device-health")
    expect(page.locator("#modalBody")).to_contain_text("Storage write verified")
    with page.expect_download() as download:
        page.tap("[data-part]")
    payload = download.value.path().read_bytes()
    assert len(json.loads(payload)["games"][0]["possessions"]) == 2
    page.set_input_files("#checkBackup", {"name":"broken.json","mimeType":"application/json","buffer":b"{"})
    expect(page.locator("#backupStatus")).to_contain_text("Cannot verify")
    page.set_input_files("#checkBackup", {"name":"game.json","mimeType":"application/json","buffer":payload})
    expect(page.locator("#backupStatus")).to_contain_text("2 possessions")

    expect(page.locator("#backupStatus")).to_contain_text("Matches this device")
    expect(page.locator("#restoreMissing")).to_have_count(0)
    mixed = json.loads(payload)
    mixed["games"][0]["opponent"] = "Other team"
    extra = dict(mixed["games"][0], id="OFFGAME-11111111-1111-4111-8111-111111111111", importId="OFFIMPORT-22222222-2222-4222-8222-222222222222")
    mixed["games"].append(extra)
    page.set_input_files("#checkBackup", {"name":"mixed.json","mimeType":"application/json","buffer":json.dumps(mixed).encode()})
    expect(page.locator("#backupStatus")).to_contain_text("1 different · 1 missing")
    page.tap("#restoreMissing")
    tap("workspace-settings")
    tap("device-health")
    expect(page.locator("#modalBody")).to_contain_text("Back up all games · 2")
    page.set_input_files("#checkBackup", {"name":"game.json","mimeType":"application/json","buffer":payload})
    expect(page.locator("#backupStatus")).to_contain_text("Matches this device")
    clean = browser.new_context(has_touch=True)
    restored = clean.new_page()
    restored.on("pageerror", lambda error: errors.append(str(error)))
    restored.goto(url)
    expect(restored.locator("[data-action=new]").first).to_be_visible()
    restored.set_input_files("#importFile", {"name": "games.json", "mimeType": "application/json", "buffer": payload})
    expect(restored.locator(".scoreboard strong")).to_have_text(["2", "3"])
    # A normal game with starters should be usable without scrolling to score.
    restored.set_viewport_size({"width": 1024, "height": 768})
    restored.tap("#homeButton")
    restored.tap("[data-action=new]")
    restored.fill("#newTeam", "Varsity")
    restored.fill("#newOpponent", "Visitors")
    restored.tap("#setupRosters summary")
    restored.fill("#newOurRoster", "0, A\n3, B\n10, C\n12, D\n23, E\n44, Morgan")
    restored.locator("#newGameForm").evaluate("(form) => form.requestSubmit()")
    restored.tap("[data-action=five]")
    for j in ["0", "3", "10", "12", "23"]:
        restored.tap(f'[data-j="{j}"]')
    restored.tap("#saveFive")
    expect(restored.locator("[data-out]")).to_have_count(5)
    for width, height in [(768, 1024), (1024, 768)]:
        restored.set_viewport_size({"width": width, "height": height})
        restored.evaluate("window.scrollTo(0, 0)")
        expect(restored.locator("[data-action=make]")).to_be_in_viewport(ratio=1)
        expect(restored.locator("[data-action=turnover]")).to_be_in_viewport(ratio=1)
    restored.tap("[data-action=ft-start]")
    restored.tap("[data-action=ft-made]")
    restored.tap('[data-action=shot-player][data-jersey="3"]')
    restored.tap('[data-action=ft-missed][data-repeat="3"]')
    expect(restored.locator(".free-throw-panel h3")).to_contain_text("1/2")
    restored.tap('[data-action=ft-board][data-kind=offensive][data-j="3"]')
    expect(restored.locator("[data-action=ft-basket]").first).to_be_visible()
    restored.tap("[data-action=undo-tag]")
    restored.tap('[data-action=ft-board][data-kind=defensive]')
    expect(restored.locator(".scoreboard strong")).to_have_text(["1", "0"])
    restored.tap("[data-action=undo-possession]")
    restored.tap("[data-action=confirm-undo]")
    expect(restored.locator(".scoreboard strong")).to_have_text(["0", "0"])
    expect(restored.locator(".tracker .ball-role")).to_have_text("Offense")
    restored.tap("[data-action=quick-entry]")
    restored.tap("[data-result=made3]")
    expect(restored.locator(".scoreboard strong")).to_have_text(["3", "0"])
    restored.tap('.unit-bar [data-action=five].primary')
    restored.check('#multiSub')
    restored.tap('#subs [data-j="44"]')
    expect(restored.locator('#subs .entering')).to_contain_text("Morgan")
    restored.tap('#subs [data-j="3"]')
    expect(restored.locator('#subSaved')).to_contain_text("Morgan")
    restored.tap('#subs [data-j="44"]')
    restored.tap('#subs [data-j="3"]')
    expect(restored.locator('#subSaved')).to_contain_text("Morgan out")
    restored.tap('#saveFive')
    restored.tap('[data-out="3"]')
    restored.tap('[data-j="44"]')
    expect(restored.locator('[data-out="44"]')).to_be_visible()
    restored.tap("[data-result=made2]")
    expect(restored.locator(".scoreboard strong")).to_have_text(["3", "2"])
    restored.tap("[data-action=lineup-read]")
    read = restored.locator("#modalBody .rotation-read")
    expect(read.locator(".floor-list li")).to_have_count(5)
    expect(read.locator(".floor-list li").filter(has_text="Morgan")).to_contain_text("IN")
    expect(read.locator(".unit-change")).to_contain_text("#3 · B")
    history = read.locator(".rotation-history .five-shift")
    expect(history).to_have_count(2)
    expect(history.first).to_contain_text("Morgan")
    expect(history.last).to_contain_text("Us 3 – 0")
    expect(read.locator(".unit-score b")).to_have_text("-2")
    expect(read.locator(":scope > .five-shift")).to_contain_text("Early sample")
    for width, height in [(768, 1024), (1024, 768)]:
        restored.set_viewport_size({"width": width, "height": height})
        expect(read.locator(".floor-list li").last).to_be_in_viewport(ratio=1)
        expect(read.locator(".unit-result dd").last).to_be_in_viewport(ratio=1)
        assert read.evaluate("el => el.scrollWidth <= el.clientWidth")
    expect(read.locator("dd")).to_have_text(["—", "0 of 1", "—"])
    expect(read.locator(".stat-scroll").first).to_be_hidden()
    read.locator(".unit-compare summary").tap()
    expect(read.locator(".unit-compare")).to_contain_text("Previous five · 3 – 0")
    read.get_by_text("Advanced lineup stats").tap()
    read.get_by_text("Player pairs · possessions together").tap()
    expect(read.locator("details").filter(has_text="Player pairs · possessions together").last).to_contain_text("#0 · A / #44 · Morgan")
    restored.keyboard.press("Escape")
    restored.tap("[data-action=pulse]")
    restored.tap("[data-action=report]")
    expect(restored.locator(".huddle-return")).to_be_visible()
    expect(restored.locator(".rotation-read")).to_contain_text("Previous")
    restored.tap(".huddle-return [data-action=close]")
    restored.tap("[data-action=game-more]")
    restored.tap("[data-action=finish]")
    restored.tap("#finishForm button[type=submit]")
    expect(restored.locator("#modalTitle")).to_contain_text("Postgame")
    restored.tap("[data-action=final-brief]")
    restored.get_by_label("Report audience").select_option("team")
    expect(restored.locator(".recap-head")).to_contain_text("Player report")
    restored.tap("[data-action=back-report]")
    restored.keyboard.press("Escape")
    restored.tap("#homeButton")
    restored.tap("[data-action=workspace-settings]")
    restored.tap("[data-action=appearance]")
    restored.fill("#brandName", "North High")
    restored.select_option("#theme", "Dark")
    restored.tap("#lookForm button")
    expect(restored.locator(".brand-mark")).to_have_text("NH")
    restored.tap("[data-action=season]")
    expect(restored.locator(".season-kpis")).to_contain_text("1–0")
    restored.tap("[data-action=season-labels]")
    restored.fill("#seasonName", "2026")
    restored.select_option("#gameVenue", "Away")
    restored.tap("#labelsForm button")
    expect(restored.locator("#season")).to_have_value("2026")
    for tab in ["Shooting", "Players", "Lineups", "Matchups", "Trends"]:
        restored.tap(f'[data-view="{tab}"]')
        expect(restored.locator(".season-body")).to_be_visible()
        assert restored.evaluate("document.documentElement.scrollWidth <= innerWidth")
    restored.set_viewport_size({"width": 768, "height": 1024})
    restored.reload()
    expect(restored.locator("html")).to_have_attribute("data-theme", "dark")
    restored.tap("[data-action=season]")
    expect(restored.locator("#season")).to_have_value("2026")
    restored.tap('[data-view="Shooting"]')
    expect(restored.locator(".season-charts svg")).to_have_count(2)
    assert restored.evaluate("document.documentElement.scrollWidth <= innerWidth")
    restored.select_option("#venue", "Home")
    expect(restored.locator("#seasonPanel")).to_contain_text("No matching finals")
    restored.tap("[data-action=clear-season]")
    expect(restored.locator(".season-kpis")).to_be_visible()
    assert not errors, errors
    print("PASS: offline reload, draft, recovery, tab conflict and fresh-profile restore")


if __name__ == "__main__":
    handler = partial(Static, directory=str(Path(__file__).resolve().parents[1] / "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        engine = getattr(pw, os.environ.get("BROWSER", "chromium"))
        browser = engine.launch(executable_path=os.environ.get("BROWSER_PATH"))
        try:
            check_courtside(browser, f"http://127.0.0.1:{server.server_port}/")
            exercise(browser, f"http://127.0.0.1:{server.server_port}/")
        except Exception as exc:
            # Surface the failing synthetic step in the PR check summary.
            if os.environ.get("GITHUB_ACTIONS"):
                frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == __file__]
                line = frames[-1].lineno if frames else 1
                message = str(exc)[:800].replace("%", "%25").replace("\n", "%0A").replace("\r", "%0D")
                print(f"::error file=offline-app/tools/tablet-smoke.py,line={line}::{message}")
            raise
        finally:
            browser.close()
            server.shutdown()
