// Native keeps the original approved peer and room only for this session.
// A cold launch, stopped room or earlier build must use manual pairing.
export async function retryApproved(native) {
 try { if(await native('reconnect')==='retrying')return true; } catch {}
 await native('stop').catch(()=>{});
 return false;
}
export function fresh(last,limit,now=Date.now()){
 return now>=last&&now-last<limit;
}
export function age(last,now=Date.now()){
 const seconds=Math.floor((now-last)/1000);
 if(seconds<0||!last)return 'Waiting for a reply';
 if(seconds<2)return 'Just now';
 return seconds<60?seconds+' seconds ago':Math.floor(seconds/60)+' min ago';
}
