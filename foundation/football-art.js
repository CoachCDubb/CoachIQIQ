// Decorative only. Navigation keeps its visible labels and native buttons.
const paths={
 Home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
 Roster:'M16 21V19A7 6 0 0 0 2 19V21M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7M17 4Q22 7 17 10M18 14Q23 15 22 21',
 'Depth chart':'M8 3H16V8H8ZM12 8V12M5 16V12H19V16M2 16H8V21H2ZM16 16H22V21H16Z',
 Playbook:'M3 3H18V21H3Z M18 6H21V18H18 M6 15L14 7M9 7H14V12 M6 16A1 1 0 1 0 8 16A1 1 0 1 0 6 16',
 Analytics:'M3 4V21H21 M7 16V12M12 16V7M17 16V10 M6 7L11 3L17 6L21 3',
 Coordinator:'M3 4H21V20H3ZM6 15L10 11L13 14L18 8M14 8H18V12',
 Schedule:'M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M7 16H10',
 Staff:'M12 2 21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12 11 15 16 9',
 Settings:'M3 7H7M11 7H21M3 17H13M17 17H21M7 4H11V10H7ZM13 14H17V20H13Z',
 Track:'M3 12H7L10 4L14 20L17 12H21',
 Coach:'M3 4 8 9M8 4 3 9M6 20Q6 11 18 6M13 4 19 5 18 11M21 17A3 3 0 1 0 15 17A3 3 0 1 0 21 17',
 Drives:'M4 19H15Q22 19 22 13Q22 9 16 9H4M9 4 4 9 9 14',
 Stats:'M4 20V12H8V20ZM10 20V4H14V20ZM16 20V8H20V20Z',
 Players:'M8 3Q12 10 16 3L22 7 19 12 17 11V21H7V11L5 12 2 7Z'
};
export function footballIcon(name){
 return '<svg class="fb-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="'+paths[name]+'"/></svg>';
}
export const ballArt=`<svg class="fb-art" viewBox="0 0 320 192" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true" focusable="false">
 <g transform="rotate(-28 160 96)">
 <path d="M16 96C62-10 258-10 304 96C258 202 62 202 16 96Z" fill="currentColor" fill-opacity=".08"/>
 <path d="M16 96Q160 26 304 96M16 96Q160 120 304 96M16 96Q160 235 304 96"/>
 <path d="M65 48Q38 96 65 144M255 48Q282 96 255 144" stroke-width="13"/>
 <path d="M110 65Q160 56 210 65M120 55L123 73M136 52L138 71M152 51V70M168 51V70M184 52L182 71M200 55L197 73" stroke-linecap="round" stroke-width="5"/>
 </g></svg>`;
