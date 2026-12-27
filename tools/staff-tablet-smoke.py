"""Run from the repository root with Playwright and Chromium. Google calls use synthetic data."""
import os
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BROWSER_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={"width":768,"height":1024},has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(e))
 src=Path('Scripts.html').read_text()
 page.set_content(Path('Styles.html').read_text()+'<div id="app">'+Path('Staff.html').read_text()+'</div><div id="onboardingOverlay" hidden></div>')
 page.add_script_tag(content='var CoachIQ={}, showToast=()=>{}, initializeCoachIQ=()=>window.done=true;'+src[src.index('function staffScopeText('):src.index('function previewProgramLogo(')])
 page.evaluate("""()=>{
 window.google={script:{run:{withSuccessHandler(ok){this.ok=ok;return this},withFailureHandler(){return this},saveStaffProfiles(rows,rev){window.saved=rows;rows[1].inviteId='abc';rows[1].expires=Date.now()+50000;this.ok({...data,profiles:rows})},acceptStaffInvitation(id){window.accepted=id;this.ok(true)}}}};
 window.data={profiles:[],school:'North',teams:['JV','Varsity'],positions:['Guard'],account:'head@example.org',url:'https://example.org/exec',revision:'one'};
 renderStaffDirectory(data);
 }""")
 page.tap('#useHeadEmail');page.fill('.staff-name-input','Head')
 page.locator('.staff-add-button').tap()
 row=page.locator('.staff-editor-row').last
 row.locator('.staff-name-input').fill('Coach')
 row.locator('.staff-email-input').fill('coach@example.org')
 row.locator('.staff-team-input').first.check()
 page.tap('#saveStaffButton')
 expect(page.get_by_text('Copy invitation',exact=True)).to_be_visible()
 assert page.evaluate("saved[0].role==='Head Coach'&&saved[1].teams[0]==='JV'")
 page.evaluate("showStaffInvitation({...saved[1],id:'abc',school:'North'})")
 expect(page.locator('dialog')).to_contain_text('JV')
 page.locator('dialog button').tap()
 assert page.evaluate("done&&accepted==='abc'")
 assert not errors,errors
 print('PASS head setup, new JV invitation, accept in tablet browser')
