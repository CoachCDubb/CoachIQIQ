"""Exercise seven independently addressed links against eight bundled offline pages."""
import json
from playwright.sync_api import expect

def bench(pad,tap,event,state,shot):
    pages={i:pad(1024,768) for i in range(1,9)}
    a=pages[1]
    for page in pages.values():
        expect(page.get_by_text('Join game',exact=True)).to_be_visible()
    a.evaluate("""()=>{
        const bridge=webkit.messageHandlers.court,post=bridge.postMessage;
        bridge.postMessage=m=>{
            if(m.op==='send'){sent.push([Number(m.seat),m.value]);return Promise.resolve('')}
            if(m.op==='host')return Promise.resolve(String(Number(m.seat)*100000000+12345678))
            return post(m)
        }
    }""")
    def deliver():
        for _ in range(20):
            count=0
            for n,data in a.evaluate('sent.splice(0)'):
                event(pages[n],'data',data)
                count+=1
            for n,page in pages.items():
                if n==1:continue
                for data in page.evaluate('sent.splice(0)'):
                    event(a,str(n)+'.data',data)
                    count+=1
            if not count:return
        raise AssertionError('Crew messages did not settle')
    faces=a.evaluate("""()=>Array.from({length:6},(_,i)=>{
        const c=document.createElement('canvas');c.width=c.height=64;
        const x=c.getContext('2d');
        function oval(a,b,r,h,color){x.fillStyle=color;x.beginPath();x.ellipse(a,b,r,h,0,0,Math.PI*2);x.fill()}
        const skin=['#85442d','#d09060','#663927','#f0b57e','#b86542','#864225'][i];
        oval(32,32,49,49,'#b1ddf4');oval(32,66,28,18,'#123f76');
        oval(32,44,8,10,skin);oval(32,25,17,17+i,'#29222a');oval(32,31,15,17,skin);
        oval(32,16,15,5+i,'#29222a');
        for(const p of [26,38])oval(p,30,1.6,1.8,'#111');
        oval(32,39,4,1.4,'white');return c.toDataURL()
    })""")
    nums=['00','1','2','3','4','5']
    data=dict(format='CoachIQ matchup 1',team='Emberbay',opponent='Flintvale',day='2027-01-01',roster=nums)
    binding=dict(effort=True,uid='private-id',program='school',fixture='abc',maps=True,faces=dict(zip(nums,faces)),
                 roster=[dict(jersey=n,name=name) for n,name in zip(nums,['J. Hayes','M. Adams','R. Lane','T. Brooks','C. Mills','A. Carter'])])
    # Resume a saved game made before photo refresh was available.
    lead=pad(820,1080)
    expect(lead.get_by_text('Host local game',exact=True)).to_be_visible()
    original=dict(binding)
    del original['faces']
    event(lead,'schedule',json.dumps(dict(binding=original,data=data)))
    tap(lead,'Show join code')
    tap(lead,'Set our starting five')
    for n in nums[:5]:tap(lead.locator('dialog'),'#'+n)
    tap(lead,'Confirm five')
    tap(lead,'Offense')
    tap(lead,'Make');tap(lead,'3 PT');tap(lead.locator('dialog'),'#1')
    game=state(lead)['game']
    assert game['events'][-1]['value']==3 and game['events'][-1]['player']=='1'
    lead.reload()
    expect(lead.get_by_text('Quick Entry',exact=True)).to_be_visible()
    update=dict(binding,game=game['id'],ids=nums)
    event(lead,'schedule',json.dumps(dict(photos=dict(update,fixture='another'))))
    expect(lead.get_by_text('Quick Entry',exact=True)).to_be_visible()
    assert not state(lead)['binding'].get('faces')
    event(lead,'photos',json.dumps(update))
    expect(lead.locator('.floor35 img')).to_have_count(5)
    assert state(lead)['game']==game
    event(lead,'receipt',json.dumps({'id':game['id'],'rev':str(game['rev'])}))
    shot(lead,'Classic')
    tap(lead,'Quick Entry')
    tap(lead,'Emberbay')
    expect(lead.locator('.jerseys img')).to_have_count(5)
    tap(lead,'Classic GameDay')
    lead.reload()
    expect(lead.locator('.floor35 img')).to_have_count(5)
    tap(lead,'Miss');tap(lead,'2 PT');tap(lead,'Team only')
    assert state(lead)['game']['events'][-1]['side']==1
    original_game=state(lead)['game']
    event(lead,'schedule',json.dumps(dict(resume=update)))
    expect(lead.locator('dialog')).to_have_count(0)
    tap(lead,'Game options');tap(lead,'One-iPad test game')
    tap(lead,'Pause and switch')
    expect(lead.locator('main')).to_contain_text('Test game')
    expect(lead.locator('.jerseys img')).to_have_count(6)
    tap(lead,'Make');tap(lead.locator('dialog'),'Emberbay')
    tap(lead,'2 PT');tap(lead.locator('dialog'),'#1')
    assert state(lead)['game']['events'][-1]['value']==2
    assert not state(lead).get('binding')
    tap(lead,'Game options');tap(lead,'Save game file')
    assert 'private-id' not in lead.evaluate('JSON.stringify(report)') and 'paused' not in lead.evaluate('JSON.stringify(report)')
    tap(lead,'Back');lead.reload()
    tap(lead,'Return to Flintvale');tap(lead,'Pause and switch')
    assert state(lead)['game']==original_game
    tap(lead,'Game options');tap(lead,'Score on one iPad');tap(lead,'Move all stats here')
    assert state(lead)['game']['solo'] and state(lead)['game']['events']==original_game['events']
    new=dict(binding=binding|{'fixture':'xyz'},data=data|{'opponent':'Riverbend'},one=True)
    event(lead,'schedule',json.dumps(new))
    tap(lead,'Pause and switch')
    tap(lead,'Turnover');tap(lead.locator('dialog'),'Riverbend');tap(lead.locator('dialog'),'Team only')
    assert state(lead)['game']['events'][0]['side']==1
    event(lead,'schedule',json.dumps(new))
    expect(lead.locator('dialog')).to_have_count(0)
    assert len(state(lead)['game']['events'])==1
    tap(lead,'Set our starting five')
    for n in nums[:5]:tap(lead.locator('dialog'),'#'+n)
    tap(lead,'Confirm five')
    shot(lead,'Entry36')
    tap(lead,'Make')
    shot(lead,'Court36')
    lead.locator('dialog .map35').tap(position={'x':16,'y':30})
    tap(lead.locator('dialog'),'#1')
    assert state(lead)['game']['events'][-1]['spot']
    tap(lead,'And-one · Emberbay')
    tap(lead,'Made');tap(lead,'Save free throws')
    expect(lead.locator('.phase')).to_contain_text('DEFENSE')
    tap(lead,'Free throws');tap(lead,'Missed');tap(lead,'Made');tap(lead,'Save free throws')
    expect(lead.locator('.phase')).to_contain_text('OFFENSE')
    tap(lead,'Map shot')
    tap(lead.locator('dialog'),'#2')
    lead.locator('dialog .map35').tap(position={'x':220,'y':52})
    tap(lead.locator('dialog'),'Make 2 PT')
    tap(lead,'Turnover');tap(lead.locator('dialog'),'Team only')
    tap(lead,'Miss')
    lead.locator('dialog .map35').tap(position={'x':200,'y':200})
    tap(lead.locator('dialog'),'#1')
    lead.reload()
    tap(lead,'Shot chart')
    expect(lead.locator('.shot-areas')).to_contain_text('3 of 3')
    shot(lead,'Chart36')
    lead.locator('[data-shot=who]').select_option(label='Emberbay #1 · M. Adams')
    expect(lead.locator('.shot-areas')).to_contain_text('2 of 2')
    tap(lead,'View player profile →')
    expect(lead.locator('dialog')).to_contain_text('4 points')
    tap(lead,'Close');tap(lead,'Reset filters')
    tap(lead,'Zones')
    assert lead.locator('.shot-map [data-area]').count()>=2
    tap(lead,'Coach');tap(lead,'Game report')
    expect(lead.locator('.report36')).to_contain_text('Emberbay 6')
    shot(lead,'Report36')
    tap(lead,'Close')
    assert len(state(lead)['game']['events'])==9
    print('PASS · court-first shots, and-one, multi-shot trip, chart, profile & report after restart')
    lead.context.close()
    print('PASS · classic layout, resume, safe photo refresh and unchanged game log')
    binding['brief']=dict(focus='Private focus',goals=[dict(label='Get to the line',metric='Points scored',direction='At least',target=50)])
    event(a,'schedule',json.dumps(dict(binding=binding,data=data)))
    tap(a,'8')
    shot(a,'Assignments')
    tap(a,'Show join code')
    for n in range(2,9):
        page=pages[n]
        tap(page,'Join game')
        page.get_by_label('Game code').fill(str(n*100000000+12345678))
        tap(page,'Join')
        event(page,'connected')
        event(a,str(n)+'.connected')
    deliver()
    expect(a.locator('header')).to_contain_text('Synced · 8 iPads')
    tap(a,'Game options');tap(a,'iPads & assignments')
    a.get_by_label('Allow photos on iPad 5').check()
    a.locator('dialog summary').tap()
    a.get_by_label('Turnovers',exact=True).select_option('7')
    tap(a,'Save assignments');deliver()
    expect(pages[5].get_by_text('Set our starting five',exact=True)).to_be_visible()
    expect(pages[2].locator('.jerseys img')).to_have_count(0)
    expect(pages[7].get_by_text('Turnovers',exact=True)).to_be_visible()
    tap(pages[5],'Set our starting five')
    expect(pages[5].locator('dialog .jerseys img')).to_have_count(6)
    for n in nums[:5]:tap(pages[5].locator('dialog'),'#'+n)
    shot(pages[5],'Substitutions')
    tap(pages[5],'Confirm five');deliver()
    tap(a,'Offense');deliver()
    tap(a,'Make');tap(a,'2 PT');tap(a.locator('dialog'),'#1');deliver()
    pages[4].get_by_role('button',name='Map last shot').tap()
    pages[4].locator('.map35').tap(position={'x':180,'y':100})
    tap(pages[4],'Save location');deliver()
    tap(pages[3],'#2');tap(pages[3],'Assists')
    tap(pages[6],'Personal fouls');deliver()
    event(a,'2.lost');event(pages[2],'lost')
    tap(pages[2],'Defensive rebounds')
    tap(pages[7],'Make FT');deliver()
    assert len(state(pages[2])['pending'])==1
    expect(a.get_by_text('Next period',exact=True)).to_be_disabled()
    event(pages[2],'connected');event(a,'2.connected');deliver()
    g=state(a)['game']
    assert len(g['events'])==6 and g['events'][1]['spot'] and g['events'][1]['mapSeat']==4
    event(a,'receipt',json.dumps({'id':g['id'],'rev':str(g['rev'])}))
    shot(a,'Lead');shot(pages[5],'Helper')
    tap(a,'Coach');shot(a,'Board')
    a.get_by_text('Game plan · Private focus').tap()
    expect(a.locator('main')).to_contain_text('Now 3')
    tap(pages[4],'Shot chart')
    expect(pages[4].locator('.shot-areas')).to_contain_text('1 of 1')
    tap(pages[4],'Entry')
    for n in range(2,9):
        copy=state(pages[n])
        assert copy['game']==g and 'Private focus' not in json.dumps(copy) and 'private-id' not in json.dumps(copy) and 'data:image' not in json.dumps(copy)
        tap(pages[n],'Ready for final');deliver()
        if n<8:expect(a.get_by_text('Finish game',exact=True)).to_have_count(0)
    expect(a.get_by_text('Finish game',exact=True)).to_be_visible()
    tap(pages[2],'Ready · Resume entry');deliver()
    expect(a.get_by_text('Finish game',exact=True)).to_have_count(0)
    tap(a,'Game options');tap(a,'iPads & assignments');tap(a,'Remove iPad 5')
    tap(a,'Save assignments');tap(a,'I checked the log');deliver()
    expect(pages[5].locator('main')).to_contain_text('removed this iPad')
    assert 5 not in state(a)['game']['crew']['seats']
    for page in pages.values():page.context.close()
    print('PASS · 8 offline pages · assignments · scoped photos · mapped shot · reconnect · final gate · removal')
