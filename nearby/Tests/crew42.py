"""Eight isolated offline scorebooks. Route each packet by native seat."""
import json
from playwright.sync_api import expect


def exercise(pad, read, shot):
    pads = {n: pad(834, 1112) for n in range(1, 9)}
    lead = pads[1]

    def emit(n, event, value=''):
        pads[n].evaluate('([t,v])=>window.receive(t,v)', [event, value])

    def tap(n, key):
        pads[n].tap('[data-g="'+key+'"]')

    def save(n):
        pads[n].tap('.gd-sheet form button.gd-main')
        expect(pads[n].locator('.gd-sheet')).to_have_count(0)

    def relay():
        for _ in range(10):
            for n in range(2, 9):
                for msg in pads[n].evaluate('sent.splice(0)'):
                    emit(1, str(n)+'.data', msg)
            messages = lead.evaluate('sent.splice(0)')
            if not messages:
                return
            for msg in messages:
                emit(json.loads(msg)['seat'], 'data', msg)
        raise AssertionError('Transport did not settle')

    lead.fill('[name=team]', 'Harbor Point')
    lead.fill('[name=opponent]', 'Summit Ridge')
    lead.tap('#new button')
    tap(1, 'Start')
    lead.tap('.gd-sheet summary')
    for i, role in enumerate(['assistant', 'ipad3', 'ipad4']):
        lead.select_option('[name=crew'+str(i)+']', role)
    save(1)
    tap(1, 'close')
    for n in range(2, 9):
        suffix = str(n) if n > 2 else ''
        lead.tap('[data-do=host'+suffix+']')
        pads[n].fill('[name=pin]', '123456789')
        pads[n].tap('#join button')
        emit(1, str(n)+'.approve', '432123')
        emit(n, 'compare', '432123')
        lead.tap('[data-do=match'+suffix+']')
        emit(1, str(n)+'.connected')
        emit(n, 'connected')
        relay()
        assert read(pads[n])['seat'] == n
    expect(lead.locator('#field')).to_contain_text('8 iPads synced')
    shot(lead, 'Crew')
    lead.tap('[data-do=open]')

    def play(n, key, spot=None):
        if key in ('Run','Complete','Incomplete','Sack'):pads[n].tap('.detail46 summary')
        tap(n, key)
        if spot:
            pads[n].tap('[data-end="'+spot+'"]')
        save(n)
        relay()

    def drag(n,kind,fraction):
        page=pads[n]
        button=page.locator('[data-fast="'+kind+'"]').bounding_box()
        field=page.locator('[data-spot]').bounding_box()
        page.mouse.move(button['x']+button['width']/2,button['y']+20)
        page.mouse.down()
        page.mouse.move(field['x']+field['width']*fraction,field['y']+95,steps=5)
        expect(page.locator('.bubble45')).to_be_visible()

    play(4, 'Kickoff')
    # A competing revision must cancel a captured drag on the lead.
    drag(1,'Run',.6)
    play(2, 'Run', '30')
    expect(lead.locator('.bubble45')).to_be_hidden()
    lead.mouse.up()
    assert len(read(lead)['book']['log'])==3
    play(2, 'Punt')
    # The other team advances to the left. Commit via the defensive iPad.
    drag(3,'Complete',.25)
    expect(pads[3].locator('.bubble45')).to_contain_text('Own 35')
    expect(pads[3].locator('.bubble45')).to_contain_text('+10 yd')
    shot(pads[3],'DefenseDrag')
    pads[3].mouse.up()
    relay()
    assert read(lead)['book']['log'][-1]['yards']==10
    tap(3, 'Coach')
    expect(pads[3].locator('.brief42').last).to_contain_text('Opponent')
    shot(pads[3], 'Coordinator')
    tap(3, 'Track')
    tap(1, 'check44')
    emit(1, '8.lost')
    expect(lead.locator('.check44')).to_contain_text('Check iPad 8')
    emit(8, 'lost')
    play(3, 'Incomplete')
    assert read(pads[8])['book'] != read(lead)['book']
    expect(lead.locator('.gd-bar')).to_contain_text('Check iPad 8')
    emit(1, '8.connected')
    emit(8, 'connected')
    relay()
    expect(lead.locator('.check44')).to_contain_text('8 iPads synced')
    tap(1, 'cancel')
    for p in pads.values():
        assert read(p)['book'] == read(lead)['book']
    expect(lead.locator('.gd-bar')).to_contain_text('8 iPads synced')
    print('PASS · eight offline iPads, three scoring assignments, coordinator view and isolated reconnect')
