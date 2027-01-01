"""Independent scorebook for an overtime game in the two-page harness."""
from collections import defaultdict
from playwright.sync_api import expect


def overtime(lead, helper, deliver, event, state, shot):
    def press(page, label):
        # Use browser clicks for the long game. The short game uses touch.
        page.get_by_role('button', name=label, exact=True).click()

    for pad in (lead, helper):
        pad.evaluate('localStorage.clear()')
        pad.reload()
    press(lead, 'Host local game')
    for label, value in [('Our team','Emberbay'), ('Opponent','Flintvale'),
                         ('Our jerseys, separated by spaces','00 0 2 3 4 5 6 7 8 9')]:
        lead.get_by_label(label).fill(value)
    press(lead,'Start game')
    press(lead,'Quick Entry')
    press(helper,'Join game')
    helper.get_by_label('Game code').fill('123456789')
    press(helper,'Join')

    def connect():
        event(helper,'connected')
        event(lead,'connected')
        deliver()

    connect()
    press(lead,'Set our starting five')
    five=['00','0','2','3','4']
    for n in five:
        press(lead.locator('dialog'),'#'+n)
    press(lead,'Confirm five')
    deliver()

    # PTS, REB, AST, PF, TO, STL, BLK, FGM/A, 3PM/A, FTM/A, OREB, DREB, paint touches, deflections, charges taken, loose balls
    book=[defaultdict(lambda:[0]*19) for _ in range(2)]
    def play(side, number, label, sync=True):
        page=helper if label in ['Defensive rebounds','Offensive rebounds','Personal fouls'] else lead
        press(page,['Emberbay','Flintvale'][side])
        if side and not page.get_by_role('button',name='#'+number,exact=True).count():
            press(page,'Other jersey')
            page.get_by_label('Player',exact=True).fill(number)
            press(page,'Select')
        else:
            press(page,'#'+number)
        press(page,label)
        if sync:deliver()
        for key in ['Team','#'+number]:
            row=book[side][key]
            if label.startswith(('Make','Miss')):
                hit=int(label.startswith('Make'))
                value=1 if label.endswith('FT') else int(label[5])
                row[0]+=hit*value
                for idx in ({1:[11],2:[7],3:[7,9]}[value]):
                    row[idx]+=hit
                    row[idx+1]+=1
            else:
                idx={'Offensive rebounds':13,'Defensive rebounds':14,'Assists':2,'Personal fouls':3,
                     'Turnovers':4,'Steals':5,'Blocks':6,'Paint touches':15,'Deflections':16,'Charges taken':17,'Loose balls':18}[label]
                row[idx]+=1
                if idx in (13,14):row[1]+=1

    quarters=[(12,10),(11,14),(15,12),(14,16),(7,5)]
    def audit(period):
        assert state(lead)['game']==state(helper)['game']
        assert not state(helper)['pending']
        for pad in [lead,helper]:
            press(pad,'Box score')
            for side in [0,1]:
                rows=pad.locator('table').nth(side).locator('tr').evaluate_all(
                    'rows=>rows.slice(1).map(r=>Array.from(r.cells,c=>c.textContent))')
                actual={name:[int(x) for cell in cells for x in cell.split('/')] for name,*cells in rows}
                assert all(actual.get(n)==v for n,v in book[side].items()),(period,side,actual,book[side])
                assert all(n in book[side] or not any(v) for n,v in actual.items())
                assert actual['Team'][0]==sum(q[side] for q in quarters[:period])
                summary=pad.locator('.period-grid>div').nth(side)
                for i,q in enumerate(quarters[:period],1):
                    expect(summary).to_contain_text(f'P{i} {q[side]}')
            if not state(pad)['game']['final']:
                press(pad,'Timeout view')
                expect(pad.locator('.breakScore strong')).to_have_text([str(team['Team'][0]) for team in book])
                press(pad,'Period '+str(period)+' only')
                expect(pad.locator('.breakScore strong')).to_have_text([str(v) for v in quarters[period-1]])
                press(pad,'Whole game')
                press(pad.locator('.timeout40'),'Defense')
                if period==4 and pad==lead:shot(pad,'TimeoutOT40')
                press(pad,'Close')
                press(pad,'Entry')

    for period,points in enumerate(quarters,1):
        if period>1:
            press(lead,'Next period')
            press(lead,'Start period '+str(period))
            deliver()
            lead.get_by_role('button',name='Change five').click()
            for n in [five[0],str(period+3)]:
                press(lead.locator('dialog'),'#'+n)
            five[0]=str(period+3)
            press(lead,'Confirm five')
            deliver()
        if period==1:
            for label in ['Paint touches','Deflections','Charges taken','Loose balls']:
                play(0,'2',label)
        play(0,five[0],'Miss 2 PT')
        play(0,'4','Offensive rebounds')
        play(0,'4','Miss 2 PT')
        play(1,'8','Blocks')
        play(1,'8','Defensive rebounds')
        play(1,'9','Turnovers')
        play(0,'0','Steals')
        play(0,'0','Turnovers')
        play(1,'7','Steals')
        play(1,'7','Miss 3 PT')
        if period==3:
            for pad in (lead,helper):event(pad,'lost')
            play(0,'2','Defensive rebounds',False)
            play(0,'3','Turnovers',False)
            assert len(state(helper)['pending'])==1
            lead.reload()
            helper.reload()
            connect()
        else:
            play(0,'2','Defensive rebounds')
        for side,total in enumerate(points):
            shooters=['7','8','9'] if side else five
            play(side,shooters[0],'Make 3 PT')
            play(side,shooters[1],'Assists')
            for j in range((total-4)//2):
                play(side,shooters[j%len(shooters)],'Make 2 PT')
            play(1-side,'8' if not side else '4','Personal fouls')
            if total%2==0:play(side,shooters[1],'Miss FT')
            for _ in range(1+total%2):play(side,shooters[1],'Make FT')
        if period==4:
            press(lead,'Make 3 PT')
            press(lead,'Undo')
            press(lead,'Undo play')
            deliver()
            press(helper,'Ready for final')
            deliver()
            press(lead,'Finish game')
            expect(lead.locator('dialog')).to_contain_text('Tie game')
            press(lead,'Back')
            press(helper,'Ready · Resume entry')
            deliver()
        audit(period)
        print('Period',period,'verified',*[b['Team'][0] for b in book],flush=True)
    press(helper,'Ready for final')
    deliver()
    press(lead,'Finish game')
    press(lead,'Save final')
    deliver()
    for pad in [lead,helper]:pad.reload()
    audit(5)
    shot(lead,'Overtime')
    print('PASS · 59–57 OT ·',len(state(lead)['game']['events']),'events · all player and team columns after reload')
