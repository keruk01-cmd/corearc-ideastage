import reviewedBuildings from './reviewed-buildings.json' with {type:'json'};
import sketchPrecedents from './sketch-precedents.json' with {type:'json'};

const normalizeTitle=text=>text.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const genericTitles=new Set(['Terraced house','Youth association building','House of Culture','Church of the Cross']);
const reviewedTitles=[...reviewedBuildings,...sketchPrecedents].map(record=>({
 record,names:[record.ko,genericTitles.has(record.title)?'Aalto '+record.title:record.title].map(normalizeTitle)
}));

// A catalogue match is a lead. Only a provider-returned source may become a citation.
export function reviewedBuildingReferences(prompt){
 if(!/재현|복원|비교|찾아|검색|recreat|reproduc|reconstruct|compar|search|look up/i.test(prompt)||
    /스타일|영감|느낌|inspired|in the style|검색\s*(없이|하지)|without (?:web )?search/i.test(prompt))return [];
 const query=normalizeTitle(prompt);
 return reviewedTitles.filter(({names})=>names.some(name=>
  /[가-힣]/.test(name)
   ?new RegExp([...name.replaceAll(' ','')].join('\\s*')+(/[a-z0-9]$/.test(name)?'(?![a-z0-9])':'')).test(query)
   :(' '+query+' ').includes(' '+name+' ')
 )).slice(0,2).map(({record:{ko,...lead}})=>lead);
}

// Record provider-returned source pages, never URLs invented inside model prose.
export function buildingSources(response){
 const found=new Map();
 const add=(url,title)=>{
  if(typeof url!=='string'||url.length>2048||found.size>=24)return;
  try{const page=new URL(url);if(!['http:','https:'].includes(page.protocol)||page.username||page.password)return;
   if(!found.has(page.href))found.set(page.href,{url:page.href,title:String(title||page.hostname).slice(0,180)});
  }catch{}
 };
 const output=response.output||[];
 for(const item of output)if(item.type==='message'){
  for(const content of item.content||[])for(const a of content.annotations||[])if(a.type==='url_citation')add(a.url,a.title);
 }
 for(const item of output){
  if(item.type==='web_search_call'){
   for(const hit of item.results||[])add(hit.source_website_url||hit.url,hit.title);
   for(const hit of item.action?.sources||[])add(hit.url,hit.title);
  }
 }
 return [...found.values()];
}

export function explicitBuildingResearch(prompt){
 if(/스타일|영감|느낌|inspired|in the style/i.test(prompt))return false;
 return /실존.{0,8}(건물|건축)|실제.{0,8}(건물|건축)|빌라\s*사보[아와]|villa\s*savoye|fallingwater|낙수장|(평면|floor plan).{0,12}(단면|section).{0,12}(참고|검색|find|search)/i.test(prompt);
}
export function checkResearch(data,expected){
 if(expected&&(!data.output?.some(item=>item.type==='web_search_call'&&(!item.status||item.status==='completed'))||!buildingSources(data).length))throw Error('research_missing');
}
