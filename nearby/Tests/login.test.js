import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providers,credential,loginGate,signInHelp} from '../../foundation/coach-auth.js';

test('102 and browsers without a bridge cannot advertise native methods',async()=>{
 assert.deepEqual(await providers(async()=>{throw Error();}),[]);
 assert.deepEqual(await providers(async()=>['apple','fake','apple']),['apple']);
 assert.deepEqual(await providers(async()=>['google','apple']),['google','apple']);
});
test('each native reply maps once to the correct Firebase provider',async()=>{
 const bridge=async(op,{provider})=>{
  assert.equal(op,'authenticate');
  return {idToken:provider,rawNonce:'test'};
 };
 assert.equal(await credential('google',bridge,t=>t),'google');
 assert.deepEqual(await credential('apple',bridge,null,t=>t),{idToken:'apple',rawNonce:'test'});
 await assert.rejects(credential('apple',async()=>({idToken:'incomplete'})),{code:'coach/failed'});
 await assert.rejects(credential('google',async()=>({error:'cancelled'})),{code:'coach/cancelled'});
});
test('double taps, reset retries and provider throttling do not submit twice',async()=>{
 let now=100,n=0;
 const run=loginGate(()=>now);
 const tap=()=>run('reset',async()=>++n);
 await Promise.all([tap(),tap()]);
 assert.equal(n,1);
 assert.match(await tap(),/inbox/);
 await assert.rejects(run('password',async()=>{throw {code:'auth/too-many-requests'};}));
 assert.match(await run('password',()=>++n),/temporarily paused/);
 now+=61000;
 await tap();
 assert.equal(n,2);
});
test('recovery instructions match available methods and preserve existing accounts',()=>{
 assert.doesNotMatch(signInHelp('auth/invalid-credential',false),/Continue with Google/);
 assert.match(signInHelp('auth/invalid-credential',true),/Continue with Google/);
 assert.match(signInHelp('auth/credential-already-in-use'),/existing program/);
 assert.doesNotMatch(signInHelp('auth/invalid-credential',true,true),/password/);
});
