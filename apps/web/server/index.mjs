import {handleAPI} from './model-api.mjs';
export default {async fetch(request,env){if(new URL(request.url).pathname.startsWith('/api/'))return handleAPI(request,env);return env.ASSETS.fetch(request);}};
