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
        tap(n, key)
        if spot:
            pads[n].tap('[data-end="'+spot+'"]')
        save(n)
        relay()

    play(4, 'Kickoff')
    play(2, 'Run', '30')
    play(2, 'Punt')
    play(3, 'Complete', '35')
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
