// The installed iPad shell hosts the same Program pages as Safari.
export const nativeScoring=()=>!!globalThis.webkit?.messageHandlers?.program &&
 !!globalThis.navigator?.userAgent?.includes('CoachSenseGameDay/35');

export const launchLabels={
 solo:'Start game · 1 iPad',
 crew:'Start game · 2–8 iPads',
 resume:'Resume game'
};

// Search must use the same scoring surface as the schedule. A new basketball
// fixture still needs the coach's choice of one or several iPads.
export function nativeMatch(g,sport,fieldFixture){
 if(g.us!=null)return null;
 if(sport==='football')return g.id===fieldFixture?['Resume on iPad','fb-resume']:['Start on iPad','fb-field'];
 if(g.crew?.ipad)return [launchLabels.resume,'ipad-game'];
 return g.crew?null:['Choose iPads','show-game'];
}
