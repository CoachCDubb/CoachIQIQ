const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('Scripts.html','utf8');
const ctx=vm.createContext({});
vm.runInContext(src.slice(src.indexOf('function parseStarterRoster_'),src.indexOf('function coachStart_')),ctx);
vm.runInContext(fs.readFileSync('PlayerService.gs','utf8'),ctx);

test('paste supports spreadsheet columns, multiple surnames, 0 and 00, and numeric order',()=>{
 const players=ctx.parseStarterRoster_('Jersey Number,First Name,Last Name\n12, Rose West\n#3\tRae\tDe Leon\n00 Kay Jones\n0 Alex Reed','JV',[]);
 assert.equal(players.map(p=>p.jersey).join(),'0,00,3,12');
 assert.equal(players[2].lastName,'De Leon');
 assert.ok(players.every(p=>p.team==='JV'&&p.status==='Active'));
});
test('invalid or duplicate entries stop preview before a save',()=>{
 const existing=[{jersey:'3',name:'Sam Green'}];
 for(const text of ['12 Alex','3 Don Roe','12 Sam Green','12 Don Roe\n12 Bob Jones','9 Bob Jones\n10 bob jones'])
  assert.throws(()=>ctx.parseStarterRoster_(text,'JV',existing));
});
test('import rechecks the selected team, its player limit and jerseys against current sheet data',()=>{
 const cols={Team:1,Status:2,'Jersey Number':3};
 const validate=(rows,existing=[])=>ctx.validateGameDayRoster_(rows,existing,cols);
 const row={team:'JV',jersey:'0'};
 assert.throws(()=>validate([row],[['JV','Active',0]]),/already/);
 assert.throws(()=>validate([row,row]),/already/);
 assert.throws(()=>validate([row,{team:'Varsity',jersey:'1'}]),/team/);
 assert.throws(()=>validate([row],Array(20).fill(['JV','Active',3])),/20/);
 assert.doesNotThrow(()=>validate([row],[['JV','Archived','0'],['Varsity','Active','0'],['JV','Active','00']]));
});
test('limited roster editors cannot import outside their team or use the head coach shortcut',()=>{
 ctx.requireStaffCapability_=()=>({configured:true,role:'Assistant Coach',teams:['JV'],positions:[],capabilities:['manage_roster']});
 assert.throws(()=>ctx.importPlayers([{team:'Varsity'}]),/assigned/);
 assert.throws(()=>ctx.importPlayers([{team:'JV'}],true),/head coach/);
});
test('limited coaches cannot create or move players beyond their assignment',()=>{
 ctx.requireStaffCapability_=()=>({configured:true,role:'Assistant Coach',teams:['JV'],positions:['Guard'],capabilities:['manage_roster']});
 ctx.requirePlayerAccess_=()=>{};
 const p={id:'p',firstName:'Test',lastName:'Athlete',team:'JV',position:'Center'};
 assert.throws(()=>ctx.addPlayer(p),/assigned/);
 assert.throws(()=>ctx.updatePlayer({...p,team:'Varsity',position:'Guard'}),/assigned/);
 assert.doesNotThrow(()=>ctx.requireRosterDestination_(ctx.requireStaffCapability_(),{...p,position:'Guard'}));
});
test('installation check reads the current templates and identifies an outdated one',()=>{
 const c=vm.createContext({acceptStaffInvitation(){},validateGameDayRoster_(){},checkGameDayInstall:()=>'GameDay ready · 2026.10.30.76',
   HtmlService:{createTemplateFromFile:name=>({getRawContent:()=>fs.readFileSync(name+'.html','utf8')})}});
 vm.runInContext(fs.readFileSync('OnboardingService.gs','utf8'),c);
 assert.match(c.checkCoachIQSetup(),/CoachIQ 7.3/);
 c.HtmlService.createTemplateFromFile=()=>({getRawContent:()=>''});
 assert.throws(()=>c.checkCoachIQSetup(),/Onboarding.html/);
});
