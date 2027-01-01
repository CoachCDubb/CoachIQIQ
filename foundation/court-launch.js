// The installed iPad shell hosts the same Program pages as Safari.
export const nativeScoring=()=>!!globalThis.webkit?.messageHandlers?.program &&
 !!globalThis.navigator?.userAgent?.includes('CoachSenseGameDay/35');

export const launchLabels={
 solo:'Start game · 1 iPad',
 crew:'Start game · 2–8 iPads',
 resume:'Resume game'
};
