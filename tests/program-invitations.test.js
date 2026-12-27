const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const owner='head@example.org',coach='coach@example.org';
function pilot(){
 let user=owner,id='north',sequence=0,locked=false;
 const settings={'School Name':'North','Setup Complete':'true','Staff Profiles':'[]'};
 const ctx=vm.createContext({
  Utilities:{getUuid:()=>String(++sequence),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},computeDigest:(_,s)=>s,base64EncodeWebSafe:s=>s},
  LockService:{getScriptLock:()=>({waitLock(){assert.equal(locked,false);locked=true;},releaseLock(){locked=false;}})},
  SpreadsheetApp:{flush(){}},ScriptApp:{getService:()=>({getUrl:()=>'https://example.org/exec'})},
  Session:{getActiveUser:()=>({getEmail:()=>user})},HtmlService:{createHtmlOutputFromFile:()=>({getContent:()=>'dashboard'})},
  getCoachIQSpreadsheet_:()=>({getId:()=>id,getOwner:()=>({getEmail:()=>owner})}),logCoachIQAudit(){}
 });
 for(const file of ['SettingsService.gs','OnboardingService.gs'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
 Object.assign(ctx,{readSetting_:k=>settings[k],getSettingsMap_:()=>settings,
  getCoachIQSettings:()=>({schoolName:'North',teams:['Varsity','JV'],positions:['Guard'],staff:[]}),
  setSettingValues_:data=>{assert.ok(locked);Object.assign(settings,data);}});
 const directory=()=>ctx.getStaffDirectoryData();
 const save=d=>ctx.saveStaffProfiles(d.profiles,d.revision);
 const d=directory();
 d.profiles=[{name:'Head',email:owner,role:'Head Coach'},{name:'Coach',email:coach,role:'Assistant Coach',teams:['JV'],capabilities:['run_sessions']}];
 const first=save(d);
 return {ctx,first,settings,save,directory,login:v=>user=v,school:v=>id=v};
}
test('only the invited account accepts once, then receives just the assigned teams and capabilities',()=>{
 const p=pilot(),c=p.ctx,token=p.first.profiles[1].inviteId;
 p.login('wrong@example.org');
 assert.throws(()=>c.acceptStaffInvitation(token),/directory/);
 p.login(coach);
 assert.deepEqual(Object.keys(c.getCoachIQBootstrap()),['invitation']);
 assert.throws(()=>c.requireStaffCapability_('run_sessions'),/accept/);
 assert.throws(()=>c.acceptStaffInvitation('wrong'),/changed/);
 c.acceptStaffInvitation(token);
 assert.equal(c.getCoachIQBootstrap().dashboardHtml,'dashboard');
 assert.equal(c.requireStaffCapability_('run_sessions').teams.join(),'JV');
 assert.throws(()=>c.requireStaffCapability_('manage_settings'),/permission/);
 assert.throws(()=>c.acceptStaffInvitation(token),/changed/);
 p.login(owner);
 assert.throws(()=>p.save(p.first),/Staff changed/);
 assert.ok(p.directory().profiles[1].acceptedAt);
});
test('permissions changes invalidate pending approval, pausing and removing revoke access',()=>{
 const p=pilot(),c=p.ctx;
 const d=p.directory(),old=d.profiles[1].inviteId;
 d.profiles[1].teams=['Varsity'];
 const changed=p.save(d);
 p.login(coach);
 assert.throws(()=>c.acceptStaffInvitation(old),/changed/);
 c.acceptStaffInvitation(changed.profiles[1].inviteId);
 p.login(owner);
 const active=p.directory();
 active.profiles[1].paused=true;
 const paused=p.save(active);
 p.login(coach);
 assert.throws(()=>c.getCoachIQBootstrap(),/paused/);
 p.login(owner);
 paused.profiles[1].paused=false;
 const resumed=p.save(paused);
 assert.ok(resumed.profiles[1].inviteId);
 resumed.profiles.pop();p.save(resumed);
 p.login(coach);
 assert.throws(()=>c.getCoachIQBootstrap(),/directory/);
});
test('copied workbook and expired invitations fail closed, renewal requires a new invitation',()=>{
 const p=pilot(),c=p.ctx;
 p.school('south');assert.throws(()=>c.getCoachIQBootstrap(),/another workbook/);
 p.school('north');
 const rows=JSON.parse(p.settings['Staff Profiles']);rows[1].expires=1;
 p.settings['Staff Profiles']=JSON.stringify(rows);
 p.login(coach);assert.throws(()=>c.acceptStaffInvitation(rows[1].inviteId),/expired/);
 p.login(owner);assert.notEqual(p.save(p.directory()).profiles[1].inviteId,rows[1].inviteId);
});
