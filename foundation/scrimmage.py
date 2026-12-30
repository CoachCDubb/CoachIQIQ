"""Two isolated touch clients, real app and emulator rules, accelerated four quarters."""
import csv
from playwright.sync_api import expect


def full_game(browser, url, provision, compare_station, overtime=False):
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
    provision(page, 'overtime@example.org' if overtime else 'fullgame@example.org')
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
    expect(helper.locator('.station-tips')).to_contain_text('Pick the team that got the rebound')
    helper.locator('.my-stats summary').tap()
    tap(helper, 'Focus')
    expect(helper.get_by_text('Exit focus', exact=True)).to_be_visible()
    tap(lead, 'Rotation')
    five = ['00', '1', '2', '3', '4']
    for n in five+[str(j) for j in range(5,20)]:
        lead.get_by_label('Add jersey').fill(n)
        tap(lead, 'Add to bench')
    expect(lead.locator('button.athlete')).to_have_count(20)
    for n in five:
        lead.locator('button.athlete').filter(has=page.get_by_text('#'+n,exact=True)).tap()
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
            bench=lead.locator('.quick-swap .swap-options').last
            expect(bench.locator('button')).to_have_count(15)
            bench.get_by_text('#19',exact=True).tap()
            expect(lead.locator('.quick-swap .primary')).to_have_text('Confirm · #4 out / #19 in')
            bench.get_by_text('#5',exact=True).tap()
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
        if q==4 and not overtime:
            # Compare the actual downloads from independent touch contexts.
            files=[]
            for tab,board in [(page,lead),(tablet,helper)]:
                board.locator('.device-feed').tap()
                sheet=board.locator('.station-check')
                expect(sheet.locator('.station-result')).to_contain_text('Server confirmed',timeout=12000)
                sheet.locator('summary').first.tap()
                with tab.expect_download() as saved:
                    tap(sheet,'Save device check')
                files.append(dict(name='check.txt',mimeType='text/plain',buffer=saved.value.path().read_bytes()))
                tap(sheet,'Done')
            audit=browser.new_page()
            audit.goto(url+'ipad-check.html')
            audit.locator('#pair summary').click()
            for i,file in enumerate(files):
                audit.locator('#pair input').nth(i).set_input_files(file)
            expect(audit.locator('#comparison')).to_contain_text('Saved checks agree')
            audit.close()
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

    if overtime:
        # Stay in Q4. A late opponent run and an overturned two tie regulation.
        tablet.set_viewport_size({'width':768,'height':1024})
        tablet.reload()
        synced(helper)
        # Simulate a page restored from Safari's back-forward cache.
        assert tablet.evaluate("""() => {
            window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
            return document.querySelector('.device-feed').textContent;
        }""") == 'Checking…'
        synced(helper)
        expect(helper.locator('.score-line strong')).to_have_text('68 – 60')
        for points, jersey in [(3,'10'),(2,'11'),(2,'7')]:
            credit(lead, 1, 'Make '+str(points)+' PT', jersey)
        expect(helper.locator('.score-line strong')).to_have_text('68 – 67', timeout=15000)
        helper.get_by_text('Map latest · ',exact=False).first.tap()
        helper.locator('.spot-picker svg').tap(position={'x':110,'y':90})
        synced(helper)
        synced(lead)
        tap(lead, 'Play log')
        row = lead.locator('.stat-line', has_text='#7 · Made 2 PT').first
        tap(row, 'Correct')
        edit = lead.locator('.repair-sheet')
        edit.get_by_label('Shot value').select_option('3')
        edit.get_by_label('Corrected jersey').fill('8')
        expect(edit.locator('.repair-preview')).to_contain_text('68 – 68')
        tap(edit, 'Save correction')
        expect(edit).to_have_count(0,timeout=15000)
        expect(helper.locator('.score-line strong')).to_have_text('68 – 68',timeout=15000)
        tap(lead, 'Entry')
        assert compare_station(lead)==compare_station(helper)
        print('FULL GAME tied regulation 68-68 after review, manager session restored',flush=True)
        for n, minutes, points, total in [(1,4,2,'70 – 70'),(2,5,3,'73 – 72')]:
            tap(lead, 'Game settings')
            confirm(page)
            tap(lead, str(minutes)+' min OT')
            tap(lead, 'Game settings')
            for board in (lead,helper):
                expect(board.locator('.shared-score')).to_contain_text('OT '+str(n),timeout=15000)
                expect(board.locator('.clock-strip')).to_contain_text('0'+str(minutes)+':00')
            tap(lead, 'Start clock')
            credit(lead, 0, 'Make '+str(points)+' PT')
            credit(lead, 1, 'Make 2 PT')
            tap(lead, 'Pause clock')
            synced(lead)
            expect(helper.locator('.score-line strong')).to_have_text(total,timeout=15000)
            assert compare_station(lead)==compare_station(helper)
            if n==1:
                tap(lead, 'Play log')
                tap(lead.locator('.log-options'), 'Corrected')
                expect(lead.locator('.stat-line')).to_have_count(1)
                tap(lead.locator('.stat-line'), 'Correct')
                edit.get_by_label('Corrected jersey').fill('9')
                tap(edit, 'Save correction')
                expect(edit).to_have_count(0, timeout=15000)
                expect(lead.locator('.edit-history')).to_contain_text('Corrected · 2')
                expect(lead.locator('.stat-line')).to_contain_text('P4')
                tap(lead, 'Entry')
                synced(lead)
            print('FULL GAME OT',n,total,'both server confirmed',flush=True)

    lead.locator('.credit-controls button').first.tap()
    lead.get_by_label('Jersey #', exact=True).fill('00')
    expect(lead.locator('.credit-line')).to_contain_text('PTS 23' if overtime else 'PTS 18')
    expect(lead.locator('.foul-alert')).to_have_text('PF 4')
    tap(lead, 'Box score')
    tap(lead, 'Compare scorebook')
    book = lead.locator('.book-sheet')
    sheet = [('Period 1',(17,15)), ('Period 2',(14,17)), ('Period 3',(20,12)),
                        ('Period 4',(17,16)), ('Score',(68,60)), ('Fouls',(4,4)),
                        ('Rebounds',(28,28)), ('Turnovers',(4,4)), ('FT made',(4,4))]
    if overtime:
        sheet[3:5]=[('Period 4',(17,24)),('Period 5',(2,2)),('Period 6',(3,2)),('Score',(73,72))]
    for label, pair in sheet:
        for side, value in zip(('Us','Opponent'), pair):
            book.get_by_label(label+' '+side, exact=True).fill(str(value))
    expect(book.locator('.book-result')).to_have_text(str(len(sheet)*2)+' values match this board')
    tap(book, 'Done')
    tap(lead, 'Play log')
    tap(lead, 'Box score')
    tap(lead, 'Compare scorebook')
    expect(book.locator('.book-result')).to_have_text(str(len(sheet)*2)+' values match this board')
    tap(book, 'Done')
    tap(lead, 'Review final')
    tap(lead, 'Scorebook matches')
    book.get_by_label('Score Us',exact=True).fill('999')
    tap(book,'Done')
    tap(lead,'Post final')
    expect(book).to_contain_text('Book 999')
    tap(book,'Go to first issue')
    bad=book.get_by_label('Score Us',exact=True)
    expect(bad).to_be_focused()
    bad.fill('73' if overtime else '68')
    tap(book,'Done')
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
    if overtime:
        lines=[({'#00':23,'#1':21,'#2':14,'#3':7,'#4':2,'#5':6},(73,30,58,9,13)),
               ({'#7':21,'#8':21,'#9':13,'#10':7,'#11':10},(72,30,58,8,12))]
    for row, (players, shooting) in zip(totals, lines):
        assert tuple(int(row[k]) for k in ('PTS','FGM','FGA','3PM','3PA')) == shooting, row
        assert tuple(int(row[k]) for k in ('FTM','FTA','ORB','DRB','PF','AST','TO','STL')) == (4,4,8,20,4,12,4,4), row
        credits = {r['Player']:int(r['PTS']) for r in rows if r['Team']==row['Team'] and r['Player']!='Total'}
        assert credits == players, credits
    assert not errors, errors
    print('FULL GAME final', '73-72 double OT' if overtime else '68-60', len(sheet)*2, 'book values, player credits and exported totals verified')
    for tab in (page, tablet):
        tab.context.close()


