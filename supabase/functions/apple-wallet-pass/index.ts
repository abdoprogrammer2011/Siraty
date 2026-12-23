import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const allowedOrigins = new Set(
  (Deno.env.get('ALLOWED_APP_ORIGINS') || '').split(',').map((v) => v.trim()).filter(Boolean)
);
const cors = (req: Request) => {
  const origin = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': allowedOrigins.has(origin) ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
};
const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
const clean = (value: unknown, max = 120) => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/<[^>]*>/g, '').trim().slice(0, max)
  : '';
const httpsUrl = (value: unknown) => {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.hash;
  } catch {
    return false;
  }
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Method not allowed' });
  const auth = req.headers.get('Authorization') || '';
  if (!/^Bearer\s.+/.test(auth)) return json(req, 401, { error: 'Authentication required' });
  if (Number(req.headers.get('content-length') || 0) > 32_000) return json(req, 413, { error: 'Request too large' });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(req, 400, { error: 'Invalid request' }); }
  const pageId = clean(body.pageId, 80);
  const canonicalUrl = typeof body.canonicalUrl === 'string' ? body.canonicalUrl : '';
  if (!pageId || !httpsUrl(canonicalUrl)) return json(req, 400, { error: 'Invalid profile address' });

  const url = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const signingUrl = Deno.env.get('APPLE_WALLET_SIGNING_SERVICE_URL') || '';
  const signingToken = Deno.env.get('APPLE_WALLET_SIGNING_SERVICE_TOKEN') || '';
  if (!url || !serviceKey) return json(req, 503, { error: 'Wallet setup is not available' });
  if (!signingUrl || !signingToken) return json(req, 503, { error: 'Wallet setup is pending' });

  try {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(auth.slice(7));
    if (authError || !authData.user) return json(req, 401, { error: 'Invalid session' });
    const { data: page, error: pageError } = await admin
      .from('siraty_pages')
      .select('id,user_id,username,display_name,headline,location,instapay,avatar_url')
      .eq('id', pageId).eq('user_id', authData.user.id).maybeSingle();
    if (pageError || !page) return json(req, 404, { error: 'Profile not found' });
    const { data: account } = await admin.from('accounts').select('plan,pro_lifetime').eq('id', authData.user.id).maybeSingle();
    if (account?.plan !== 'pro' && !account?.pro_lifetime) return json(req, 403, { error: 'This feature is not available' });

    const { count } = await admin.from('wallet_pass_requests').select('id', { count: 'exact', head: true })
      .eq('user_id', authData.user.id).gte('created_at', new Date(Date.now() - 60_000).toISOString());
    if ((count ?? 0) >= 5) return json(req, 429, { error: 'Please try again shortly' });
    await admin.from('wallet_pass_requests').insert({ user_id: authData.user.id, page_id: pageId });

    const signerResponse = await fetch(signingUrl, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${signingToken}`, 'Content-Type': 'application/json' },
      redirect: 'error',
      body: JSON.stringify({
        canonicalUrl,
        name: clean(page.display_name, 80),
        headline: clean(page.headline, 120),
        location: clean(page.location, 80),
        instapay: clean(page.instapay, 80),
        avatarUrl: httpsUrl(page.avatar_url) ? page.avatar_url : null,
        username: clean(page.username, 32),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!signerResponse.ok) return json(req, 502, { error: 'Wallet pass is temporarily unavailable' });
    const signed = await signerResponse.json();
    if (typeof signed?.pkpassBase64 !== 'string' || signed.pkpassBase64.length > 12_000_000) {
      return json(req, 502, { error: 'Wallet pass is temporarily unavailable' });
    }
    return json(req, 200, {
      pkpassBase64: signed.pkpassBase64,
      fileName: /^[A-Za-z0-9_.-]+\.pkpass$/.test(signed.fileName || '') ? signed.fileName : `siraty-${clean(page.username, 32)}.pkpass`,
    });
  } catch {
    return json(req, 500, { error: 'Could not prepare wallet pass' });
  }
});
