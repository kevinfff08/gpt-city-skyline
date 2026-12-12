// Original line icons and construction illustrations, rendered at native UI resolution.
const paths={
 menu:'M4 6h16M4 12h16M4 18h16',
 close:'M6 6l12 12M6 18L18 6',
 down:'M6 9l6 6 6-6',
 people:'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8ZM2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 5a3.5 3.5 0 0 1 0 7M18 15q4 1 4 6',
 cash:'M2 6h20v13H2zM2 10q4 0 4-4M18 6q0 4 4 4M2 15q4 0 4 4M18 19q0-4 4-4M15 12.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 happy:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 14q4 6 8 0M9 9v1m6-1v1',
 sun:'M17 12A5 5 0 1 1 7 12a5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19',
 moon:'M21 14a9.6 9.6 0 0 1-11-11A9.6 9.6 0 1 0 21 14Z',
 save:'M4 3h13l4 4v14H3V3ZM7 3v6h9V3M7 21v-8h10v8',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9q0-3 3-3 3 0 3 3c0 3-3 2-3 5m0 3v.3',
 layers:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 chart:'M3 4v17h18M7 16v-4m5 4V9m5 7V5M6 8l6-4 4 1 5-3',
 budget:'M2 8l10-5 10 5v1H2ZM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 car:'M3 17v-5l2-6q0-1 2-1h10q2 0 2 1l2 6v5H3ZM4 11h16M6 14h2m8 0h2M5 17v2m14-2v2M2 9h2m16 0h2',
 focus:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
 undo:'M8 5l-5 5 5 5M3 10h11q7 0 7 6v2',
 inspect:'M4 3l6 17 3-7 7-3ZM13 13l7 7',
 camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 plus:'M5 12h14M12 5v14',
 minus:'M5 12h14',
 pause:'M8 5v14m8-14v14',
 play:'M6 4v16l13-8Z',
 fast:'M2 5v14l10-7ZM12 5v14l10-7Z',
 fastest:'M2 6v12l7-6ZM9 6v12l7-6ZM16 6v12l7-6Z',
 alert:'M12 3 2 21h20ZM12 10v4m0 3v.4',
 check:'M4 12l5 5 11-11',
 folder:'M2 20V5h8l2 3h10v12Z',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20',
 arrow:'M4 12h16m-7-7 7 7-7 7',
 pin:'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 export:'M4 15v6h16v-6M12 3v13M7 11l5 5 5-5',
 sound:'M3 9v6h4l5 4V5L7 9ZM16 8q4 4 0 8m3-11q7 7 0 14',
}
export function icon(name,size=20){
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','fast','fastest'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='pause'?3.6:1.8)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
export const logo='<svg width="38" height="38" viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#34d8c0"/><path d="M7 27V17l6-3v10l3-1V9l7-4v17l3 1V13l6 3v11l-12-4Z" fill="#112e39"/><path d="m7 31 13-4 12 4" fill="none" stroke="#112e39" stroke-width="2.8" stroke-linecap="round"/></svg>'
const art={
 roads:'<path fill="#8293a1" d="m2 25 18-22 15 6-18 22Z"/><path fill="#394c5d" d="M4 25 21 4l12 5-17 21Z"/><path d="m11 27 4-5m2-3 4-5m2-3 4-5" stroke="#ffd888" stroke-width="2"/><path d="M2 25v3l15 6 18-22V9L17 31Z" fill="#536578"/>',
 zones:'<path d="M2 21 18 13l16 8-16 9Z" fill="#62c684"/><path d="m2 21 16 9 16-9v4l-16 9L2 25Z" fill="#307e68"/><path d="M8 21V9l7-4 7 4v12l-7 4Z" fill="#9fe6a1"/><path d="M15 25V13l7-4v12Z" fill="#54b47e"/><path d="M8 9l7-4 7 4-7 4Z" fill="#d3f6b6"/><path d="M19 23V6l6-3 6 3v17l-6 3Z" fill="#68c0fc"/><path d="M25 26V9l6-3v17Z" fill="#338ac6"/><path d="m19 6 6-3 6 3-6 3Z" fill="#bce6ff"/>',
 utilities:'<path fill="#faac3e" d="m17 2-12 19h10l-4 13 18-21H19l5-11Z"/><path fill="#ffe588" d="M17 2 5 21h5L24 2Z"/><path fill="#59c9ff" d="M29 17c0 0-6 8-6 11a6 6 0 0 0 12 0c0-3-6-11-6-11"/><path d="M26 28q0 2 2 2" fill="none" stroke="#eafcff" stroke-width="2"/>',
 services:'<path fill="#a2b9cc" d="M3 12h30v19H3Z"/><path fill="#67879e" d="M5 15h26v12H5Z"/><path fill="#eff6fc" d="M10 5h16v26H10Z"/><path fill="#f56665" d="M16 8h4v4h4v4h-4v4h-4v-4h-4v-4h4Z"/><path fill="#5187ab" d="M14 31v-7h8v7Z"/>',
 parks:'<path fill="#509c61" d="m1 26 16-6 18 6-17 8Z"/><path fill="#805c3c" d="M12 26V12h3v14m8 2V14h3v14"/><path fill="#94d965" d="M13 2 4 15h4l-6 7h22l-5-7h3Z"/><path fill="#4aaf6b" d="M13 2v20h11l-5-7h3Z"/><circle cx="25" cy="17" r="8" fill="#bade68"/><path fill="#70ba60" d="M25 9a8 8 0 0 1 0 16Z"/>',
 transit:'<path fill="#207e9c" d="M4 11 16 4h14l3 4v15l-12 8H4Z"/><path fill="#5ae0ed" d="M4 11h17v18H4Z"/><path fill="#d4f6fa" d="m4 11 12-7h14l3 3-12 5Z"/><path fill="#295266" d="M6 14h13v8H6Zm17 0 8-5v7l-8 5Z"/><path stroke="#fff9bf" stroke-width="2.5" d="M6 26h3m7 0h3"/><path fill="#102e45" d="M6 29v3h4v-3m7 0v3h4v-3"/>',
 clear:'<path d="m8 23 4-17h11l3 12h5v8H7" fill="#ffae37"/><path d="M14 9h7l2 8H13Z" fill="#435c72"/><rect x="3" y="22" width="24" height="10" rx="5" fill="#747e84"/><path d="M8 27h14" stroke="#354559" stroke-width="4" stroke-linecap="round"/><path d="M28 18h4l3 13h-7Z" fill="#ffe08a"/>'
}
export const illustration=id=>'<svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">'+art[id]+'</svg>'
