// Plateful sign-in helper, for Cloudflare Workers (free plan).
// It swaps a Google sign-in for short-lived, read-only tokens. It never sees health data and stores nothing:
// the long-lived key is locked (AES-GCM) and handed back to the phone, and only this helper can unlock it.
// Needs one secret in Cloudflare: GOOGLE_SECRET, the Google client secret. Never put that value in this file.
const CLIENT = '274773811762-ascecuokalk8aeuj1mjm66hhih6ohosd.apps.googleusercontent.com';
const ORIGIN = 'https://dschwebs82.github.io', APP = ORIGIN + '/plateful/';

const b64 = a => btoa(String.fromCharCode(...a)), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const keyOf = async env => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('plateful-seal:' + env.GOOGLE_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(env, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(env), new TextEncoder().encode(text)));
  return b64(iv) + '.' + b64(c);
}
async function unseal(env, s) {
  try { const [iv, c] = String(s).split('.').map(un64); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await keyOf(env), c)); } catch (e) { return null; }
}
async function google(path, body) {
  const r = await fetch('https://oauth2.googleapis.com/' + path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
  return { ok: r.ok, j: await r.json().catch(() => ({})) };
}

export default {
  async fetch(req, env) {
    const head = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
    const say = (o, status = 200) => Response.json(o, { status, headers: head }), path = new URL(req.url).pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    if (req.method === 'GET' && path === '/') return say({ plateful: 'helper', ready: !!env.GOOGLE_SECRET });
    if (req.method !== 'POST' || req.headers.get('Origin') !== ORIGIN) return say({ error: 'not_allowed' }, 403);
    if (!env.GOOGLE_SECRET) return say({ error: 'no_secret' }, 500);
    const b = await req.json().catch(() => ({})), id = { client_id: CLIENT, client_secret: env.GOOGLE_SECRET };

    if (path === '/start') {
      if (!b.code || ![APP, 'postmessage'].includes(b.redirect)) return say({ error: 'bad_request' }, 400);
      const { ok, j } = await google('token', { ...id, grant_type: 'authorization_code', code: b.code, redirect_uri: b.redirect, ...(b.verifier ? { code_verifier: b.verifier } : {}) });
      if (!ok) return say({ error: j.error || 'google' }, 400);
      return say({ token: j.access_token, secs: j.expires_in, scope: j.scope, keep: j.refresh_token ? await seal(env, j.refresh_token) : null });
    }
    const refresh = await unseal(env, b.keep);
    if (!refresh) return say({ error: 'invalid_grant' }, 400);
    if (path === '/refresh') {
      const { ok, j } = await google('token', { ...id, grant_type: 'refresh_token', refresh_token: refresh });
      return ok ? say({ token: j.access_token, secs: j.expires_in }) : say({ error: j.error || 'google' }, j.error === 'invalid_grant' ? 400 : 502);
    }
    if (path === '/stop') { await google('revoke', { token: refresh }); return say({ ok: true }); }
    return say({ error: 'not_found' }, 404);
  }
};
