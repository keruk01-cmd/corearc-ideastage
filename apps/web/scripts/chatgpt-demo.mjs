// A loopback-only app, never a remotely hosted token relay.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {ChatGPTAuth} from '../server/chatgpt-auth.mjs';
import {loginCompletePage} from '../server/login-complete.mjs';
import {handleAPI} from '../server/model-api.mjs';
import {localDatabase} from '../server/local-runtime.mjs';

const web = fileURLToPath(new URL('../', import.meta.url));
const referenceGuide=fs.readFileSync(new URL('../server/media-modeling.md',import.meta.url),'utf8');
const root = path.join(web, 'dist/client');
if (!fs.existsSync(path.join(root, 'index.html'))) throw Error('먼저 npm run build를 실행해 주세요.');
const local = path.resolve(web, '../../.local/chatgpt-demo');
fs.mkdirSync(local, {recursive: true});
const identityFile = path.join(local, 'registration.json');
let identity = fs.existsSync(identityFile) ? JSON.parse(fs.readFileSync(identityFile, 'utf8')) : {hostId: 'urn:uuid:' + randomUUID(), registration: null};
function saveIdentity() {
  const temp = identityFile + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(identity), {mode: 0o600});
  fs.renameSync(temp, identityFile);
}
saveIdentity();
const origin = 'http://127.0.0.1:8789';
const auth = new ChatGPTAuth({hostId: identity.hostId, origin, registration: identity.registration, saveRegistration(registration) {identity.registration = registration; saveIdentity();}});
const DB = localDatabase(path.join(local, 'trial.sqlite'));
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm'};
function send(res, status, data) {res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});res.end(JSON.stringify(data));}
const server = http.createServer(async (req, res) => {
  try {
    // Host validation prevents DNS rebinding; mutations also require exact Origin.
    if (req.headers.host !== '127.0.0.1:8789') return send(res, 403, {error: '로컬 주소로 접속해 주세요.'});
    const url = new URL(req.url, origin);
    if (req.method === 'POST' && req.headers.origin !== origin) return send(res, 403, {error: '출처가 일치하지 않습니다.'});
    if (url.pathname === '/auth/callback') {
      if (req.method !== 'GET' || !auth.authorized(req.headers.cookie)) return send(res, 403, {error: '로그인 브라우저를 확인해 주세요.'});
      try { await auth.callback(url.searchParams); } catch {return send(res, 400, {error: 'ChatGPT 연결을 완료하지 못했습니다. 앱에서 다시 로그인해 주세요. 기존 모델은 보존됩니다.'});}
      const completed=loginCompletePage(origin);res.writeHead(200,completed.headers);return res.end(completed.body);
    }
    if (url.pathname.startsWith('/api/')) {
      if (!auth.authorized(req.headers.cookie)) return send(res, 401, {error: '앱을 새로 열어 주세요.'});
      if (url.pathname === '/api/chatgpt/status' && req.method === 'GET') return send(res, 200, auth.status());
      if (url.pathname === '/api/chatgpt/login' && req.method === 'POST') {res.writeHead(303, {Location: auth.begin(), 'Cache-Control': 'no-store'});return res.end();}
      if (url.pathname === '/api/chatgpt/logout' && req.method === 'POST') {await auth.logout();res.setHeader('Set-Cookie', auth.cookie());return send(res, 200, auth.status());}
      if (url.pathname === '/api/chatgpt/model' && req.method === 'POST') {
        let body = ''; for await (const chunk of req) {body += chunk; if (body.length > 1024) return send(res, 413, {error: '입력이 너무 큽니다.'});}
        try {auth.select(JSON.parse(body).model);} catch {return send(res, 400, {error: '사용 가능한 모델을 선택해 주세요.'});}
        return send(res, 200, auth.status());
      }
      if (!auth.status().connected) return send(res, 401, {error: 'ChatGPT 로그인이 필요하거나 연결이 만료됐습니다. 입력은 보존됩니다.'});
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers)) if (value && !name.startsWith('oai-authenticated-user-')) headers.set(name, Array.isArray(value) ? value.join(',') : value);
      headers.set('oai-authenticated-user-id', auth.registration.clientId);
      const stop=new AbortController();res.once('close',()=>{if(!res.writableEnded)stop.abort();});const request = new Request(url, {signal:stop.signal,method: req.method, headers, ...(req.method !== 'GET' && req.method !== 'HEAD' ? {body: req, duplex: 'half'} : {})});
      const streaming=url.pathname==='/api/model-plan'&&req.headers.accept?.includes('application/x-ndjson');
      if(streaming){res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.write(JSON.stringify({type:'progress',phase:'planning',characters:0})+'\n');}
      const response = await handleAPI(request, {DB, OPENAI_API_KEY: auth.accessToken(), OPENAI_MODEL: auth.model, CHATGPT_PLAN: true},{referenceGuide,onProgress:streaming?(progress)=>{if(!res.destroyed)res.write(JSON.stringify({type:'progress',...progress})+'\n');}:undefined});
      if(streaming){res.end(JSON.stringify({type:'result',status:response.status,data:await response.json()})+'\n');return;}
      res.writeHead(response.status, Object.fromEntries(response.headers));return res.end(Buffer.from(await response.arrayBuffer()));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, {error: '지원하지 않는 요청입니다.'});
    const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, {error: '파일을 찾을 수 없습니다.'});
    res.setHeader('Set-Cookie', auth.cookie());
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Keep the origin on same-origin form POSTs. no-referrer makes navigation
    // POSTs use Origin: null in Chromium, which correctly fails our CSRF check.
    // Cross-origin navigation still sends no Referer; OAuth callback stays no-referrer.
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  } catch { if (!res.headersSent) send(res, 500, {error: '요청을 완료하지 못했습니다. 다시 연결해 주세요.'}); else res.end(); }
});
server.listen(8789, '127.0.0.1', () => console.log('IDEATION STUDIO local ChatGPT demo: ' + origin + '\nTokens stay in memory. Sign in again after restart or expiry.'));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {server.close();DB.close();process.exit(0);});
