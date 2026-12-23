import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { importPKCS8, SignJWT } from 'npm:jose@5.9.6';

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

const cleanText = (value: unknown, max = 120) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/<[^>]*>/g, '').trim().slice(0, max) : '';

const isHttpsUrl = (value: unknown) => {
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
  if (!/^Bearer\\s.+/.test(auth)) return json(req, 401, { error: 'Authentication required' });

  const length = Number(req.headers.get('content-length') || 0);
  if (length > 32_000) return json(req, 413, { error: 'Request too large' });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(req, 400, { error: 'Invalid request' });
  }
  const pageId = cleanText(body.pageId, 80);
  const canonicalUrl = typeof body.canonicalUrl === 'string' ? body.canonicalUrl : '';
  if (!pageId || !isHttpsUrl(canonicalUrl)) return json(req, 400, { error: 'Invalid profile address' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceKey) return json(req, 503, { error: 'Wallet setup is not available' });

  try {
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const token = auth.slice(7);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json(req, 401, { error: 'Invalid session' });

    const { data: page, error: pageError } = await admin
      .from('siraty_pages')
      .select('id,user_id,display_name,headline,avatar_url,location,instapay,username')
      .eq('id', pageId)
      .eq('user_id', authData.user.id)
      .maybeSingle();
    if (pageError || !page) return json(req, 404, { error: 'Profile not found' });

    const { data: account } = await admin.from('accounts').select('plan,pro_lifetime').eq('id', authData.user.id).maybeSingle();
    if (account?.plan !== 'pro' && !account?.pro_lifetime) return json(req, 403, { error: 'This feature is not available' });

    const { count } = await admin.from('wallet_pass_requests').select('id', { count: 'exact', head: true })
      .eq('user_id', authData.user.id).gte('created_at', new Date(Date.now() - 60_000).toISOString());
    if ((count ?? 0) >= 5) return json(req, 429, { error: 'Please try again shortly' });
    await admin.from('wallet_pass_requests').insert({ user_id: authData.user.id, page_id: pageId });

    const issuerId = Deno.env.get('GOOGLE_WALLET_ISSUER_ID') || '';
    const serviceEmail = Deno.env.get('GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL') || '';
    const privateKey = (Deno.env.get('GOOGLE_WALLET_PRIVATE_KEY') || '').replace(/\\n/g, '\n');
    if (!issuerId || !serviceEmail || !privateKey) return json(req, 503, { error: 'Wallet setup is pending' });

    const heroUrl = isHttpsUrl(page.avatar_url) ? page.avatar_url : undefined;
    const classId = `${issuerId}.siraty_generic`;
    const objectId = `${issuerId}.${page.username}-${pageId.slice(0, 8)}`;
    const genericClass = {
      id: classId,
      issuerName: { defaultValue: { language: 'en-US', value: 'Siraty' } },
      programName: { defaultValue: { language: 'en-US', value: 'Siraty Digital Card' } },
      reviewStatus: 'UNDER_REVIEW',
    };
    const genericObject = {
      id: objectId,
      classId,
      state: 'ACTIVE',
      reviewStatus: 'UNDER_REVIEW',
      heroImage: heroUrl ? { sourceUri: { uri: heroUrl } } : undefined,
      cardTitle: { defaultValue: { language: 'en-US', value: 'Siraty Card' } },
      header: { defaultValue: { language: 'en-US', value: cleanText(page.display_name, 80) || 'Siraty' } },
      subheader: { defaultValue: { language: 'en-US', value: cleanText(page.headline, 120) } },
      textModulesData: [
        { id: 'profile', header: 'Profile', body: canonicalUrl.slice(0, 2048) },
        page.location ? { id: 'location', header: 'Location', body: cleanText(page.location, 80) } : null,
        page.instapay ? { id: 'instapay', header: 'InstaPay', body: cleanText(page.instapay, 80) } : null,
      ].filter(Boolean),
      linksModuleData: { uris: [{ uri: canonicalUrl, description: { defaultValue: { language: 'en-US', value: 'Open profile' } } }] },
    };

    const key = await importPKCS8(privateKey, 'RS256');
    const now = Math.floor(Date.now() / 1000);
    const jwt = await new SignJWT({ iss: serviceEmail, aud: 'google', typ: 'savetowallet', payload: { genericObjects: [genericObject], genericClasses: [genericClass] } })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuedAt(now)
      .setExpirationTime(now + 15 * 60)
      .sign(key);
    return json(req, 200, { saveUrl: `https://pay.google.com/gp/v/save/${jwt}`, expiresAt: new Date((now + 15 * 60) * 1000).toISOString() });
  } catch {
    return json(req, 500, { error: 'Could not prepare wallet card' });
  }
});
