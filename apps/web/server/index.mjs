import {handleAPI} from './model-api.mjs';
import {handleCompanyAPI} from './company-api.mjs';
export default {async fetch(request,env){if(new URL(request.url).pathname.startsWith('/api/'))return (env.AI_CONNECTION_MODE==='company'?handleCompanyAPI:handleAPI)(request,env);return env.ASSETS.fetch(request);}};
