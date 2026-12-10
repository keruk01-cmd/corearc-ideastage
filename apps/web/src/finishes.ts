export const finishes = {
 plaster: {label:'백색 미장',color:'#e8e8e6',roughness:.94,metalness:0,opacity:1},
 concrete: {label:'콘크리트',color:'#aaa8a2',roughness:.98,metalness:0,opacity:1},
 brick: {label:'벽돌',color:'#aa604b',roughness:.93,metalness:0,opacity:1},
 timber: {label:'목재',color:'#bd9467',roughness:.76,metalness:0,opacity:1},
 metal: {label:'금속',color:'#aeb3b8',roughness:.32,metalness:.65,opacity:1},
 glass: {label:'유리',color:'#adcbd2',roughness:.14,metalness:.08,opacity:.44}
} as const;
export type Finish={kind:keyof typeof finishes;color:string;opacity?:number;roughness?:number;ior?:number};
export type Finishes=Record<string,Finish>;
export const defaultFinish:Finish={kind:'plaster',color:finishes.plaster.color};
