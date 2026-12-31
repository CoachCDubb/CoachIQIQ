"""Run from repo root with BROWSER_PATH set for a local Chromium, or install Playwright Chromium.
Four quarters of 15 trips per side. Rotate the script to vary the order each quarter.
Our eight putbacks are included in the original possessions.
"""
import os
import runpy, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright, expect
helpers = runpy.run_path('offline-app/tools/tablet-smoke.py')

class Quiet(SimpleHTTPRequestHandler):

    def log_message(self, *args):
        pass
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory='offline-app/dist')) as s, sync_playwright() as pw:
    threading.Thread(target=s.serve_forever, daemon=True).start()
    b = pw.chromium.launch(executable_path=os.environ.get('BROWSER_PATH'))
    p = helpers['open_player_game'](b, f'http://127.0.0.1:{s.server_port}/')
    p.set_viewport_size({'width': 1024, 'height': 768})
    p.set_default_timeout(10000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))

    def credit():
        j = ['0', '21', '44', '3'][(i // 2 + period) % 4]
        p.tap('.quick-player [data-j="' + j + '"]')

    def tap(k):
        p.tap('[data-action="' + k + '"]')

    def q(k):
        p.tap('[data-result="' + k + '"]')

    def board(k):
        p.tap('#boardBar [data-kind="' + k + '"][data-j=""]')
    p.evaluate("()=>{window.counts={taps:0,};document.addEventListener('pointerdown',()=>counts.taps++);}")
    tap('quick-entry')
    score = [0, 0]
    for period in range(4):
        if period:
            tap('game-more')
            tap('period')
            p.tap('.huddle-return [data-action=close]')
        for i in range(30):
            side = i % 2
            expect(p.locator('.ball-role')).to_have_text(['Offense', 'Defense'][side])
            k = (i // 2 + period * 3 + side * 4) % 15
            if k == 11 and side:
                k = 3
            if k == 5:
                tap('foul-retained')
                p.tap('[data-action=save-foul][data-jersey="' + ('3' if side else '22') + '"]')
            if k in (4, 9):
                if side:
                    tap('our-steal')
                    p.tap('[data-action=save-steal][data-jersey="3"]')
                else:
                    q('turnover')
                    credit()
                continue
            if k in (3, 6, 8, 10, 13, 14, 0):
                q('miss3' if k in (3, 6, 13) else 'miss2')
                if k in (6, 10):
                    if side:
                        board('offensive')
                    else:
                        p.tap('#boardBar [data-j="21"]')
                        credit()
                else:
                    if side:
                        p.tap('#boardBar [data-j="44"]')
                    else:
                        board('defensive')
                        credit()
                    if side and k == 8:
                        p.tap('.rb-credit summary')
                        p.tap('.rb-credit [data-number="12"]')
                    continue
            n = 3 if k in (2, 7) else 2
            q('made' + str(n))
            score[side] += n
            if not side:
                credit()
            if not side and k in (1, 2, 5, 7):
                p.tap('.extra-live [data-number="12"]')
        expect(p.locator('.scoreboard strong')).to_have_text(list(map(str, score)))
        print(period + 1, score, p.evaluate('counts'), flush=True)
    tap('game-more')
    tap('finish')
    p.tap('#finishForm button[type=submit]')
    p.wait_for_function("async()=> (await (await import('./db.js')).listGames())[0].status==='completed'")
    result = p.evaluate("""async()=>{
     const D=await import('./db.js'),M=await import('./model.js'),B=await import('./basketball.js');
     const [g]=await D.listGames(),log=M.activeLog(g),players=B.playerImpact(log,'offense');
     const sum=k=>players.reduce((n,r)=>n+r[k],0);
     return {score:M.totals(g).score,trips:log.length,missing:M.missingScorers(g).filter(x=>x.side==='us').length,
      reboundsOpen:M.boardQueue(g).length,boards:B.reboundRows(log).map(r=>[r.jersey,r.oreb,r.dreb]).sort(),
      assists:sum('assist'),steals:sum('steal'),blocks:sum('block'),turnovers:sum('to'),
      fouls:M.livePersonalFouls(g).map(r=>[r.jersey,r.personalFouls]).sort()};
     }""")
    assert result == dict(score=dict(our=72, opponent=64), trips=120, missing=0, reboundsOpen=0, boards=[['21', 8, 0], ['44', 0, 24]], assists=16, steals=8, blocks=4, turnovers=8, fouls=[['22', 4], ['3', 4]]), result
    assert not errors, errors
    print('PASS', result)
