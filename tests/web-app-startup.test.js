const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
 const tables={Settings:[['Setting','Value'],['Setup Complete','TRUE'],['Workspace Mode','games'],['Teams','Varsity'],['Sport','Basketball']], 'Point Awards':[['Reward ID','Reward Name','Points','Active','Display Order']],Players:[['Player ID','First Name','Last Name','Jersey Number','Grade','Team','Position','Status'],['P1','Test','Player','12','11','Varsity','Guard','Active']]};
 const writes=[];const properties={COACHIQ_SPREADSHEET_ID:'program-workbook'};
 const spreadsheet={getOwner:()=>({getEmail:()=>"owner@example.org"}),getId:()=> 'program-workbook',getSheetByName(name){const rows=tables[name];return {getLastColumn:()=>rows[0].length,getLastRow:()=>rows.length,getDataRange:()=>({getValues:()=>rows.map(row=>row.slice())}),getRange(...args){return {getValues:()=>rows.slice(args[0]-1,args[0]-1+args[2]).map(row=>row.slice(args[1]-1,args[1]-1+args[3])),setValue:value=>writes.push({name,args,value})};},appendRow:row=>rows.push(row)};}};
 const ctx=vm.createContext({console,Session:{getActiveUser:()=>({getEmail:()=>"owner@example.org"})},PropertiesService:{getScriptProperties:()=>({getProperty:key=>properties[key],setProperty:(key,value)=>properties[key]=value})},SpreadsheetApp:{getActive:()=>null,openById:id=>{assert.equal(id,'program-workbook');return spreadsheet;}},HtmlService:{createHtmlOutputFromFile:()=>({getContent:()=>'<h2>Dashboard</h2>'})}});
 for(const file of ['SheetService.gs','SettingsService.gs','RewardService.gs','SessionPolicyService.gs','OnboardingService.gs','PlayerService.gs'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
 return {ctx,tables,writes,properties};
}
test('web bootstrap loads settings and rewards without an active spreadsheet',()=>{const {ctx}=fixture();const result=ctx.getCoachIQBootstrap();assert.equal(result.setupRequired,false);assert.equal(result.settings.workspaceMode,'games');assert.equal(result.settings.teams[0],'Varsity');assert.equal(result.settings.rewards.length,0);});
test('web roster loads from the bound program workbook without active spreadsheet',()=>{const {ctx}=fixture();const players=ctx.getPlayersForUI();assert.equal(players.length,1);assert.equal(players[0][3],'12');});
test('web settings writes use the same resolved workbook',()=>{const {ctx,writes}=fixture();ctx.setSettingValues_({'Workspace Mode':'full'});assert.equal(writes.length,1);assert.equal(writes[0].name,'Settings');assert.equal(writes[0].value,'full');});
test('unbound web app gives setup guidance instead of selecting another workbook',()=>{const {ctx,properties}=fixture();delete properties.COACHIQ_SPREADSHEET_ID;assert.throws(()=>ctx.getCoachIQBootstrap(),/Open CoachIQ from the spreadsheet once/);});

test('only the verified workbook owner can start setup without profiles',()=>{
 const {ctx}=fixture();
 assert.equal(ctx.getCurrentStaffAccess_().role,'Owner setup');
 for(const email of ['','staff@example.org']){
  ctx.Session.getActiveUser=()=>({getEmail:()=>email});
  for(const call of [()=>ctx.getCoachIQBootstrap(),()=>ctx.completeCoachIQOnboarding({}),()=>ctx.getPlayersForUI(),()=>ctx.getSetting('Staff Profiles')])
   assert.throws(call,/owner|verify/);
 }
});
test('unreadable and ambiguous staff settings fail closed',()=>{
 const {ctx,tables}=fixture();
 const row=['Staff Profiles',''];tables.Settings.push(row);
 for(const value of ['{','null','{}','[null]','[{"email":"owner@example.org","teams":"A"}]','[{"email":"x"},{"email":"X"}]']){
  row[1]=value;
  assert.throws(()=>ctx.getCurrentStaffAccess_(),/invalid/);
  assert.throws(()=>ctx.saveStaffProfiles([]),/invalid/);
 }
});
test('registered staff keep only their assigned scope and cannot reconfigure onboarding',()=>{
 const {ctx,tables}=fixture();
 tables.Settings.push(['Staff Profiles',JSON.stringify([{email:'coach@example.org',role:'Assistant Coach',teams:['JV'],capabilities:['run_sessions']}])]);
 assert.throws(()=>ctx.getPlayersForUI(),/staff directory/);
 ctx.Session.getActiveUser=()=>({getEmail:()=>'COACH@example.org'});
 assert.equal(ctx.getPlayersForUI().length,0);
 assert.doesNotThrow(()=>ctx.requireStaffCapability_('run_sessions'));
 for(const c of ['manage_roster','manage_settings','evaluate_players','view_intelligence'])assert.throws(()=>ctx.requireStaffCapability_(c),/permission/);
 assert.throws(()=>ctx.completeCoachIQOnboarding({}),/permission/);
});

test('daily backup recognizes its installed trigger and checks direct invocations',()=>{
 const {ctx}=fixture();
 vm.runInContext(fs.readFileSync('BackupService.gs','utf8'),ctx);
 ctx.getCoachIQBackupTriggers_=()=>[{getUniqueId:()=>'scheduled'}];
 ctx.createCoachIQBackup_=()=>true;
 ctx.Session.getActiveUser=()=>({getEmail:()=>'other@example.org'});
 assert.throws(()=>ctx.runAutomaticCoachIQBackup(),/owner/);
 assert.throws(()=>ctx.runAutomaticCoachIQBackup({triggerUid:'unknown'}),/owner/);
 assert.equal(ctx.runAutomaticCoachIQBackup({triggerUid:'scheduled'}),true);
});
