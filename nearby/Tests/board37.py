"""Exercise the actual bundled Coach screen through background receipts and gestures."""
import json
from playwright.sync_api import expect

def courtside(pad,tap,event,state,shot):
    a=pad(820,1080)
    expect(a.get_by_text('Join game',exact=True)).to_be_visible()
    nums=['00','1','2','3','4']
    binding=dict(uid='coach',program='demo',fixture='fixture',maps=True,effort=True,coaching=True,
                 roster=[dict(jersey=n,name='Player '+n) for n in nums],
                 brief=dict(focus='Sprint back',goals=[dict(label='First three steps',metric='Execution %',direction='At least',target=80)]),
                 finals=[dict(day='2027-01-01',opponent='West',us=71,them=58)])
    data=dict(format='CoachIQ matchup 1',team='Emberbay',opponent='Flintvale',day='2027-01-05',roster=nums)
    event(a,'schedule',json.dumps(dict(one=True,binding=binding,data=data)))
    tap(a,'Offense');tap(a,'Tag possession');tap(a,'Transition');tap(a,'Pick & roll');tap(a,'Save tags')
    tap(a,'Make')
    def drag(target):
        tile=a.locator('dialog .drag37').nth(1).bounding_box()
        rect=a.locator('dialog .map35').bounding_box()
        a.mouse.move(tile['x']+tile['width']/2,tile['y']+10)
        a.mouse.down()
        a.mouse.move(rect['x']+rect['width']*target,rect['y']+55,steps=5)
        a.mouse.up()
    drag(-0.05)
    assert not state(a)['game']['events']
    shot(a,'Drag37')
    drag(0.5)
    expect(a.locator('.phase')).to_contain_text('DEFENSE')
    g=state(a)['game']
    assert len(g['events'])==1 and g['events'][0]['player']=='1' and g['events'][0]['value']==2
    assert len(g['notes'])==2 and not g['pendingTags']
    tap(a,'Switch sides')
    tap(a,'Shot chart')
    tile=a.locator('.direct37 .drag37').nth(2).bounding_box()
    rect=a.locator('.shot-map svg').bounding_box()
    a.mouse.move(tile['x']+12,tile['y']+12);a.mouse.down()
    a.mouse.move(rect['x']+rect['width']/2,rect['y']+35,steps=5);a.mouse.up()
    tap(a.locator('dialog'),'Miss 2 PT')
    assert state(a)['game']['events'][-1]['player']=='2'
    g=state(a)['game']
    tap(a,'Coach')
    expect(a.locator('.cb-tile')).to_have_count(6)
    a.get_by_text('Period and game totals',exact=True).tap()
    tap(a,'Whole game')
    a.locator('.cb-tile summary').first.tap()
    event(a,'receipt',json.dumps(dict(id=g['id'],rev=str(g['rev']))))
    expect(a.locator('.saved')).to_be_visible()
    expect(a.locator('.break-card')).to_be_visible()
    expect(a.locator('.cb-tile[open]')).to_have_count(1)
    tap(a,'Yes');tap(a,'No')
    expect(a.locator('.goals37')).to_contain_text('Now 50%')
    tap(a,'Undo No')
    expect(a.locator('.goals37')).to_contain_text('Now 100%')
    expect(a.locator('.break-card')).to_be_visible()
    tap(a,'Halftime');tap(a,'Timeout');tap(a,'Live')
    tap(a,'Customize')
    tap(a,'Fast-Paced')
    tap(a,'Save board')
    # The editor preview and live board coexist until the asynchronous save completes.
    expect(a.locator('dialog.cb-editor')).to_be_hidden()
    expect(a.locator('main details[data-card=transition]')).to_contain_text('Us 2')
    tap(a,'Mark timeout')
    tap(a,'Season reports')
    expect(a.locator('dialog')).to_contain_text('1–0')
    tap(a,'Close')
    a.reload();tap(a,'Coach')
    expect(a.locator('.goals37')).to_contain_text('Now 100%')
    expect(a.locator('main details[data-card=transition]')).to_contain_text('Us 2')
    shot(a,'Coach37')
    from parity38 import parity
    parity(a,tap,state,shot)
    a.context.close()
    print('PASS · drag, outside drop, tags, expansion through sync, manual grading, season, persisted Coach layout')
