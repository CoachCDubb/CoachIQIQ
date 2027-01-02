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
    def quick(t):
        return p.locator(f'[data-fast="{t}"]')
    def count():
        return p.evaluate('JSON.parse(localStorage.station).book.log.length')
    def fits():
        assert p.evaluate("""()=>{
          const d=document.querySelector('dialog.gd'),r=d.getBoundingClientRect();
          return r.width===innerWidth&&r.height===innerHeight&&d.scrollWidth<=innerWidth &&
            document.querySelector('[data-fast=Complete]').getBoundingClientRect().bottom<=innerHeight
        }""")
    field=p.locator('[data-spot]')
    bubble=field.locator('.bubble45')
    client=p.context.new_cdp_session(p)
    def touch(kind,x=0,y=0):
        client.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind in ('Cancel','End') else [dict(x=x,y=y)]))
    def start(t):
        r=quick(t).bounding_box()
        touch('Start',r['x']+r['width']/2,r['y']+r['height']/2)
    def move(fraction):
        r=field.bounding_box()
        touch('Move',r['x']+fraction*r['width'],r['y']+.71*r['height'])
    expect(field).to_be_visible()
    fits()
    start('Run')
    move(.15)
    expect(bubble).to_contain_text('-2 yd')
    touch('Cancel')
    expect(bubble).to_be_hidden()
    start('Complete')
    move(.45)
    move(1.01)
    touch('End')
    assert count()==1
    start('Run')
    move(.45)
    expect(bubble).to_contain_text('Own 29')
    expect(bubble).to_contain_text('+4 yd')
    touch('End')
    expect(p.locator('.gd-score')).to_contain_text('Own 29')
    assert count()==2
    p.wait_for_timeout(500)
    start('Complete')
    move(.75)
    expect(bubble).to_contain_text('First down')
    expect(bubble).to_contain_text('+6 yd')
    shot(p,'Fast')
    touch('End')
    p.set_viewport_size(dict(width=768,height=1024))
    fits()
    expect(p.locator('.gd-score')).to_contain_text('Own 35')
    assert count()==3
    shot(p,'Portrait')
    p.wait_for_timeout(600)
    quick('Incomplete').tap()
    quick('Incomplete').evaluate('(button)=>button.click()')
    expect(p.locator('.gd-score')).to_contain_text('2nd')
    assert count()==4
    p.tap('[data-g=undo45]')
    p.tap('.gd-sheet form button.gd-main')
    expect(p.locator('.gd-score')).to_contain_text('1st')
    assert count()==3
    p.reload()
    expect(p.locator('.gd-score')).to_contain_text('Own 35')
    field.tap(position={'x':field.bounding_box()['width']*.6,'y':80})
    quick('Run').tap()
    expect(p.locator('.gd-score')).to_contain_text('Own 42')
    p.wait_for_timeout(500)
    quick('Complete').tap()
    field.tap(position={'x':field.bounding_box()['width']*.75,'y':80})
    expect(p.locator('.gd-score')).to_contain_text('Midfield')
    p.tap('[data-g=Staff]')
    p.tap('[data-g=close45]')
    expect(p.locator('#pair45')).to_be_visible()
    print('PASS · football pregame pairing, full screen, drag, cancel, tap in both orders, double tap, undo and recovery')
