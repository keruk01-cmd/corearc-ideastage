import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair, SignJWT, jwtVerify} from 'jose';
import {ChatGPTAuth} from '../server/chatgpt-auth.mjs';
import {completedResponse} from '../server/response-stream.mjs';
const origin = 'http://127.0.0.1:8789';
async function fixture(overrides = {}) {
  const {publicKey, privateKey} = await generateKeyPair('RS256');
  let claims = {}, calls = 0, saved;
  const auth = new ChatGPTAuth({hostId: 'urn:uuid:00000000-0000-4000-8000-000000000000', origin,
    saveRegistration: value => {saved = value;},
    verify: (token, options) => jwtVerify(token, publicKey, options),
    fetchImpl: async (url, options) => {
      calls++;
      if (url.endsWith('/models')) return Response.json({models: [{slug: 'fixture-model', display_name: 'Fixture model', visibility: 'list'}, {slug: 'hidden', display_name: 'Hidden', visibility: 'hide'}]});
      assert.equal(options.body.get('redirect_uri'), origin + '/auth/callback');
      assert.equal(options.body.get('client_id'), 'oaiapp_fixture');
      const token = await new SignJWT({nonce: auth.pendingNonce, ...claims}).setProtectedHeader({alg: 'RS256'}).setIssuer('https://auth.openai.com').setSubject('fixture-subject').setAudience('oaiapp_fixture').setIssuedAt().setExpirationTime('1h').sign(privateKey);
      return Response.json({id_token: token, access_token: 'fixture-token-not-real', token_type: 'Bearer', expires_in: 3600, scope: 'resource.invoke chatgpt.tokens.use.direct', ...overrides});
    }});
  const begin = () => {const url = new URL(auth.begin());auth.pendingNonce = url.searchParams.get('nonce');return new URLSearchParams({code: 'fixture-code', state: url.searchParams.get('state'), client_id: 'oaiapp_fixture'});};
  return {auth, begin, setClaims: value => {claims = value;}, get calls() {return calls;}, get saved() {return saved;}};
}
test('OAuth PKCE uses loopback, stable host and separate browser cookie', async () => {
  const {auth} = await fixture();const url = new URL(auth.begin());
  assert.equal(url.origin, 'https://auth.openai.com');assert.equal(url.searchParams.get('client_id'), 'dynamic_agent_client');
  assert.equal(url.searchParams.get('redirect_uri'), origin + '/auth/callback');assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(auth.authorized(auth.cookie()));assert.ok(!auth.authorized('ideation_session=wrong'));
  assert.notEqual(new URL(auth.begin()).searchParams.get('state'), url.searchParams.get('state'));
});
test('invalid state, expiry and refusal never exchange a token', async () => {
  const f = await fixture();const params = f.begin();params.set('state', 'wrong');await assert.rejects(f.auth.callback(params));assert.equal(f.calls, 0);
  const expired = f.begin();f.auth.pending.expiresAt = 0;await assert.rejects(f.auth.callback(expired));
  const denied = f.begin();denied.set('error', 'access_denied');await assert.rejects(f.auth.callback(denied));assert.equal(f.calls, 0);
});
test('signed ID token and permission yield safe status, no persisted tokens, replay rejected', async () => {
  const f = await fixture();const params = f.begin();await f.auth.callback(params);
  assert.equal(f.auth.status().connected, true);assert.equal(f.auth.status().models.length, 1);
  assert.deepEqual(f.saved, {clientId: 'oaiapp_fixture', subject: 'fixture-subject'});
  assert.ok(!JSON.stringify(f.auth.status()).includes('fixture-token'));
  assert.equal(new URL(f.auth.begin()).searchParams.get('client_id'), 'oaiapp_fixture');
  await assert.rejects(f.auth.callback(params));assert.throws(() => f.auth.select('hidden'));
  const cookie = f.auth.cookie();await f.auth.logout();assert.equal(f.auth.status().connected, false);assert.ok(!f.auth.authorized(cookie));assert.throws(() => f.auth.accessToken());
});
test('wrong nonce and missing plan permission reject otherwise signed credentials', async () => {
  const f = await fixture();f.setClaims({nonce: 'wrong'});await assert.rejects(f.auth.callback(f.begin()));assert.equal(f.auth.status().connected, false);
  const noPlan = await fixture({scope: 'openid email'});await assert.rejects(noPlan.auth.callback(noPlan.begin()));assert.equal(noPlan.calls, 1);
});
test('SSE handles split UTF-8 and CRLF; rejects missing completion and terminal failures', async () => {
  const completed = {status: 'completed', output: [{content: [{type: 'output_text', text: '한글'}]}]};
  const bytes = new TextEncoder().encode('event: response.completed\r\ndata: ' + JSON.stringify({type: 'response.completed', response: completed}) + '\r\n\r\n');
  const stream = new ReadableStream({start(c) {for (const b of bytes)c.enqueue(new Uint8Array([b]));c.close();}});
  assert.deepEqual(await completedResponse(new Response(stream)), completed);
  await assert.rejects(completedResponse(new Response('data: {"type":"response.output_text.delta","delta":"partial"}\n\n')));
  await assert.rejects(completedResponse(new Response('data: {"type":"response.failed"}\n\n')));
});
