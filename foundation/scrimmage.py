"""Two isolated touch clients, real app and emulator rules, accelerated four quarters."""
import csv
from playwright.sync_api import expect


def full_game(browser, url, provision, compare_station):
    errors = []

    def station():
        tab = browser.new_context(has_touch=True, viewport={'width': 1024, 'height': 768}).new_page()
        tab.on('pageerror', lambda e: errors.append(str(e)))
        tab.set_default_timeout(15000)
        tab.goto(url)
        return tab

    def tap(root, text):
        root.get_by_text(text, exact=True).tap()

    def synced(board):
        expect(board.locator('.device-feed')).to_have_text('Synced', timeout=25000)

    def confirm(tab):
        tab.once('dialog', lambda d: d.accept())

    page, tablet = station(), station()
    provision(page, 'fullgame@example.org')
    page.tap('[data-id="Game Day"]')
    tap(page.locator('.fixture', has_text='East'), 'Assign stats')
    setup = page.locator('.devices')
    tap(setup, '+ Add manager')
    setup.get_by_label('Manager name').fill('Avery')
    confirm(page)
    tap(setup, 'Publish setup')
    tablet.tap('#pairBench')
    code = tablet.locator('#content code')
    expect(code).not_to_have_text('', timeout=15000)
    setup.get_by_label('Pairing code for Avery').fill(code.inner_text())
    setup.get_by_role('button', name='Pair iPad', exact=True).tap()
    expect(setup).to_contain_text('iPad paired', timeout=15000)
    tap(setup, 'Close')
    page.tap('[data-id=Home]')
    page.tap('[data-act=walkthrough]')
    tour = page.locator('dialog.tour')
    expect(tour).to_contain_text('Your assignments')
    tap(tour, 'Station duties · 2')
    expect(tour).to_contain_text('Avery')
    with page.expect_download() as download:
        tap(tour, 'Save staff briefing')
    briefing = download.value.path().read_text()
    assert 'Avery' not in briefing and 'East' not in briefing and 'Defensive rebounds' in briefing
    tap(tour, 'Open stat entry')
    lead, helper = [tab.locator('.shared-board') for tab in (page, tablet)]
    synced(lead)
    synced(helper)
    helper.locator('.my-stats summary').tap()
    expect(helper.locator('.station-tips')).to_contain_text('Credit the team')
    helper.locator('.my-stats summary').tap()
    tap(helper, 'Focus')
    expect(helper.get_by_text('Exit focus', exact=True)).to_be_visible()
    tap(lead, 'Rotation')
    five = ['00', '1', '2', '3', '4']
    for n in five:
        lead.get_by_label('Add jersey').fill(n)
        tap(lead, 'Add to bench')
    for n in five:
        lead.locator('button.athlete', has_text='#'+n).tap()
    tap(lead, 'Confirm five')
    synced(lead)
    tap(lead, 'Entry')

    def credit(board, side, action, number=None):
        board.locator('.credit-controls button').nth(side).tap()
        board.get_by_label('Jersey #', exact=True).fill(number or ('7' if side else '00'))
        board.get_by_role('button', name=action, exact=True).tap()

    # Independent paper lines. One digit per made basket or free throw.
    periods = [('23212322', '2321223', '17 – 15'),
               ('2321222', '23212322', '31 – 32'),
               ('232122323', '232122', '51 – 44'),
               ('23212322', '23212222', '68 – 60')]
    for q, (us, them, total) in enumerate(periods, 1):
        if q > 1:
            tap(lead, 'Game settings')
            confirm(page)
            tap(lead, 'Next period')
            tap(lead, 'Game settings')
            for board in (lead, helper):
                expect(board.locator('.shared-score')).to_contain_text('PERIOD '+str(q), timeout=15000)
        tap(lead, 'Start clock')
        if q == 2:
            lead.locator('.credit-controls button').first.tap()
            tap(lead, 'Quick sub')
            tap(lead.locator('.quick-swap'), '#4')
            lead.get_by_label('Incoming jersey').fill('5')
            tap(lead, 'Confirm · #4 out / #5 in')
            helper.locator('.credit-controls button').first.tap()
            expect(helper.locator('.stat-picks > div').first).to_contain_text('Varsity · On court · #00 #1 #2 #3 #5', timeout=15000)
            tablet.context.set_offline(True)
            expect(helper.locator('.device-feed')).to_have_text('Offline')
            expect(helper.locator('.connection-note')).to_contain_text('Keep this tab open')
        for side in (0, 1):
            credit(lead, side, 'Miss 3 PT')
            credit(helper, 1-side, 'Defensive rebounds')
            credit(helper, side, 'Turnovers')
            credit(helper, 1-side, 'Steals')
            credit(helper if q <= 2 else lead, side, 'Personal fouls')
        lineups = [five if q == 1 else five[:4]+['5'], ['7','8','9','10','11']]
        for i in range(max(len(us), len(them))):
            for side, shots in enumerate((us, them)):
                if i < 6:
                    credit(lead, side, 'Miss 2 PT', lineups[side][(i+1)%5])
                    rebounder = side if i < 2 else 1-side
                    credit(helper, rebounder, 'Offensive rebounds' if i < 2 else 'Defensive rebounds',
                           lineups[rebounder][(i+2)%5])
                if i < len(shots):
                    # Re-select #8 for the last two baskets of Q2. The same jersey
                    # is intentional and must survive the 400 ms double tap guard.
                    shooter = '8' if q == 2 and side and i == 7 else lineups[side][i%5]
                    credit(lead, side, 'Make '+{'1':'FT','2':'2 PT','3':'3 PT'}[shots[i]], shooter)
                    if i < 3:
                        credit(helper, side, 'Assists', lineups[side][i+1])
            if q == 2 and i == 1:
                expect(helper.locator('.device-feed')).to_have_text('Offline · 16 pending')
                tablet.context.set_offline(False)
                synced(helper)
                expect(helper.locator('.connection-note')).to_contain_text('Back online',timeout=15000)
                tap(helper, 'Dismiss')
        if q == 1:
            expect(helper.get_by_text('Map latest · 27', exact=True)).to_be_enabled(timeout=15000)
            tap(helper, 'Exit focus')
            queue = helper.locator('.shot-queue')
            expect(queue).to_contain_text('0 of 27 marked', timeout=15000)
            expect(queue.locator('button:visible')).to_have_count(1)
            queue.locator('summary').tap()
            queue.locator('details button').last.tap()
            helper.locator('.spot-picker svg').tap(position={'x':110, 'y':90})
            expect(queue).to_contain_text('1 of 27 marked')
            queue.locator('summary').tap()
        if q == 3:
            credit(helper, 0, 'Offensive rebounds')
            synced(helper)
            confirm(tablet)
            tap(helper, 'Undo last')
        tap(lead, 'Pause clock')
        for board in (lead, helper):
            synced(board)
            expect(board.locator('.score-line strong')).to_have_text(total, timeout=20000)
        assert compare_station(lead) == compare_station(helper), q
        print('FULL GAME quarter', q, total, 'both server confirmed', flush=True)
        if q == 2:
            tap(lead, 'Game settings')
            tap(lead, 'Assign stats')
            setup.locator('.assignment-list button').first.tap()
            picker = setup.locator('.individual-stats')
            picker.get_by_label('Personal fouls').check()
            tap(picker, 'Apply assignments')
            confirm(page)
            tap(setup, 'Publish setup')
            expect(setup).to_contain_text('Plan 2')
            tap(setup, 'Close')
            expect(helper.get_by_role('button', name='Personal fouls', exact=True)).to_have_count(0)
            expect(lead.get_by_role('button', name='Personal fouls', exact=True)).to_be_visible()
            synced(helper)
            synced(lead)

    lead.locator('.credit-controls button').first.tap()
    lead.get_by_label('Jersey #', exact=True).fill('00')
    expect(lead.locator('.credit-line')).to_contain_text('PTS 18')
    expect(lead.locator('.foul-alert')).to_have_text('PF 4')
    tap(lead, 'Box score')
    tap(lead, 'Compare scorebook')
    book = lead.locator('.book-sheet')
    for label, pair in [('Period 1',(17,15)), ('Period 2',(14,17)), ('Period 3',(20,12)),
                        ('Period 4',(17,16)), ('Score',(68,60)), ('Fouls',(4,4)),
                        ('Rebounds',(28,28)), ('Turnovers',(4,4)), ('FT made',(4,4))]:
        for side, value in zip(('Us','Opponent'), pair):
            book.get_by_label(label+' '+side, exact=True).fill(str(value))
    expect(book.locator('.book-result')).to_have_text('18 values match this board')
    tap(book, 'Done')
    tap(lead, 'Play log')
    tap(lead, 'Box score')
    tap(lead, 'Compare scorebook')
    expect(book.locator('.book-result')).to_have_text('18 values match this board')
    tap(book, 'Done')
    tap(lead, 'Entry')
    tap(lead, 'Game settings')
    confirm(page)
    tap(lead, 'Post final')
    expect(lead.locator('.game-recap')).to_be_visible(timeout=15000)
    expect(helper).to_have_count(0, timeout=15000)
    tap(lead, 'Box score')
    with page.expect_download() as result:
        tap(lead, 'Export box score CSV')
    rows = list(csv.DictReader(result.value.path().read_text(encoding='utf-8-sig').splitlines()))
    totals = [r for r in rows if r['Player']=='Total']
    assert len(totals)==2
    lines = [({'#00':18,'#1':21,'#2':14,'#3':7,'#4':2,'#5':6}, (68,28,56,8,12)),
             ({'#7':17,'#8':21,'#9':10,'#10':4,'#11':8}, (60,25,53,6,10))]
    for row, (players, shooting) in zip(totals, lines):
        assert tuple(int(row[k]) for k in ('PTS','FGM','FGA','3PM','3PA')) == shooting, row
        assert tuple(int(row[k]) for k in ('FTM','FTA','ORB','DRB','PF','AST','TO','STL')) == (4,4,8,20,4,12,4,4), row
        credits = {r['Player']:int(r['PTS']) for r in rows if r['Team']==row['Team'] and r['Player']!='Total'}
        assert credits == players, credits
    assert not errors, errors
    print('FULL GAME final 68-60, 18 book values, player credits and exported totals verified')
    for tab in (page, tablet):
        tab.context.close()