def station_matrix(browser, url, provision, compare_station, count):
    """Exercise real published assignments with independent browser sessions."""
    errors = []
    clients = []
    for i in range(count):
        tab = browser.new_context(has_touch=True, viewport={'width':1024,'height':768}).new_page()
        tab.set_default_timeout(18000)
        tab.on('pageerror', lambda err: errors.append(str(err)))
        tab.goto(url)
        clients.append(tab)
    lead = clients[0]
    provision(lead, f'matrix{count}@example.org')
    lead.tap('[data-id="Game Day"]')
    lead.tap('[data-act=devices]')
    setup = lead.locator('.devices')

    def tap(root, name):
        root.get_by_text(name, exact=True).tap()

    duties = ['Field goals','Defensive rebounds','Assists','Steals','Blocks']
    if count==1:
        setup.locator('.assignment-list button').first.tap()
        picker=setup.locator('.individual-stats')
        picker.get_by_label('Shot locations').uncheck()
        tap(picker,'Apply assignments')
    for i in range(1,count):
        tap(setup,'+ Add manager')
        setup.get_by_label('Manager name',exact=True).last.fill('Helper '+str(i))
        if i>1:
            setup.locator('.assignment-list button').nth(i).tap()
            picker=setup.locator('.individual-stats')
            for label in (duties[i:] if i==count-1 else [duties[i]]):
                picker.get_by_label(label).check()
            tap(picker,'Apply assignments')
    lead.once('dialog',lambda d:d.accept())
    tap(setup,'Publish setup')
    expect(setup).to_contain_text('Published',timeout=18000)
    for i,tab in enumerate(clients[1:],1):
        tab.tap('#pairBench')
        code=tab.locator('#content code')
        expect(code).not_to_have_text('',timeout=15000)
        setup.get_by_label('Pairing code for Helper '+str(i)).fill(code.inner_text())
        setup.get_by_role('button',name='Pair iPad',exact=True).first.tap()
        expect(setup).to_contain_text('Paired · Helper '+str(i),timeout=15000)
    tap(setup,'Close')
    lead.tap('[data-act=shared]')
    boards=[tab.locator('.shared-board') for tab in clients]
    def synced(board):
        expect(board.locator('.device-feed')).to_have_text('Synced',timeout=25000)
    for b in boards: synced(b)
    recorded=0
    def record(b,side,stat,number):
        nonlocal recorded
        b.locator('.credit-controls button').nth(side).tap()
        b.get_by_label('Jersey #',exact=True).fill(number)
        b.get_by_role('button',name=stat,exact=True).tap()
        recorded+=1
    for q in range(1,5):
        if q>1:
            tap(boards[0],'Game settings')
            lead.once('dialog',lambda d:d.accept())
            tap(boards[0],'Next period')
            tap(boards[0],'Game settings')
            for b in boards: expect(b.locator('.shared-score')).to_contain_text('PERIOD '+str(q),timeout=15000)
        if q==2 and count>1:
            clients[-1].context.set_offline(True)
            expect(boards[-1].locator('.device-feed')).to_have_text('Offline')
        for n in range(4):
            record(boards[0],0,'Make 3 PT',str(n))
            record(boards[0],1,'Make 2 PT','9')
            record(boards[0],1,'Miss 2 PT','7')
            for i in range(1,5):
                record(boards[min(i,count-1)],0,duties[i],str(n+1))
        if q==2 and count>1:
            expect(boards[-1].locator('.device-feed')).to_contain_text('pending')
            clients[-1].context.set_offline(False)
        # A matching score can arrive before the rebound, assist, steal or
        # block. Require every play and one period change per completed quarter
        # on each client before asking the server for independent proof.
        expected_revision=recorded+q-1
        for b in boards:
            expect(b.locator('.shared-score > small:first-child')).to_contain_text(f'Rev {expected_revision}',timeout=25000)
            synced(b)
            expect(b.locator('.score-line strong')).to_have_text(f'{12*q} – {8*q}',timeout=15000)
        stamps=[compare_station(b) for b in boards]
        assert len(set(stamps))==1, stamps
    tap(boards[0],'Game settings')
    lead.once('dialog',lambda d:d.accept())
    tap(boards[0],'Post final')
    expect(boards[0].locator('.game-recap')).to_be_visible(timeout=15000)
    for b in boards[1:]: expect(b).to_have_count(0,timeout=15000)
    tap(boards[0],'Box score')
    with lead.expect_download() as result:
        tap(boards[0],'Export box score CSV')
    rows=list(csv.DictReader(result.value.path().read_text(encoding='utf-8-sig').splitlines()))
    home,away=[r for r in rows if r['Player']=='Total']
    assert [int(home[key]) for key in ('PTS','3PM','DRB','AST','STL','BLK')]==[48,16,16,16,16,16],home
    assert [int(away[key]) for key in ('PTS','FGM','FGA')]==[32,16,32],away
    for tab in clients: tab.context.close()
    assert not errors,errors
    print('FULL GAME',count,'touch clients · four quarters · 48-32 · server stamps matched',flush=True)
