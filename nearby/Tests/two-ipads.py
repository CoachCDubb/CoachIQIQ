"""Exercise the shipped bundled page in isolated offline contexts.
Only the native file/transport bridge is substituted. Radios require iPads."""
import json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html=(Path(__file__).resolve().parents[1]/'App/Court.html').read_text()
out=os.getenv('COURT_SHOTS')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox'])
    errors=[]
    def pad(w,h):
        page=browser.new_context(offline=True,has_touch=True,viewport={'width':w,'height':h}).new_page()
        page.set_default_timeout(4000)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.add_init_script("""window.sent=[];window.webkit={messageHandlers:{court:{postMessage:async({op,value})=>{
          if(op==='load'&&localStorage.locked)throw Error('protected');
          if(op==='load')return localStorage.station||'';
          if(op==='recovery')return localStorage.mirror||'';
          if(op==='save'){
            if(window.diskFull)throw Error('full');
            localStorage.station=value;
            if(window.mirrorFull)return 'single';
            localStorage.mirror=value;
          }
          if(op==='reconnect'){window.retries=(window.retries||0)+1;return 'retrying';}
          if(op==='host')return '123456789';
          if(op==='send')sent.push(value);
          if(op==='report')window.report=JSON.parse(value);
          if(op==='export')window.report=JSON.parse(value);
          return '';
        }}}}""")
        url='http://localhost/Court.html'
        page.route(url,lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=html))
        page.goto(url)
        return page
    a,b=pad(1024,768),pad(768,1024)
    def tap(p,name):
        p.get_by_role('button',name=name,exact=True).tap()
    def shot(page,name):
        if out:page.screenshot(path=Path(out)/(name+'.png'),full_page=True)
    def event(page,t,value=''):
        page.evaluate('a=>window.receive(...a)',[t,value])
    def deliver():
        for _ in range(15):
            count=0
            for left,right in [(a,b),(b,a)]:
                for data in left.evaluate('sent.splice(0)'):
                    event(right,'data',data)
                    count+=1
            if not count:return
        raise AssertionError('Messages did not settle')
    def state(page):
        return page.evaluate('JSON.parse(localStorage.station)')
    expect(a.get_by_text('Join game',exact=True)).to_be_visible()
    shot(a,'Start')
    tap(a,'Host local game')
    file={'format':'CoachIQ matchup 1','team':'Emberbay','opponent':'Flintvale','day':'2027-01-01','roster':['00']+list(map(str,range(1,20)))}
    a.locator('input[type=file]').set_input_files({'name':'game.json','mimeType':'application/json','buffer':json.dumps(file).encode()})
    expect(a.get_by_label('Our team')).to_have_value('Emberbay')
    tap(a,'Start game')
    # Repeat the start via the school schedule and ensure account metadata
    # never crosses the device link or leaves via the game share sheet.
    a.evaluate('localStorage.clear()')
    a.reload()
    expect(a.get_by_text('Join game',exact=True)).to_be_visible()
    event(a,'schedule',json.dumps({'data':file,'binding':{'uid':'private-id','program':'school','fixture':'abc','roster':[]}}))
    tap(a,'Show join code')
    tap(a,'Quick Entry')
    expect(a.get_by_text('Saved on this iPad · Waiting for school sync')).to_be_visible()
    tap(b,'Join game')
    b.get_by_label('Game code').fill('123456789')
    tap(b,'Join')
    event(b,'connected');event(a,'connected');deliver()
    tap(a,'Set our starting five')
    for n in ['00','1','2','3','4']:tap(a.locator('dialog'),'#'+n)
    tap(a,'Confirm five');deliver()
    expect(b.get_by_text('Defensive rebounds',exact=True)).to_be_visible()
    expect(b.get_by_text('Make 2 PT',exact=True)).to_have_count(0)
    assert a.evaluate("document.querySelector('.status .notice').getBoundingClientRect().top>=document.querySelector('.score').getBoundingClientRect().bottom")
    shot(a,'Lead');shot(b,'Manager')
    for page in [a,b]:event(page,'lost')
    tap(b,'#1');tap(b,'Defensive rebounds')
    a.evaluate('window.diskFull=true')
    tap(a,'#00');tap(a,'Make 3 PT')
    expect(a.locator('main')).to_contain_text('Could not save this change')
    assert len(state(a)['game']['events'])==1
    a.evaluate('window.diskFull=false')
    tap(a,'#00');tap(a,'Make 3 PT')
    assert len(state(b)['pending'])==1
    before=state(b)
    b.evaluate("localStorage.station='damaged'")
    b.reload()
    expect(b.get_by_text('Check the saved game')).to_be_visible()
    expect(b.get_by_text('Host local game')).to_have_count(0)
    shot(b,'Recovery')
    tap(b,'Use recovery copy')
    tap(b,'Restore game')
    expect(b.get_by_text('Reconnect to lead',exact=True)).to_be_visible()
    event(b,'connected');event(a,'connected')
    assert before==state(b)
    # Commit the rebound, then lose the response and redeliver the request.
    for data in a.evaluate('sent.splice(0)'):event(b,'data',data)
    for data in b.evaluate('sent.splice(0)'):event(a,'data',data)
    a.evaluate('sent.splice(0)')
    tap(b,'Sync details')
    expect(b.locator('dialog')).to_contain_text('1 waiting')
    shot(b,'Sync')
    tap(b,'Back to game')
    event(b,'wake')
    automatic=[json.loads(x) for x in b.evaluate('sent.splice(0)')]
    assert any(x['type']=='play' and x['request']==before['pending'][0] for x in automatic)
    # Retry while still connected, losing that response as well. The original
    # ID must survive both a manual retry and reconnection.
    tap(b,'Retry waiting plays')
    retry=b.evaluate('sent.splice(0)')
    assert any(json.loads(x)['type']=='play' for x in retry)
    for data in retry:event(a,'data',data)
    a.evaluate('sent.splice(0)')
    for page in [a,b]:event(page,'lost')
    event(b,'connected');event(a,'connected');deliver()
    assert state(a)['game']==state(b)['game']
    assert len(state(a)['game']['events'])==3 and not state(b)['pending']
    for j in range(6):
        tap(a,'Make 2 PT' if j%2 else 'Miss 2 PT')
        tap(a,'Flintvale');tap(a,'Miss 3 PT' if j%2 else 'Make 2 PT');tap(a,'Emberbay')
        tap(b,'Defensive rebounds' if j%2 else 'Offensive rebounds')
        deliver()
    tap(a,'Coach')
    expect(a.locator('.five-row')).to_contain_text('#00')
    tap(a,'Rebounding')
    expect(a.locator('.five-row')).to_contain_text('Won 7 of 7')
    tap(a,'Entry')
    tap(b,'#00')
    a.get_by_role('button',name='Change five').click()
    for n in ['00','5']:tap(a.locator('dialog'),'#'+n)
    tap(a,'Confirm five');deliver()
    expect(b.get_by_text('Defensive rebounds',exact=True)).to_be_disabled()
    expect(b.locator('main')).to_contain_text('lead changed the lineup')
    shot(b,'Lineup-change')
    tap(b,'Team only')
    expect(b.get_by_text('Defensive rebounds',exact=True)).to_be_enabled()
    tap(a,'Other jersey')
    a.get_by_label('Player',exact=True).fill('00')
    tap(a,'Select');tap(a,'Make 2 PT')
    expect(a.locator('dialog')).to_contain_text('Outside the recorded five')
    tap(a,'Cancel');tap(a,'Team only')
    for j in range(6):
        tap(a,'Miss 3 PT' if j%3 else 'Make 3 PT')
        tap(a,'Flintvale');tap(a,'Make 3 PT' if j%2 else 'Miss 3 PT');tap(a,'Emberbay')
        tap(b,'Flintvale' if j%3 else 'Emberbay')
        tap(b,'Defensive rebounds' if j%2 else 'Offensive rebounds')
        deliver()
    tap(a,'Coach')
    for metric in ['Best offense','Best defense','Scoring margin','Rebounding']:
        tap(a,metric)
        expect(a.locator('.five-row')).to_have_count(2)
    shot(a,'Best-five')
    for p in [a,b]:
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    tap(a,'Next period')
    a.locator('dialog summary').tap()
    a.get_by_label('Emberbay points').fill('15')
    a.get_by_label('Flintvale points').fill('13')
    expect(a.get_by_text('Start period 2',exact=True)).to_be_disabled()
    expect(a.locator('.paper')).to_contain_text('Book 13 / CoachSense 15')
    shot(a,'Paper')
    a.get_by_label('Flintvale points').fill('15')
    tap(a,'Start period 2');deliver()
    expect(a.locator('.break-card tr').nth(1)).to_have_text('Points00')
    a.get_by_text('Period and game totals',exact=True).tap()
    tap(a,'Whole game')
    expect(a.locator('.break-card tr').nth(1)).to_have_text('Points1515')
    tap(a,'Play log')
    # Correct a first-period basket after the original player left the floor.
    line=a.locator('.log').filter(has_text='P1 · Us · #00 · Made 3 PT')
    tap(line,'Correct')
    expect(a.locator('.credit-choices')).to_contain_text('#00')
    expect(a.locator('.credit-choices')).not_to_contain_text('#5')
    a.get_by_label('Corrected jersey').fill('5')
    expect(a.locator('.credit-caution')).to_be_visible()
    tap(a.locator('.credit-choices'),'#3')
    expect(a.locator('.credit-caution')).not_to_be_visible()
    a.get_by_label('Shot value').select_option('2')
    expect(a.locator('.repair-preview')).to_contain_text('14 – 15')
    if out:a.screenshot(path=Path(out)/'Correction.png')
    tap(a,'Save correction');deliver()
    assert state(a)['game']==state(b)['game']
    fixed=state(a)['game']['events'][1]
    assert (fixed['time'],fixed['period'],fixed['value'],fixed['player'])==(2,1,2,'3')
    assert fixed['edits'][0]['player']=='00'
    tap(a,'Box score')
    expect(a.locator('.period-grid')).to_contain_text('Emberbay · 14')
    expect(a.locator('.scroll-box').first).to_contain_text('No jersey')
    shot(a,'Box-score')
    tap(a,'Find missing jerseys')
    expect(a.locator('.log')).not_to_have_count(0)
    assert all('#' not in line for line in a.locator('.log strong').all_text_contents())
    tap(a,'Corrections')
    expect(a.locator('.log')).to_have_count(1)
    tap(a,'Entry')
    tap(b,'Ready for final');deliver()
    tap(b,'Ready · Resume entry');deliver()
    expect(a.get_by_role('button',name='Finish game',exact=True)).to_have_count(0)
    tap(b,'Ready for final');deliver()
    tap(a,'Finish game')
    expect(a.locator('dialog')).to_contain_text('P1 14')
    a.locator('.paper summary').tap()
    a.get_by_label('Emberbay points').fill('15')
    expect(a.get_by_text('Save final',exact=True)).to_be_disabled()
    a.get_by_label('Flintvale points').fill('15')
    expect(a.get_by_text('Save final',exact=True)).to_be_disabled()
    a.get_by_label('Emberbay points').fill('14')
    expect(a.locator('.paper')).to_contain_text('Both scores match')
    shot(a,'Final-review')
    tap(a,'Save final');deliver()
    assert state(a)['game']==state(b)['game'] and state(a)['game']['final']
    tap(a,'Save game file')
    assert a.evaluate('report.game.final') and 'private-id' not in a.evaluate('JSON.stringify(report)')
    assert 'private-id' not in json.dumps(state(b))
    g=state(a)['game']
    def receipt(game,rev):
        event(a,'receipt',json.dumps({'id':game,'rev':str(rev)}))
    receipt('wrong',g['rev'])
    receipt(g['id'],g['rev']-1)
    expect(a.get_by_text('Final saved to school')).to_have_count(0)
    tap(a,'Game options')
    expect(a.get_by_text('Leave and clear this iPad')).to_have_count(0)
    tap(a,'Back')
    receipt(g['id'],g['rev'])
    expect(a.get_by_text('Final saved to school')).to_be_visible()
    a.reload()
    expect(a.get_by_text('Final saved to school')).to_be_visible()
    a.evaluate("localStorage.locked='true'")
    a.reload()
    expect(a.get_by_text('Retry saved game')).to_be_visible()
    expect(a.get_by_text('Use recovery copy')).to_have_count(0)
    a.evaluate("localStorage.removeItem('locked')")
    event(a,'wake')
    expect(a.get_by_text('Final saved to school')).to_be_visible()
    # Missing both copies must not offer an empty game over a damaged file.
    b.evaluate("localStorage.station='bad';localStorage.mirror='bad'")
    b.reload()
    expect(b.get_by_text('Retry saved game')).to_be_visible()
    expect(b.get_by_text('Host local game')).to_have_count(0)
    expect(b.get_by_text('Use recovery copy')).to_have_count(0)
    from overtime import overtime
    overtime(a,b,deliver,event,state,shot)
    # The final is archived on cold start. Explicitly reopen hosting before
    # simulating the approved native connection for the final receipt.
    tap(a,'Resume hosting')
    tap(b,'Game options');tap(b,'Pair again')
    b.get_by_label('Game code').fill('123456789');tap(b,'Join')
    # Expired link status cannot continue to claim that both iPads agree.
    event(b,'connected');event(a,'connected');deliver()
    expect(a.locator('header')).to_contain_text('Synced')
    a.evaluate('''()=>{const now=Date.now();Date.now=()=>now+25000;}''')
    event(a,'wake')
    expect(a.locator('header')).to_contain_text('iPads disconnected')
    assert a.evaluate('retries')==1
    event(b,'connected');event(a,'connected');deliver()
    expect(a.locator('header')).to_contain_text('Synced')
    assert state(a)['game']==state(b)['game']
    from gameday35 import gameday
    gameday(a,b,tap,event,deliver,state,shot)
    from bench35 import bench
    bench(pad,tap,event,state,shot)
    from board37 import courtside
    courtside(pad,tap,event,state,shot)
    from court39 import rehearse
    rehearse(pad,tap,event,state,shot)
    assert not errors,errors
    print('PASS · 2 offline pages · 20 jerseys · dropped acknowledgment · restart · duplicate protection · final')
    from check44 import basketball
    basketball(pad(768,1024),tap,shot)
    assert not errors,errors
    browser.close()
