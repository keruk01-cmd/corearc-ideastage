// Local public OAuth client. Tokens stay in process memory; never in the PWA.
import {orderedModels,defaultModel} from '../src/model-catalog.mjs';
import {randomBytes, createHash} from 'node:crypto';
import {createRemoteJWKSet, jwtVerify} from 'jose';
const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const jwks = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks.json'));
const random = () => randomBytes(32).toString('base64url');
export class ChatGPTAuth {
  constructor({hostId, origin, registration = null, saveRegistration = () => {}, fetchImpl = fetch, verify = (token, options) => jwtVerify(token, jwks, options)}) {
    Object.assign(this, {hostId, origin, registration, saveRegistration, fetchImpl, verify});
    this.session = random();
    this.credentials = null;
    this.pending = null;
    this.models = [];
    this.model = '';
  }
  cookie() { return `ideation_session=${this.session}; HttpOnly; SameSite=Lax; Path=/`; }
  authorized(cookie) { return (cookie || '').split(';').some(v => v.trim() === `ideation_session=${this.session}`); }
  status() {
    const connected = !!this.credentials && this.credentials.expiresAt > Date.now() + 30000;
    return {localChatGPT: true, connected, account: connected ? this.credentials.email : '', models: connected ? this.models : [], model: this.model};
  }
  begin() {
    const state = random(), nonce = random(), verifier = random();
    const clientId = this.registration?.clientId || 'dynamic_agent_client';
    const redirectUri = this.origin + '/auth/callback';
    this.pending = {state, nonce, verifier, clientId, redirectUri, expiresAt: Date.now() + 600000};
    const params = new URLSearchParams({client_id: clientId, ext_agent_host_id: this.hostId, response_type: 'code', redirect_uri: redirectUri, scope: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct', resource, state, nonce, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url')});
    if (clientId === 'dynamic_agent_client') params.set('agent_name_hint', 'IDEATION STUDIO');
    return issuer + '/api/accounts/authorize?' + params;
  }
  async callback(params) {
    const pending = this.pending;
    if (!pending || params.getAll('state').length !== 1 || params.get('state') !== pending.state || pending.expiresAt < Date.now()) throw Error('invalid_callback');
    this.pending = null; // single-use, including declined consent
    if (params.has('error')) throw Error('consent_declined');
    const clientId = params.get('client_id') || pending.clientId;
    if (!/^oaiapp_[A-Za-z0-9_-]+$/.test(clientId) || (pending.clientId !== 'dynamic_agent_client' && clientId !== pending.clientId) || params.getAll('code').length !== 1 || !params.get('code')) throw Error('invalid_callback');
    const response = await this.fetchImpl(issuer + '/api/accounts/oauth/token', {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000), headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams({grant_type: 'authorization_code', client_id: clientId, code: params.get('code'), code_verifier: pending.verifier, redirect_uri: pending.redirectUri, resource})});
    if (!response.ok) throw Error('token_exchange');
    const tokens = await response.json();
    const {payload} = await this.verify(tokens.id_token, {issuer, audience: clientId, algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'iat', 'nonce']});
    if (payload.nonce !== pending.nonce || !payload.sub || (this.registration && payload.sub !== this.registration.subject)) throw Error('identity_mismatch');
    const scopes = new Set((tokens.scope || '').split(' '));
    if (!scopes.has('chatgpt.tokens.use.direct') || !scopes.has('resource.invoke') || !tokens.access_token || tokens.token_type?.toLowerCase() !== 'bearer' || !Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0) throw Error('plan_permission');
    const catalog = await this.fetchImpl(resource + '/models', {headers: {Authorization: `Bearer ${tokens.access_token}`}, redirect: 'error', signal: AbortSignal.timeout(20000)});
    if (!catalog.ok) throw Error('models');
    const data = await catalog.json();
    const models = (data.models || []).filter(m => m.visibility === 'list' && typeof m.slug === 'string' && typeof m.display_name === 'string').map(m => ({id: m.slug, name: m.display_name}));
    if (!models.length) throw Error('models');
    this.registration = {clientId, subject: payload.sub};
    await this.saveRegistration(this.registration);
    // Deliberately do not persist access/refresh/ID tokens in this demo runtime.
    this.credentials = {accessToken: tokens.access_token, email: payload.email || 'ChatGPT 계정', expiresAt: Date.now() + tokens.expires_in * 1000};
    this.models = orderedModels(models);
    this.model = defaultModel(models);
  }
  select(model) { if (!this.models.some(m => m.id === model)) throw Error('model'); this.model = model; }
  accessToken() { if (!this.status().connected) throw Error('login_required'); return this.credentials.accessToken; }
  async logout() {
    this.credentials = null; this.models = []; this.model = ''; this.pending = null; this.registration = null;
    await this.saveRegistration(null);
    this.session = random();
  }
}
