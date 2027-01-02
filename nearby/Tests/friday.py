"""Exercise the shipped bundled page in isolated offline contexts.
Only the native file/transport bridge is substituted. Radios require iPads."""
import json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html=(Path(__file__).resolve().parents[1]/'App/Football.html').read_text()
out=os.getenv('FIELD_SHOTS')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox'])
    errors=[]
    def pad(w,h):
        page=browser.new_context(offline=True,has_touch=True,viewport={'width':w,'height':h}).new_page()
        page.set_default_timeout(4000)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.add_init_script("""window.sent=[];window.webkit={messageHandlers:{court:{postMessage:async({op,value,seat})=>{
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
          if(op==="send"){if(seat&&String(JSON.parse(value).seat)!==seat)throw Error("seat");sent.push(value);}
          if(op==='export')window.report=JSON.parse(value);
          return '';
        }}}}""")
        url='http://localhost/Football.html'
        page.route(url,lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=html))
        page.goto(url)
        return page
    a,b=pad(1024,768),pad(768,1024)
    def read(p):return p.evaluate('JSON.parse(localStorage.station)')
    def emit(p,t,v=''):
        if p==a and t not in ('wake','fieldStart'):t='2.'+t
        p.evaluate('([t,v])=>window.receive(t,v)',[t,v])
    def relay():
        for i in range(14):
            sent=False
            for x,y in ((b,a),(a,b)):
                for msg in x.evaluate('sent.splice(0)'):
                    sent=True
                    emit(y,'data',msg)
            if not sent:return
        raise AssertionError('Transport did not settle')
    def g(p,t):
        if t in ('Run','Complete','Incomplete','Sack'):p.tap('.detail46 summary')
        p.tap('[data-g="'+t+'"]')
    def do(p,t):p.tap('[data-do="'+t+'"]')
    def shot(p,name):
        if out:p.screenshot(path=str(Path(out)/(name+'.png')))
    def save(p):
        p.tap('.gd-sheet form button.gd-main')
        expect(p.locator('.gd-sheet')).to_have_count(0)
    def play(p,t,selector=None):
        g(p,t)
        if selector:p.tap('.gd-sheet '+selector)
        save(p)
        relay()
        assert read(a)['book']==read(b)['book']
    def connect():
        emit(a,'approve','432123')
        emit(b,'compare','432123')
        do(a,'match')
        emit(a,'connected')
        emit(b,'connected')
        relay()
    a.fill('[name=team]','Emberbay')
    a.fill('[name=opponent]','Silver Bay')
    shot(a,'Setup')
    a.tap('#new button')
    g(a,'close45')
    do(a,'host')
    b.fill('[name=pin]','123456789')
    b.tap('#join button')
    connect()
    do(a,'return45')
    g(a,'Start')
    expect(a.locator('[name=crew1]')).to_be_visible()
    a.select_option('[name=crew1]','assistant')
    save(a)
    relay()
    assert read(a)['book']==read(b)['book']
    play(a,'Kickoff')
    play(a,'Run','[data-end="30"]')
    play(a,'Complete','[data-move=TD]')
    play(a,'PAT good')
    play(a,'Kickoff')
    shot(b,'Defense')
    # Lose confirmation after the lead committed, then restart the assistant.
    g(b,'Run')
    b.tap('[data-end="30"]')
    save(b)
    for msg in b.evaluate('sent.splice(0)'):emit(a,'data',msg)
    a.evaluate('sent=[]')
    assert read(b)['pending']
    emit(a,'lost')
    b.reload()
    g(b,'close')
    b.fill('[name=pin]','123456789')
    b.tap('#join button')
    g(a,'close')
    connect()
    do(a,'open')
    assert not read(b)['pending']
    assert len(read(a)['book']['log'])==7
    # Simultaneous recording on different devices. Only the lead entry survives.
    g(b,'Incomplete')
    save(b)
    b.evaluate('sent=[]')
    g(a,'Incomplete')
    save(a)
    relay()
    assert read(b)['pending']
    g(b,'close')
    do(b,'resolve')
    do(b,'open')
    play(b,'Punt')
    play(a,'Period')
    play(a,'Interception','[data-at="20"]')
    play(b,'Complete','[data-move=TD]')
    play(a,'PAT good')
    play(a,'Period')
    g(a,'half')
    expect(a.locator('.gi-half')).to_contain_text('Halftime report')
    shot(a,'Half')
    g(a,'Track')
    play(a,'Kickoff')
    play(b,'Sack','[data-end="20"]')
    play(b,'Punt')
    play(a,'Run','[data-end="35"]')
    play(a,'Period')
    play(a,'Field goal')
    play(a,'Kickoff')
    play(b,'Fumble lost')
    # A silent transport after sleep should retain the approved room, never finalize stale data.
    a.evaluate('window.realNow=Date.now; Date.now=()=>realNow()+25000')
    emit(a,'wake')
    assert a.evaluate('retries')==1 and read(a)['shared']
    g(a,'finish')
    a.tap('.gd-sheet form button.gd-main')
    expect(a.locator('.gd-sheet [role=alert]')).to_contain_text('Open Devices')
    g(a,'cancel')
    assert not read(a)['book']['final']
    a.evaluate('Date.now=realNow')
    for page in [a,b]:
        page.evaluate('sent=[]')
        emit(page,'connected')
    relay()
    play(a,'finish')
    for p in [a,b]:
        expect(p.locator('.gd-board')).to_contain_text('FINAL')
        assert p.locator('.gd-score strong').all_text_contents()==['10','7']
        g(p,'close')
        do(p,'export')
        assert p.evaluate('report.book.final')
    # An unreadable primary must not offer a stale mirror while protected.
    a.evaluate("localStorage.locked='yes'")
    a.reload()
    expect(a.locator('[data-do=retry]')).to_be_visible()
    expect(a.locator('[data-do=restore]')).to_have_count(0)
    a.evaluate("delete localStorage.locked")
    emit(a,'wake')
    expect(a.locator('.gd-board')).to_contain_text('FINAL')
    a.evaluate("localStorage.station='bad'")
    a.reload()
    do(a,'restore')
    expect(a.locator('.gd-board')).to_contain_text('FINAL')
    assert read(a)['book']==read(b)['book']
    assert not errors,errors
    print('FRIDAY NIGHT · both offline pages agree 10–7 after restart, collision, lost receipt and recovery')
    # Separate solo rehearsal uses the shipped offline interface and a fictional roster.
    c=pad(889,1090)
    c.set_default_timeout(15000)
    c.fill('[name=team]','Stonebrook')
    c.fill('[name=opponent]','Harbor Point')
    c.tap('.fb41-list summary')
    c.locator('[data-roster41]').set_input_files(dict(name='Stonebrook.csv',mimeType='text/csv',buffer=b'Jersey,Name\n7,J. Hill\n21,L. Dean\n88,M. Rivers'))
    expect(c.locator('.fb41-list [role=alert]')).to_contain_text('3 players found')
    c.tap('#new button')
    g(c,'Start')
    c.uncheck('[name=kick]')
    c.fill('[name=yard]','47')
    save(c)
    g(c,'fast41')
    expect(c.locator('[data-g=quickRun]')).to_be_disabled()
    c.tap('[data-half=opp]')
    c.fill('[name=yard]','41')
    expect(c.locator('.gd-outcome')).to_contain_text('+12 yd')
    expect(c.locator('[data-g=quickSack]')).to_be_disabled()
    shot(c,'QuickSpot')
    g(c,'quickComplete')
    expect(c.locator('.gd-score')).to_contain_text('Opp 41')
    c.tap('.gd-queue41')
    c.select_option('[aria-label="Quarterback roster"]','7')
    c.select_option('[aria-label="Receiver roster"]','88')
    save(c)
    g(c,'respot')
    c.fill('[name=yard]','39')
    save(c)
    assert read(c)['book']['log'][-1]['yards']==14
    g(c,'Run')
    c.tap('[data-end="66"]')
    c.fill('[name=runner]','21')
    save(c)
    g(c,'Complete')
    c.tap('[data-move=TD]')
    c.locator('.gd-credit-line').filter(has_text='Quarterback').get_by_text('Last · #7 J. Hill').tap()
    c.locator('.gd-credit-line').filter(has_text='Receiver').get_by_text('Last · #88 M. Rivers').tap()
    save(c)
    g(c,'PAT good')
    save(c)
    g(c,'Kickoff')
    save(c)
    g(c,'Period')
    save(c)
    g(c,'fast41')
    c.fill('[name=yard]','20')
    g(c,'quickSack')
    c.tap('.gd-queue41')
    c.fill('[name=sack]','21')
    save(c)
    shot(c,'Live')
    g(c,'Players')
    expect(c.locator('.gd-stars41')).to_contain_text('48 yd')
    expect(c.locator('.gd-stars41')).to_contain_text('J. Hill')
    shot(c,'Players')
    g(c,'period41-2')
    expect(c.locator('.gd-stars41')).not_to_contain_text('J. Hill')
    expect(c.locator('.gd-stars41')).to_contain_text('L. Dean')
    g(c,'period41-0')
    c.reload()
    g(c,'Players')
    expect(c.locator('.gd-stars41')).to_contain_text('M. Rivers')
    g(c,'close')
    do(c,'export')
    assert 'J. Hill' not in c.evaluate('JSON.stringify(report)')
    assert 'M. Rivers' not in json.dumps(read(c)['book'])
    assert not errors,errors
    print('PASS · local CSV, midfield, saved spot correction, named credits, sack, quarter filters, reopen and export privacy')
    from crew42 import exercise
    exercise(pad, read, shot)
    assert not errors,errors
    # A stale mirror must never replace a committed primary.
    c.evaluate("localStorage.mirror='bad'; window.mirrorFull=true")
    c.reload()
    g(c, 'close')
    assert c.evaluate('localStorage.station===localStorage.mirror')
    c.evaluate('window.mirrorFull=true')
    c.tap('#names button')
    expect(c.locator('[data-do=mirror]')).to_be_visible()
    c.evaluate('window.mirrorFull=false')
    do(c, 'mirror')
    expect(c.locator('[data-do=mirror]')).to_have_count(0)
    assert c.evaluate('localStorage.station===localStorage.mirror')
    assert not errors,errors
    # Real bundled entry, bridge stubs only. A wrong receipt must never
    # authorize clearing a local final, even after a process restart.
    d=pad(834,1112)
    d.set_default_timeout(15000)
    binding=dict(uid='coach43',program='school43',fixture='week1',team='Varsity',opponent='Summit Ridge',day='2027-09-03',site='Away',time='')
    roster=[dict(name='J. Lake',number='7',id='d'*36)]
    library=[dict(name='Inside zone',unit='Offense',version=1,set='Spread',code='Z',personnel='11',id='zone',folder='',concept='Zone')]
    emit(d,'fieldStart',json.dumps(dict(binding=binding,players=roster,library=library)))
    g(d,'Start')
    d.uncheck('[name=kick]')
    save(d)
    g(d,'Run')
    d.tap('[data-move=TD]')
    d.fill('[name=runner]','7')
    d.select_option('[name=gaPlay]','zone')
    save(d)
    g(d,'PAT good')
    save(d)
    g(d,'finish')
    save(d)
    d.reload()
    expect(d.locator('.gd-board')).to_contain_text('FINAL')
    g(d,'close')
    result=read(d)
    assert result['book']['log'][1]['credit']['runner']=='7@'+'d'*36
    assert result['calls'][result['book']['log'][1]['call']]['name']=='Inside zone'
    receipt=dict(binding,game=result['book']['id'])
    emit(d,'fieldReceipt',json.dumps(dict(receipt,fixture='week2')))
    expect(d.locator('[data-do=remove]')).to_have_count(0)
    do(d,'export')
    assert not set(d.evaluate('Object.keys(report)')).intersection({'binding','library','players','calls'})
    shot(d,'Waiting')
    emit(d,'fieldReceipt',json.dumps(receipt))
    expect(d.locator('#field')).to_contain_text('Final saved to school')
    expect(d.locator('[data-do=remove]')).to_be_visible()
    assert read(d)['published']
    shot(d,'School')
    assert not errors,errors
    print('PASS · school kickoff, player identity, playbook, final, restart, export privacy and scoped receipt')
    upcoming=dict(binding,fixture='week2',opponent='North Bay',day='2027-09-10')
    emit(d,'fieldStart',json.dumps(dict(binding=upcoming,players=roster,library=library)))
    assert read(d)['binding']==binding
    do(d,'nextGame')
    assert read(d)['binding']==upcoming and not read(d)['book']['log']
    emit(d,'fieldReceipt',json.dumps(receipt))
    assert not read(d)['published']
    assert not errors,errors
    from check44 import football
    football(pad(834,1112),shot)
    assert not errors,errors
    from staff45 import pilot
    pilot(pad,shot)
    assert not errors,errors

    # Shared crew, one lead for spotting and one jersey-only helper.
    a,b=pad(1024,768),pad(768,1024)
    for page in (a,b):page.set_default_timeout(15000)
    binding=dict(uid='coach46',program='school46',fixture='week1',team='Pine Harbor',opponent='Lake Union',day='2027-09-03',site='Away',time='')
    roster=[dict(name=n,number=k,id=str(i+1)*36) for i,(k,n) in enumerate([('12','J. Hayes'),('4','D. Brooks'),('8','A. Vega'),('11','M. King'),('85','C. Stone'),('2','T. Reed'),('52','B. Shaw'),('31','I. Bell'),('7','R. Cole')])]
    jpeg=a.evaluate("document.createElement('canvas').toDataURL('image/jpeg')")
    photos={roster[1]['id']:jpeg}
    emit(a,'fieldStart',json.dumps(dict(binding=binding,players=roster,library=[],photos=photos)))
    g(a,'close45')
    do(a,'host')
    b.fill('[name=pin]','123456789')
    b.tap('#join button')
    connect()
    do(a,'return45')
    g(a,'Start')
    a.uncheck('[name=kick]')
    a.select_option('[name=creditSeat]','assistant')
    save(a);relay()
    g(a,'qb46')
    a.tap('.qb46 [data-pick^="12@"]')
    a.tap('[data-fast=Run]')
    a.tap('.who46 [data-pick^="4@"]')
    expect(a.locator('.who46 img')).to_be_visible()
    assert 'D. Brooks' not in json.dumps(read(b))
    shot(a,'Guided')
    def spot(f):
        el=a.locator('[data-spot]')
        el.tap(position=dict(x=el.bounding_box()['width']*f,y=75))
        a.wait_for_timeout(500)
        relay()
    spot(.45)
    assert read(a)['book']['log'][1]['credit']['runner'].startswith('4@')
    a.tap('[data-fast=Complete]')
    shot(a,'Pass')
    spot(.75)
    shot(b,'Helper')
    assert not errors,errors
    assert 'data:image' not in json.dumps(read(a))
    b.tap('[data-digit="8"]')
    a.tap('[data-fast=Run]')
    spot(.65)
    assert b.input_value('[data-queue] input')=='8'
    b.tap('[data-queue] .gd-main')
    relay()
    assert read(a)['book']==read(b)['book']
    assert read(a)['book']['log'][2]['credit']['target']=='8@'+roster[2]['id']
    assert not errors,errors
    shot(a,'Lead')
    print('PASS · nearby player credit')
