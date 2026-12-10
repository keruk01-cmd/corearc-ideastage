const key=(model:string,effort:string,images:number)=>'ideastage-timing:'+model+':'+effort+':'+(images>16?'video':images>4?'many':images?'image':'text');
function history(k:string):number[]{try{return JSON.parse(localStorage.getItem(k)||'[]').filter((v:number)=>Number.isFinite(v)&&v>0);}catch{return [];}}
export function recordTime(model:string,effort:string,images:number,seconds:number){const k=key(model,effort,images);try{localStorage.setItem(k,JSON.stringify([...history(k).slice(-19),seconds]));}catch{}}
export function timeRange(model:string,effort:string,images:number){
 const samples=history(key(model,effort,images)).sort((a,b)=>a-b);
 const astra=model.toLowerCase().includes('astra');
 const base=effort==='none'||effort==='low'?[10,55]:effort==='medium'?[30,120]:effort==='high'?(astra?[100,320]:[55,210]):effort==='xhigh'?[140,440]:[180,540];
 const range=samples.length>=3?[samples[Math.floor((samples.length-1)*.15)]*.9,samples[Math.ceil((samples.length-1)*.85)]*1.1]:base.map(n=>Math.min(600,n+images*(effort==='high'?2:1)));
 return (samples.length>=3?'최근 기록 기준 ':'대략 ')+Math.max(5,5*Math.floor(range[0]/5))+'–'+Math.max(10,5*Math.ceil(range[1]/5))+'초';
}
