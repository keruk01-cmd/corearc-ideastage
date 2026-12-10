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
