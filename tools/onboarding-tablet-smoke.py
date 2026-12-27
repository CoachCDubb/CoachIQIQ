"""Synthetic first setup through creation of a game in the actual embedded client."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
scripts = (root / "Scripts.html").read_text()
def section(start, end):
    return scripts[scripts.index(start):scripts.index(end, scripts.index(start))]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("BROWSER_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width":768,"height":1024},has_touch=True)
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.set_default_timeout(5000)
    page.route("https://school.test/",lambda route:route.fulfill(content_type="text/html",body=(root / "Styles.html").read_text()+(root / "Onboarding.html").read_text()+'<div id="app" hidden></div>'))
    page.goto("https://school.test/")
    page.add_script_tag(content=section("function openGameDayDesk_","function downloadGameDayTeams_")+
        section("function previewOnboardingWorkspace_","function isGamesWorkspace_")+
        section("function parseStarterRoster_","function gameWorkspaceHomeHTML_")+
        section("const OnboardingPositionPresets","function renderSettingsList"))
    page.evaluate("""bundle=>{
      const link={format:'coachiq-team-link',schema:1,schoolName:'North',season:'2026',teams:['Varsity','JV'],rosters:[{team:'Varsity',players:[],skipped:0},{team:'JV',players:[],skipped:0}]};
      window.CoachIQ={access:{role:'Head Coach',capabilities:['run_sessions','manage_roster']}};
      window.applyCoachIQTheme=window.applyStaffAccess=window.showToast=()=>{};
      window.loadPage=()=>coachStart_(document.getElementById('app'));
      window.google={script:{run:{withSuccessHandler(ok){this.ok=ok;return this},withFailureHandler(f){this.fail=f;return this},
        completeCoachIQOnboarding(data){window.savedSetup=data;this.ok({settings:data})},
        exportCoachIQOfflineTeams(){this.ok(link)},
        importPlayers(rows,quick){if(!quick)throw Error('Missing import scope');link.rosters[1].players=rows.map(r=>({jersey:r.jersey,name:r.firstName+' '+r.lastName}));this.ok({imported:rows.length,skipped:0})},
        openCoachIQGameDay(id,include){if(!include)throw Error('Roster missing');this.ok({link,bundle,scope:'demo'})}
      }}};
      document.getElementById('onboardingOverlay').hidden=false;
      startProgramGuide_();
    }""",(root/"GameDayBundle.html").read_text())
    page.tap("#nextSetup")
    expect(page.locator("#setupProgress")).to_contain_text("Step 1")
    page.fill("#onboardingProgramName","Tigers")
    page.fill("#onboardingSchoolName","North")
    page.select_option("#onboardingWorkspaceMode","games")
    page.tap("#nextSetup")
    page.fill("#onboardingTeams","Varsity\nJV")
    page.fill("#onboardingStaff","Coach Jones")
    page.tap("#nextSetup")
    page.tap("#previousSetup")
    expect(page.locator("#onboardingStaff")).to_have_value("Coach Jones")
    page.tap("#nextSetup")
    page.tap("#completeOnboardingButton")
    assert page.evaluate("savedSetup.sport==='Basketball' && savedSetup.teams.length===2")
    page.select_option(".coach-start select","JV")
    page.tap(".coach-start details:last-of-type summary")
    page.fill(".coach-start textarea","3 Ray West\n3 Alex Cruz")
    expect(page.locator(".coach-start details button")).to_be_disabled()
    page.fill(".coach-start textarea","12 Alex Cruz\n3 Ray West")
    page.select_option(".coach-start select","Varsity")
    expect(page.locator(".coach-start textarea")).to_have_value("")
    page.select_option(".coach-start select","JV")
    page.tap(".coach-start details button")
    expect(page.locator(".ready-roster")).to_contain_text("2 ready")
    page.tap(".coach-ready-list summary")
    expect(page.locator(".coach-ready-list span")).to_have_text(["#3 · Ray West","#12 · Alex Cruz"])
    page.get_by_role("button",name="New game · JV").tap()
    desk=page.frame_locator("#coachDesk iframe")
    expect(desk.locator("#newTeam")).to_have_value("JV")
    expect(desk.locator("#newOurRoster")).to_have_value("3, Ray West\n12, Alex Cruz")
    desk.locator("#newOpponent").fill("West")
    desk.locator("#newGameForm").evaluate("el=>el.requestSubmit()")
    expect(desk.locator(".scoreboard")).to_contain_text("JV")
    assert not errors,errors
    print("PASS: setup, back, preview, team switching, roster handoff and first game")
