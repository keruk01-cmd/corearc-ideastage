// Product preference, not a cross-model benchmark. Unknown families retain catalog order.
const families=['astra','sol','terra','luna'];
function key(id){
 const match=/^gpt-(\d+(?:\.\d+)?)-(astra|sol|terra|luna)(?:-|$)/.exec(id);
 return match?{family:families.indexOf(match[2]),version:Number(match[1])}:{family:families.length,version:0};
}
export function orderedModels(models){return [...models].sort((a,b)=>{const x=key(a.id),y=key(b.id);return x.family-y.family||y.version-x.version;});}
export function defaultModel(models){return orderedModels(models)[0]?.id||'';}
