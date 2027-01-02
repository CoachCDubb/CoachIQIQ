"""Touch rehearsal using the bundled native football document."""
from playwright.sync_api import expect

def pilot(pad,shot):
    p=pad(1024,710)
    p.set_default_timeout(12000)
    p.fill('[name=team]','Pine Harbor')
    p.fill('[name=opponent]','Lake Union')
    p.tap('#new button')
    shot(p,'Pregame')
    p.tap('[data-g=close45]')
    expect(p.locator('#pair45')).to_be_visible()
    p.tap('[data-do=host]')
    expect(p.locator('#pair45 output')).to_be_visible()
    shot(p,'Pairing')
    p.tap('[data-do=stop2]')
    p.tap('[data-do=return45]')
    p.tap('[data-g=Start]')
    p.uncheck('[name=kick]')
    p.tap('.gd-sheet form button.gd-main')
    def quick(t,n):
        return p.locator(f'[data-fast="{t}"][data-yards="{n}"]')
    def count():
        return p.evaluate('JSON.parse(localStorage.station).book.log.length')
    def fits():
        assert p.evaluate("""()=>{
          const d=document.querySelector('dialog.gd'),r=d.getBoundingClientRect();
          return r.width===innerWidth&&r.height===innerHeight&&d.scrollWidth<=innerWidth &&
            document.querySelector('.gain45:last-of-type, [data-fast=Complete]').getBoundingClientRect().bottom<=innerHeight
        }""")
    fits()
    quick('Run',4).tap()
    quick('Run',4).evaluate('(button)=>button.click()')
    expect(p.locator('.gd-score')).to_contain_text('Own 29')
    assert count()==2
    shot(p,'Fast')
    p.set_viewport_size(dict(width=768,height=1024))
    fits()
    p.wait_for_timeout(600)
    quick('Complete',6).tap()
    expect(p.locator('.gd-score')).to_contain_text('Own 35')
    assert count()==3
    shot(p,'Portrait')
    p.wait_for_timeout(600)
    quick('Incomplete',0).tap()
    expect(p.locator('.gd-score')).to_contain_text('2nd')
    assert count()==4
    p.tap('[data-g=undo45]')
    p.tap('.gd-sheet form button.gd-main')
    expect(p.locator('.gd-score')).to_contain_text('1st')
    assert count()==3
    p.reload()
    expect(p.locator('.gd-score')).to_contain_text('Own 35')
    p.tap('[data-g=Staff]')
    p.tap('[data-g=close45]')
    expect(p.locator('#pair45')).to_be_visible()
    print('PASS · football pregame pairing, full screen, one-tap drive, double tap, undo and recovery')
