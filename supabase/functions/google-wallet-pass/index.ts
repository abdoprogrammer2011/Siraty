import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { importPKCS8, SignJWT } from 'npm:jose@5.9.6';

const WALLET_ISSUER_ID = '3388000000023278532';
const FIXED_GENERIC_CLASS_ID = `${WALLET_ISSUER_ID}.siraty_profile_v1`;
const WALLET_API = 'https://walletobjects.googleapis.com/walletobjects/v1';
const WALLET_SCOPE = 'https://www.googleapis.com/auth/wallet_object.issuer';
const PUBLIC_ORIGIN = 'https://siraty-five.vercel.app';

const cors = (req: Request) => {
  const origin = req.headers.get('Origin') || '';
  const configured = (Deno.env.get('ALLOWED_APP_ORIGINS') || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  const allowed = new Set([
    ...configured,
    'https://siraty-five.vercel.app',
  ]);
  return {
    'Access-Control-Allow-Origin': allowed.has(origin) ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
};

const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

const cleanText = (value: unknown, max = 120) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/<[^>]*>/g, '').trim().slice(0, max) : '';

type WalletSigningKey = Awaited<ReturnType<typeof importPKCS8>>;

const logGoogleError = async (event: string, response: Response) => {
  const rawBody = await response.text();
  let error: unknown = rawBody;
  try {
    error = JSON.parse(rawBody);
  } catch {
    // Keep the response text when Google does not return JSON.
  }
  console.error(JSON.stringify({ event, status: response.status, error }));
};

const getGoogleAccessToken = async (serviceEmail: string, key: WalletSigningKey) => {
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({
    iss: serviceEmail,
    sub: serviceEmail,
    scope: WALLET_SCOPE,
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .setAudience('https://oauth2.googleapis.com/token')
    .sign(key);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    await logGoogleError('google-wallet-oauth-error', response);
    throw new Error('Google Wallet authorization failed');
  }
  const tokenData: unknown = await response.json();
  if (
    !tokenData || typeof tokenData !== 'object' ||
    !('access_token' in tokenData) || typeof tokenData.access_token !== 'string'
  ) {
    throw new Error('Google Wallet returned an invalid OAuth response');
  }
  return tokenData.access_token;
};

const syncGenericObject = async <T extends { id: string }>(accessToken: string, object: T) => {
  const objectUrl = `${WALLET_API}/genericObject/${encodeURIComponent(String(object.id))}`;
  const patchBody = JSON.stringify({ ...object, heroImage: null });
  const getResponse = await fetch(objectUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  });

  let method: 'PATCH' | 'POST';
  let url: string;
  if (getResponse.status === 404) {
    method = 'POST';
    url = `${WALLET_API}/genericObject`;
  } else if (getResponse.ok) {
    method = 'PATCH';
    url = objectUrl;
  } else {
    await logGoogleError('google-wallet-object-get-error', getResponse);
    throw new Error('Google Wallet object lookup failed');
  }

  let response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: method === 'PATCH' ? patchBody : JSON.stringify(object),
    signal: AbortSignal.timeout(8000),
  });

  if (method === 'POST' && response.status === 409) {
    method = 'PATCH';
    response = await fetch(objectUrl, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: patchBody,
      signal: AbortSignal.timeout(8000),
    });
  }

  if (!response.ok) {
    await logGoogleError('google-wallet-object-upsert-error', response);
    throw new Error('Google Wallet object upsert failed');
  }
  return method === 'POST' ? 'created' : 'updated';
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors(req) });
  }
  if (req.method !== 'POST') return json(req, 405, { error: 'Method not allowed' });
  const auth = req.headers.get('Authorization') || '';
  if (!/^Bearer\s+.+/.test(auth)) return json(req, 401, { error: 'Authentication required' });

  const length = Number(req.headers.get('content-length') || 0);
  if (length > 32_000) return json(req, 413, { error: 'Request too large' });
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json(req, 400, { error: 'Invalid request' });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json(req, 400, { error: 'Invalid request' });
  }
  const action = body.action === undefined ? 'create' : body.action;
  if (action !== 'create' && action !== 'patch' && action !== 'diagnostic') {
    return json(req, 400, { error: 'Invalid action' });
  }
  const pageId = cleanText(body.pageId, 80);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceKey) return json(req, 503, { error: 'Wallet setup is not available' });

  try {
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const token = auth.slice(7);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json(req, 401, { error: 'Invalid session' });

    const issuerId = Deno.env.get('GOOGLE_WALLET_ISSUER_ID') || '';
    const serviceEmail = Deno.env.get('GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL') || '';
    const privateKey = (Deno.env.get('GOOGLE_WALLET_PRIVATE_KEY') || '').replace(/\\n/g, '\n');
    if (action === 'diagnostic') {
      const { data: account, error: accountError } = await admin
        .from('accounts')
        .select('role')
        .eq('id', authData.user.id)
        .maybeSingle();
      if (accountError) return json(req, 500, { error: 'Could not verify diagnostic access' });
      if (account?.role !== 'admin') return json(req, 403, { error: 'Admin access required' });

      const checks = {
        issuerMatchesClass: issuerId === WALLET_ISSUER_ID,
        privateKeyParses: false,
        serviceAccountAuthenticated: false,
        genericClassReadable: false,
      };
      if (!serviceEmail || !privateKey) return json(req, 200, { ok: false, checks });

      let key: WalletSigningKey;
      try {
        key = await importPKCS8(privateKey, 'RS256');
        checks.privateKeyParses = true;
      } catch {
        console.error('Google Wallet diagnostic: service-account private key could not be parsed.');
        return json(req, 200, { ok: false, checks });
      }

      let accessToken: string;
      try {
        accessToken = await getGoogleAccessToken(serviceEmail, key);
        checks.serviceAccountAuthenticated = true;
      } catch {
        return json(req, 200, { ok: false, checks });
      }

      const classResponse = await fetch(
        `${WALLET_API}/genericClass/${encodeURIComponent(FIXED_GENERIC_CLASS_ID)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!classResponse.ok) {
        await logGoogleError('google-wallet-class-diagnostic-error', classResponse);
      } else {
        checks.genericClassReadable = true;
      }
      return json(req, 200, { ok: Object.values(checks).every(Boolean), checks });
    }

    if (!pageId) return json(req, 400, { error: 'Invalid page' });
    if (issuerId !== WALLET_ISSUER_ID || !serviceEmail || !privateKey) {
      return json(req, 503, { error: 'Wallet setup is not available' });
    }
    const { data: page, error: pageError } = await admin
      .from('siraty_pages')
      .select('id,user_id,display_name,headline,location,instapay,username,is_published,is_banned,noindex,maintenance')
      .eq('id', pageId)
      .eq('user_id', authData.user.id)
      .maybeSingle();
    if (pageError || !page) return json(req, 404, { error: 'Profile not found' });
    if (!page.is_published || page.is_banned || page.noindex || page.maintenance) {
      return json(req, 403, { error: 'Profile is not public' });
    }

    const { data: account } = await admin.from('accounts').select('plan,pro_lifetime').eq('id', authData.user.id).maybeSingle();
    if (account?.plan !== 'pro' && !account?.pro_lifetime) return json(req, 403, { error: 'This feature is not available' });

    if (action === 'create') {
      const requestWindow = new Date(Date.now() - 60_000).toISOString();
      const { count, error: rateError } = await admin.from('wallet_pass_requests')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', authData.user.id)
        .gte('created_at', requestWindow);
      if (rateError) {
        console.error('Google Wallet request rate-limit check failed.');
        return json(req, 503, { error: 'Wallet service is temporarily unavailable' });
      }
      if ((count ?? 0) >= 5) return json(req, 429, { error: 'Please try again shortly' });
      const { error: requestInsertError } = await admin.from('wallet_pass_requests').insert({
        user_id: authData.user.id,
        page_id: pageId,
      });
      if (requestInsertError) {
        console.error('Google Wallet request rate-limit record could not be saved.');
        return json(req, 503, { error: 'Wallet service is temporarily unavailable' });
      }
    }

    const canonicalUrl = `${PUBLIC_ORIGIN}/${encodeURIComponent(page.username)}`;
    const objectId = `${WALLET_ISSUER_ID}.siraty.${pageId.slice(0, 8)}`;
    const genericObject = {
      id: objectId,
      classId: FIXED_GENERIC_CLASS_ID,
      barcode: {
        type: 'QR_CODE',
        value: canonicalUrl,
        alternateText: 'Siraty profile',
      },
      cardTitle: { defaultValue: { language: 'en-US', value: 'Siraty Card' } },
      header: { defaultValue: { language: 'en-US', value: cleanText(page.display_name, 80) || 'Siraty' } },
      subheader: { defaultValue: { language: 'en-US', value: cleanText(page.headline, 120) } },
      textModulesData: [
        { id: 'profile', header: 'Profile', body: canonicalUrl.slice(0, 512) },
        page.location ? { id: 'location', header: 'Location', body: cleanText(page.location, 80) } : null,
        page.instapay ? { id: 'instapay', header: 'InstaPay', body: cleanText(page.instapay, 80) } : null,
      ].filter(Boolean),
      linksModuleData: {
        uris: [{
          uri: canonicalUrl,
          description: { defaultValue: { language: 'en-US', value: 'Open profile' } },
        }],
      },
    };

    let key: WalletSigningKey;
    try {
      key = await importPKCS8(privateKey, 'RS256');
    } catch {
      console.error('Google Wallet service-account private key could not be parsed.');
      return json(req, 503, { error: 'Wallet setup is invalid' });
    }

    try {
      const accessToken = await getGoogleAccessToken(serviceEmail, key);
      await syncGenericObject(accessToken, genericObject);
      if (action === 'patch') return json(req, 200, { updated: true });

      const now = Math.floor(Date.now() / 1000);
      const jwt = await new SignJWT({
        iss: serviceEmail,
        aud: 'google',
        typ: 'savetowallet',
        origins: [PUBLIC_ORIGIN],
        payload: {
          genericObjects: [{
            id: objectId,
            classId: FIXED_GENERIC_CLASS_ID,
          }],
        },
      })
        .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
        .setIssuedAt(now)
        .setExpirationTime(now + 15 * 60)
        .sign(key);
      const saveUrl = `https://pay.google.com/gp/v/save/${jwt}`;
      if (saveUrl.length >= 1800) {
        console.error('Google Wallet Save URL exceeded the safe length limit.');
        return json(req, 500, { error: 'Could not prepare wallet card' });
      }
      return json(req, 200, {
        saveUrl,
        expiresAt: new Date((now + 15 * 60) * 1000).toISOString(),
      });
    } catch {
      return json(req, 502, { error: 'Could not synchronize Google Wallet card' });
    }
  } catch {
    return json(req, 500, { error: 'Could not prepare wallet card' });
  }
});
