const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
 const cache=new Map(),staff={configured:true,email:'coach@school.edu'};
 const ctx=vm.createContext({
  requireStaffCapability_(cap){assert.equal(cap,'run_sessions');return staff},
  SpreadsheetApp:{getActive:()=>({getId:()=>'book'})},
  CacheService:{getScriptCache:()=>({get:key=>cache.get(key),put:(key,json,time)=>{assert.equal(time,120);cache.set(key,json)},remove:key=>cache.delete(key)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{getUuid:()=> '12345678-abcd-1234-1234-123456789012'},
  getCoachIQSettings:()=>({teams:['Blue']}),
  requireLiveGameTeamAccess_(team){if(staff.blocked||team!=='Blue')throw Error('denied')}
 });
 vm.runInContext(fs.readFileSync('OfflineGameService.gs','utf8'),ctx);
 const data={action:'start',team:'Blue',seq:1,stats:{opponent:'East',period:'Quarter 1',values:Array(14).fill(0),players:['private']}};
 return {call:ctx.coachIQStaffBoard,staff,data};
}
test('board restricts viewing and updates, drops player data and expires on stop',()=>{
 const {call,staff,data}=fixture(),room=call(data),watch={action:'watch',code:room.code};
 staff.email='viewer@school.edu';
 const view=call(watch);
 assert.equal(view.stats.players,undefined);
 assert.equal(view.token,undefined);
 const update={...data,...room,action:'update',seq:2};
 assert.throws(()=>call(update),/original tracker/);
 staff.blocked=true;
 assert.throws(()=>call(watch),/denied/);
 staff.blocked=false;
 staff.email='coach@school.edu';
 assert.throws(()=>call({...update,token:'wrong'}),/original tracker/);
 update.stats.values[0]=3;
 call(update);
 assert.equal(call(watch).stats.values[0],3);
 assert.throws(()=>call(update),/Invalid update/);
 call({...room,action:'stop'});
 assert.throws(()=>call(watch),/unavailable/);
});
test('rejects unconfigured accounts, unknown teams, and invalid stats',()=>{
 const {call,staff,data}=fixture();
 assert.throws(()=>call({...data,team:'Red'}),/configured team/);
 data.stats.values[0]='bad';
 assert.throws(()=>call(data),/scoreboard/);
 staff.configured=false;
 assert.throws(()=>call(data),/staff accounts/);
});
