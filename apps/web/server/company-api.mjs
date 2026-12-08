import {handleAPI} from './model-api.mjs';

// Explicit server configuration only. Credentials never enter the browser.
export async function handleCompanyAPI(request, env, options) {
 const url = new URL(request.url);
 if(url.pathname === '/api/chatgpt/status' && request.method === 'GET') {
  const model = env.OPENAI_MODEL || 'gpt-6.2-astra';
  return Response.json({mode:'company',localChatGPT:false,connected:!!env.OPENAI_API_KEY && !!env.DB,account:'',model,models:[{id:model,name:model}]},{headers:{'Cache-Control':'no-store'}});
 }
 if(url.pathname.startsWith('/api/chatgpt/')) return Response.json({error:'회사 연결은 서버에서 관리합니다.'},{status:404});
 const headers = new Headers(request.headers);
 // Never trust a browser-supplied account identity in the shared company mode.
 headers.set('oai-authenticated-user-id','company-shared');
 return handleAPI(new Request(request,{headers}),env,options);
}
