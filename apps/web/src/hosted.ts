import {createClient} from '@supabase/supabase-js';

export const hosted = import.meta.env.BASE_URL === '/ideastage/';
const url = 'https://flxwmafcbzrpwhtpnzzc.supabase.co';
const anon = import.meta.env.VITE_IDEASTAGE_ANON_KEY;
export const client = hosted ? createClient(url, anon, {auth:{storageKey:'ideastage-auth',flowType:'pkce'}}) : null;
let owner = '';
export function setWorkspaceOwner(id:string){owner=id;}
export function workspaceKey(name:string){
 if(hosted && !owner) throw Error('로그인이 필요합니다.');
 return hosted ? name+':'+owner : name;
}
export async function studioFetch(path:string, init:RequestInit={},expectedOwner?:string){
 if(!client)return fetch(path,init);
 const {data}=await client.auth.getSession();
 if(!data.session||(expectedOwner&&expectedOwner!==data.session.user.id))return new Response(null,{status:401});
 const headers=new Headers(init.headers);
 headers.set('Authorization','Bearer '+data.session.access_token);
 headers.set('apikey',anon);
 if(owner){const model=localStorage.getItem(workspaceKey('ideastage-model'));if(model&&!headers.has('x-ideastage-model'))headers.set('x-ideastage-model',model);}
 return fetch(url+'/functions/v1/ideastage'+path,{...init,headers});
}
