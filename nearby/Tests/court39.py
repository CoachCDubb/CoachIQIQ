"""Offline game home, imports, identity and report redaction."""
import json
from playwright.sync_api import expect

def rehearse(pad,tap,event,state,shot):
    a=pad(820,1080)
    a.set_default_timeout(12000)
    expect(a.get_by_text('Start or resume game',exact=True)).to_be_visible()
    shot(a,'Start39')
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
    event(a,'schedule',json.dumps(dict(one=True,binding=binding,data=data)))
    tap(a,'Upload opponent roster')
    a.locator('dialog input[type=file]').set_input_files(dict(name='Flintvale.csv',mimeType='text/csv',buffer=b'Jersey,Player name\n00,T. Clarke\n7,B. Hale\n17,S. Taylor'))
    expect(a.locator('.preview39')).to_contain_text('T. Clarke',timeout=18000)
    shot(a,'Upload39')
    tap(a,'Use this roster')
    expect(a.locator('dialog[open]')).to_have_count(0)
    assert state(a)['game']['visitors']==['00','7','17']
    assert 'Clarke' not in json.dumps(state(a)['game'])
    tap(a,'Set our starting five')
    for n in nums[:5]:tap(a.locator('dialog[open]'),'#'+n)
    tap(a,'Confirm five')
    tap(a,'Offense')
    def result(label,value,n):
        tap(a,label);tap(a.locator('dialog[open]'),value)
        tap(a.locator('dialog[open]'),'#'+n)
    result('Make','3 PT','1')
    result('Miss','2 PT','00')
    expect(a.locator('.rebound39 img')).to_have_count(5)
    expect(a.locator('.rebound39').first).to_contain_text('J. Hayes')
    expect(a.locator('.rebound-panel')).to_contain_text('T. Clarke')
    shot(a,'Rebounds39')
    tap(a,'Rebound #00')
    result('Make','2 PT','4')
    result('Make','2 PT','7')
    tap(a,'My games');shot(a,'Resume39')
    tap(a.locator('dialog[open]'),'Resume game')
    a.reload()
    tap(a,'Box score')
    expect(a.locator('main')).to_contain_text('B. Hale')
    tap(a,'Game report')
    expect(a.locator('.report39')).to_contain_text('Emberbay 5')
    expect(a.locator('.report39')).to_contain_text('Flintvale 2')
    expect(a.locator('.report39')).to_contain_text('J. Hayes')
    shot(a,'Report39')
    tap(a,'Share PDF')
    assert 'Clarke' not in a.evaluate('JSON.stringify(report)') and 'J. Hayes' not in a.evaluate('JSON.stringify(report)')
    a.get_by_label('Include names in PDF').check();tap(a,'Share PDF')
    assert 'Clarke' in a.evaluate('JSON.stringify(report)')
    tap(a,'Close')
    tap(a,'Resume game')
    assert len(state(a)['game']['events'])==6
    tap(a,'Fast shots')
    a.reload()
    expect(a.get_by_role('button',name='Make 3 PT',exact=True)).to_be_visible()
    tap(a,'Make 3 PT')
    tap(a.locator('dialog[open]'),'#00')
    expect(a.locator('.last40')).to_contain_text('J. Hayes')
    shot(a,'Fast40')
    tap(a,'+ Assist')
    tap(a.locator('dialog[open]'),'#1')
    tap(a,'Miss 2 PT')
    tap(a.locator('dialog[open]'),'#7')
    tap(a,'Rebound #1')
    tap(a,'Timeout view')
    expect(a.locator('.breakScore strong')).to_have_text(['8','2'])
    expect(a.locator('.compare40>div').first.locator('b')).to_have_text(['3 of 3','1 of 3'])
    tap(a.locator('.timeout40'),'Period 1 only')
    tap(a.locator('.timeout40'),'Rebounds')
    current=state(a)['game']
    event(a,'receipt',json.dumps(dict(id=current['id'],rev=str(current['rev']))))
    expect(a.locator('.metrics40 [aria-pressed=true]')).to_have_text('Rebounds')
    expect(a.locator('.scope40 [aria-pressed=true]')).to_have_text('Period 1 only')
    shot(a,'Timeout40')
    tap(a,'Close')
    tap(a,'Fast shots')
    expect(a.get_by_role('button',name='Make',exact=True)).to_be_visible()
    tap(a,'Coach')
    shot(a,'Board40')
    assert len(state(a)['game']['events'])==10
    a.context.close()
    print('PASS · offline opponent import, same-number players, rebound photos, resume and private PDF payload')
