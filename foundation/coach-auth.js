// Native credentials live for one Firebase operation. Never persist the bridge reply.
export async function providers(bridge){
 try{
  const result=await bridge('providers');
  return ['google','apple'].filter(p=>Array.isArray(result)&&result.includes(p));
 }catch{return [];} // Build 102 predates the provider bridge.
}
export async function credential(provider,bridge,google,apple){
 if(!['google','apple'].includes(provider))throw failure('unavailable');
 let data;
 try{data=await bridge('authenticate',{provider});}
 catch{throw failure('failed');}
 if(data?.error==='cancelled')throw failure('cancelled');
 if(typeof data?.idToken!=='string'||!data.idToken)throw failure('failed');
 if(provider==='google')return google(data.idToken);
 if(typeof data.rawNonce!=='string'||!data.rawNonce)throw failure('failed');
 return apple({idToken:data.idToken,rawNonce:data.rawNonce});
}
function failure(reason){return Object.assign(Error(),{code:'coach/'+reason});}
export function signInHelp(code,google=false,external=false){
 switch(code){
 case 'auth/too-many-requests':return 'Too many attempts. Sign-in is temporarily paused. Wait before trying again. If you reset your password already, keep the new one.';
 case 'auth/invalid-email':return 'Check the spelling of your email address.';
 case 'auth/wrong-password':case 'auth/user-not-found':case 'auth/invalid-credential':case 'auth/invalid-login-credentials':
  if(external)return 'We could not verify this sign-in. Use your original account or contact your program administrator.';
  return 'Check your email and CoachSense password. '+(google?'Used Google before? Choose Continue with Google.':'If you used Google before, use Safari or request a CoachSense password with the same email.');
 case 'auth/credential-already-in-use':case 'auth/account-exists-with-different-credential':case 'auth/email-already-in-use':
  return 'This email or sign-in belongs to another account. Sign in the way you first joined. Keep your existing program.';
 case 'auth/provider-already-linked':return 'This sign-in method is already connected.';
 case 'auth/operation-not-allowed':return 'This sign-in option is unavailable. Use your original sign-in method or contact your administrator.';
 case 'auth/requires-recent-login':return 'Sign out, sign back in and then connect this sign-in method.';
 case 'auth/network-request-failed':return 'Connect to the internet to sign in. Check your Wi-Fi and try once more.';
 case 'auth/popup-blocked':return 'Allow pop-ups for this site to continue with Google.';
 case 'auth/weak-password':return 'Choose a longer CoachSense password.';
 case 'auth/popup-closed-by-user':case 'coach/cancelled':return 'Sign-in cancelled. No changes made.';
 default:return 'Could not finish sign-in. Check your connection and try again later.';
 }
}
// Short client-side pauses prevent double taps. Firebase controls the actual limit.
export function loginGate(now=Date.now){
 let busy=false,until=0,resetUntil=0;
 return async(kind,task)=>{
  if(busy)return 'One sign-in is already in progress.';
  if(now()<until)return signInHelp('auth/too-many-requests');
  if(kind==='reset'&&now()<resetUntil)return 'Check your inbox and spam folder. Wait a minute before requesting another email.';
  busy=true;
  try{
   const result=await task();
   if(kind==='reset')resetUntil=now()+60000;
   return result;
  }catch(e){
   if(e.code==='auth/too-many-requests')until=now()+60000;
   throw e;
  }finally{busy=false;}
 };
}
