import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { importPKCS8, SignJWT } from 'npm:jose@5.9.6';

const WALLET_ISSUER_ID = '3388000000023278532';
const FIXED_GENERIC_CLASS_ID = `${WALLET_ISSUER_ID}.siraty_profile_v1`;
const WALLET_API = 'https://walletobjects.googleapis.com/walletobjects/v1';
const WALLET_SCOPE = 'https://www.googleapis.com/auth/wallet_object.issuer';
const PUBLIC_ORIGIN = 'https://siraty-five.vercel.app';
const DEFAULT_WALLET_LOGO = {
  sourceUri: { uri: `${PUBLIC_ORIGIN}/siraty-wallet-logo.svg` },
  contentDescription: {
    defaultValue: { language: 'en-US', value: 'Siraty logo' },
  },
};

const cors = (req: Request) => {
  const origin = req.headers.get('Origin') || '';
  let configured: string[] = [];
  try {
    configured = (Deno.env.get('ALLOWED_APP_ORIGINS') || '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  } catch {
    configured = [];
  }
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

const isPublicHttpsUrl = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase();
    const privateIpv4 = /^(?:10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(hostname);
    const localHostname = hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local');
    return url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !privateIpv4 &&
      !localHostname &&
      hostname !== '[::1]' &&
      !hostname.startsWith('[fc') &&
      !hostname.startsWith('[fd') &&
      !hostname.startsWith('[fe80:');
  } catch {
    return false;
  }
};

type WalletSigningKey = Awaited<ReturnType<typeof importPKCS8>>;
type WalletContext = { objectId?: string; classId?: string };

class WalletFlowError extends Error {
  constructor(
    message: string,
    readonly step: string,
    readonly httpStatus: number,
    readonly googleStatus?: number,
    readonly googleMessage?: string,
  ) {
    super(message);
  }
}

const errorSummary = (error: unknown) => {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : 'Unexpected Wallet error';
  return message
    .replace(/-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/gi, '[redacted private key]')
    .replace(/\bBearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
    .replace(/\b(private[_-]?key|access[_-]?token|assertion|service[_-]?role[_-]?key)\s*[:=]\s*[^,\s]+/gi, '$1=[redacted]')
    .slice(0, 300);
};

const logStep = (
  level: 'log' | 'error',
  step: string,
  context: WalletContext = {},
  status?: number,
  error?: string,
) => {
  const entry = {
    step,
    ...(context.objectId ? { objectId: context.objectId } : {}),
    ...(context.classId ? { classId: context.classId } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(error ? { error: errorSummary(error) } : {}),
  };
  const message = JSON.stringify(entry);
  if (level === 'error') console.error(message);
  else console.log(message);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const googleMessage = async (response: Response) => {
  let rawBody = '';
  try {
    rawBody = await response.text();
  } catch {
    return 'Google Wallet returned an unreadable error response';
  }
  try {
    const body: unknown = JSON.parse(rawBody);
    if (isRecord(body)) {
      const error = body.error;
      if (typeof error === 'string') return errorSummary(error);
      if (isRecord(error) && typeof error.message === 'string') return errorSummary(error.message);
      if (typeof body.message === 'string') return errorSummary(body.message);
      if (Array.isArray(body.errors) && isRecord(body.errors[0]) && typeof body.errors[0].message === 'string') {
        return errorSummary(body.errors[0].message);
      }
    }
  } catch {
    return errorSummary(rawBody) || 'Google Wallet request failed';
  }
  return 'Google Wallet request failed';
};

const googleHttpStatus = (status: number) =>
  status === 400 || status === 403 || status === 404 || status === 429 ? status : 500;

const googleFailure = async (
  response: Response,
  step: string,
  context: WalletContext,
) => {
  const message = await googleMessage(response);
  logStep('error', step, context, response.status, message);
  return new WalletFlowError(
    'Google Wallet request failed',
    step,
    googleHttpStatus(response.status),
    response.status,
    message,
  );
};

const getGoogleAccessToken = async (
  serviceEmail: string,
  key: WalletSigningKey,
  context: WalletContext,
) => {
  const step = 'oauth.token_exchange';
  logStep('log', `${step}.start`, context);
  try {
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
    if (!response.ok) throw await googleFailure(response, `${step}.failed`, context);

    const tokenData: unknown = await response.json();
    if (
      !isRecord(tokenData) ||
      typeof tokenData.access_token !== 'string' ||
      tokenData.access_token.length === 0
    ) {
      throw new WalletFlowError('Invalid OAuth response', `${step}.parse`, 500);
    }
    logStep('log', `${step}.complete`, context, response.status);
    return tokenData.access_token;
  } catch (error) {
    if (error instanceof WalletFlowError) throw error;
    const summary = errorSummary(error);
    logStep('error', `${step}.failed`, context, undefined, summary);
    throw new WalletFlowError('Google OAuth token exchange failed', step, 500, undefined, summary);
  }
};

const ensureGenericClass = async (
  accessToken: string,
  classId: string,
  context: WalletContext,
) => {
  const step = 'genericClass.ensure.failed';
  const classUrl = `${WALLET_API}/genericClass/${encodeURIComponent(classId)}`;
  const fetchClass = async () => {
    try {
      return await fetch(classUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      const summary = errorSummary(error);
      logStep('error', step, context, undefined, summary);
      throw new WalletFlowError('Google Wallet class lookup failed', step, 500, undefined, summary);
    }
  };

  logStep('log', 'genericClass.ensure.start', context);
  const getResponse = await fetchClass();
  if (getResponse.ok) {
    logStep('log', 'genericClass.ensure.complete', context, getResponse.status);
    return;
  }
  if (getResponse.status !== 404) throw await googleFailure(getResponse, step, context);

  logStep('log', 'genericClass.ensure.not_found', context, getResponse.status);
  let createResponse: Response;
  try {
    createResponse = await fetch(`${WALLET_API}/genericClass`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id: classId, issuerName: 'Siraty' }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    const summary = errorSummary(error);
    logStep('error', step, context, undefined, summary);
    throw new WalletFlowError('Google Wallet class creation failed', step, 500, undefined, summary);
  }

  if (createResponse.status === 409) {
    logStep('log', 'genericClass.ensure.conflict', context, createResponse.status);
    const verifyResponse = await fetchClass();
    if (verifyResponse.ok) {
      logStep('log', 'genericClass.ensure.complete', context, verifyResponse.status);
      return;
    }
    throw await googleFailure(verifyResponse, step, context);
  }
  if (!createResponse.ok) throw await googleFailure(createResponse, step, context);
  logStep('log', 'genericClass.ensure.complete', context, createResponse.status);
};

const validateWalletIds = (objectId: string, classId: string) => {
  const validObjectId = new RegExp(`^${WALLET_ISSUER_ID}\\.siraty\\.[A-Za-z0-9_-]+$`);
  if (
    /[{}\s]/.test(objectId) ||
    /[{}\s]/.test(classId) ||
    !validObjectId.test(objectId) ||
    classId !== FIXED_GENERIC_CLASS_ID ||
    !classId.startsWith(`${WALLET_ISSUER_ID}.`)
  ) {
    throw new WalletFlowError('Invalid Google Wallet identifiers', 'wallet.ids.validate', 400);
  }
};

type GenericWalletObject = {
  id: string;
  classId: string;
  logo?: {
    sourceUri: { uri: string };
    contentDescription: { defaultValue: { language: string; value: string } };
  };
  heroImage?: { sourceUri: { uri: string } } | null;
};

const syncGenericObject = async <T extends GenericWalletObject>(
  accessToken: string,
  object: T,
  context: WalletContext,
  hasAvatarLogo: boolean,
) => {
  const step = 'genericObject.get';
  if (!object.id) throw new WalletFlowError('Missing Google Wallet object ID', step, 500);

  let objectUrl: string;
  let patchBody: string;
  let createBody: string;
  try {
    objectUrl = `${WALLET_API}/genericObject/${encodeURIComponent(object.id)}`;
    createBody = JSON.stringify(object);
    patchBody = JSON.stringify({ ...object, heroImage: object.heroImage ?? null });
  } catch (error) {
    const summary = errorSummary(error);
    logStep('error', `${step}.prepare`, context, undefined, summary);
    throw new WalletFlowError('Could not prepare Google Wallet object request', `${step}.prepare`, 500);
  }

  logStep('log', `${step}.start`, context);
  let getResponse: Response;
  try {
    getResponse = await fetch(objectUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    const summary = errorSummary(error);
    logStep('error', `${step}.failed`, context, undefined, summary);
    throw new WalletFlowError('Google Wallet object lookup failed', step, 500, undefined, summary);
  }
  logStep('log', getResponse.status === 404 ? `${step}.not_found` : `${step}.complete`, context, getResponse.status);

  let method: 'PATCH' | 'POST' = getResponse.status === 404 ? 'POST' : 'PATCH';
  let url = method === 'POST' ? `${WALLET_API}/genericObject` : objectUrl;
  if (!getResponse.ok && getResponse.status !== 404) {
    throw await googleFailure(getResponse, `${step}.failed`, context);
  }

  const sendObject = async (writeMethod: 'PATCH' | 'POST', writeUrl: string, body: string) => {
    const writeStep = `genericObject.${writeMethod.toLowerCase()}`;
    logStep('log', `${writeStep}.start`, context);
    const send = async (payload: string) => {
      try {
        return await fetch(writeUrl, {
          method: writeMethod,
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: payload,
          signal: AbortSignal.timeout(8000),
        });
      } catch (error) {
        const summary = errorSummary(error);
        logStep('error', `${writeStep}.failed`, context, undefined, summary);
        throw new WalletFlowError(`Google Wallet ${writeMethod} request failed`, writeStep, 500, undefined, summary);
      }
    };

    let response = await send(body);
    let avatarFallback = false;
    let logoFallback = false;
    let requestObject: Record<string, unknown> = writeMethod === 'PATCH'
      ? { ...object, heroImage: object.heroImage ?? null }
      : { ...object };
    for (let attempt = 0; attempt < 2 && response.status === 400; attempt++) {
      const message = await googleMessage(response.clone());
      let fallbackStep = '';
      if (hasAvatarLogo && !logoFallback && /\blogo\b/i.test(message)) {
        requestObject = { ...requestObject, logo: DEFAULT_WALLET_LOGO };
        logoFallback = true;
        fallbackStep = 'logo_fallback';
      } else if (object.heroImage && !avatarFallback && /hero[_ ]?image/i.test(message)) {
        if (writeMethod === 'PATCH') requestObject = { ...requestObject, heroImage: null };
        else {
          const { heroImage: _heroImage, ...withoutHero } = requestObject;
          requestObject = withoutHero;
        }
        avatarFallback = true;
        fallbackStep = 'avatar_fallback';
      } else {
        break;
      }
      logStep('log', `${writeStep}.${fallbackStep}.start`, context, response.status);
      response = await send(JSON.stringify(requestObject));
      if (!response.ok) {
        logStep('error', `${writeStep}.${fallbackStep}.failed`, context, response.status);
      } else {
        logStep('log', `${writeStep}.${fallbackStep}.complete`, context, response.status);
      }
    }
    if (!response.ok && !(writeMethod === 'POST' && response.status === 409)) {
      throw await googleFailure(response, `${writeStep}.failed`, context);
    }
    logStep(
      'log',
      response.status === 409 ? `${writeStep}.conflict` : `${writeStep}.complete`,
      context,
      response.status,
    );
    return { response, avatarFallback, logoFallback };
  };

  let writeResult = await sendObject(method, url, method === 'PATCH' ? patchBody : createBody);
  if (method === 'POST' && writeResult.response.status === 409) {
    method = 'PATCH';
    url = objectUrl;
    writeResult = await sendObject(method, url, patchBody);
  }
  if (!writeResult.response.ok) {
    throw await googleFailure(writeResult.response, 'genericObject.upsert.failed', context);
  }
  return {
    operation: method === 'POST' ? 'created' : 'updated',
    avatarFallback: writeResult.avatarFallback,
    logoFallback: writeResult.logoFallback,
  };
};

const failureResponse = (
  req: Request,
  failure: unknown,
  fallbackStep: string,
  context: WalletContext,
) => {
  const knownFailure = failure instanceof WalletFlowError ? failure : null;
  const step = knownFailure?.step || fallbackStep;
  const status = knownFailure?.httpStatus || 500;
  const summary = errorSummary(knownFailure?.message || failure);
  const googleSummary = knownFailure?.googleMessage;
  logStep('error', step, context, status, googleSummary || summary);
  return json(req, status, {
    error: summary || 'Unexpected Wallet error',
    step,
    ...(knownFailure?.googleStatus !== undefined ? { googleStatus: knownFailure.googleStatus } : {}),
    ...(googleSummary ? { googleMessage: googleSummary } : {}),
  });
};

serve(async (req: Request) => {
  let step = 'request.start';
  let context: WalletContext = { classId: FIXED_GENERIC_CLASS_ID };
  try {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(req) });
    }
    if (req.method !== 'POST') {
      throw new WalletFlowError('Method not allowed', 'request.method', 405);
    }

    const length = Number(req.headers.get('content-length') || 0);
    if (length > 32_000) throw new WalletFlowError('Request too large', 'request.size', 400);

    step = 'request.parse';
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await req.json();
      if (!isRecord(parsed)) throw new Error('Expected a JSON object');
      body = parsed;
    } catch (error) {
      throw new WalletFlowError('Invalid request body', step, 400);
    }

    step = 'action.route';
    logStep('log', `${step}.start`, context);
    const action = body.action === undefined ? 'create' : body.action;
    if (action !== 'create' && action !== 'patch' && action !== 'diagnostic') {
      throw new WalletFlowError('Invalid action', step, 400);
    }
    logStep('log', `${step}.${action}`, context, 200);
    const pageId = cleanText(body.pageId, 80);

    step = 'auth.check';
    logStep('log', `${step}.start`, context);
    const auth = req.headers.get('Authorization') || '';
    if (!/^Bearer\s+.+/.test(auth)) {
      throw new WalletFlowError('Authentication required', step, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !serviceKey) {
      throw new WalletFlowError('Wallet setup is not available', 'configuration.supabase', 500);
    }
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(auth.slice(7));
    if (authError || !authData.user) {
      throw new WalletFlowError('Invalid session', step, 401);
    }
    logStep('log', `${step}.complete`, context, 200);

    const issuerId = Deno.env.get('GOOGLE_WALLET_ISSUER_ID') || '';
    const serviceEmail = Deno.env.get('GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL') || '';
    const privateKey = (Deno.env.get('GOOGLE_WALLET_PRIVATE_KEY') || '').replace(/\\n/g, '\n');
    if (action === 'diagnostic') {
      step = 'diagnostic.admin_check';
      logStep('log', `${step}.start`, context);
      const { data: account, error: accountError } = await admin
        .from('accounts')
        .select('role')
        .eq('id', authData.user.id)
        .maybeSingle();
      if (accountError) throw new WalletFlowError('Could not verify diagnostic access', step, 500);
      if (account?.role !== 'admin') throw new WalletFlowError('Admin access required', step, 403);
      logStep('log', `${step}.complete`, context, 200);

      const checks = {
        issuerMatchesClass: issuerId === WALLET_ISSUER_ID,
        privateKeyParses: false,
        serviceAccountAuthenticated: false,
        genericClassReadable: false,
      };
      if (!serviceEmail || !privateKey) {
        throw new WalletFlowError('Wallet service-account credentials are not configured', 'diagnostic.configuration', 500);
      }

      step = 'diagnostic.private_key';
      logStep('log', `${step}.start`, context);
      let key: WalletSigningKey;
      try {
        key = await importPKCS8(privateKey, 'RS256');
      } catch {
        throw new WalletFlowError('Service-account private key could not be parsed', step, 500);
      }
      checks.privateKeyParses = true;
      logStep('log', `${step}.complete`, context, 200);

      const accessToken = await getGoogleAccessToken(serviceEmail, key, context);
      checks.serviceAccountAuthenticated = true;

      step = 'genericClass.get';
      logStep('log', `${step}.start`, context);
      let classResponse: Response;
      try {
        classResponse = await fetch(
          `${WALLET_API}/genericClass/${encodeURIComponent(FIXED_GENERIC_CLASS_ID)}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(8000),
          },
        );
      } catch (error) {
        const summary = errorSummary(error);
        logStep('error', `${step}.failed`, context, undefined, summary);
        throw new WalletFlowError('Google Wallet class lookup failed', step, 500, undefined, summary);
      }
      if (!classResponse.ok) throw await googleFailure(classResponse, `${step}.failed`, context);
      checks.genericClassReadable = true;
      logStep('log', `${step}.complete`, context, classResponse.status);
      const ok = Object.values(checks).every(Boolean);
      logStep('log', 'diagnostic.complete', context, 200, ok ? undefined : 'Issuer ID does not match class ID');
      return json(req, 200, { ok, checks });
    }

    const walletBgColor = body.walletBgColor === undefined ? '#020617' : body.walletBgColor;
    if (typeof walletBgColor !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(walletBgColor)) {
      throw new WalletFlowError('Invalid Wallet background color', 'wallet.settings.validate', 400);
    }
    const walletShowAvatar = body.walletShowAvatar === undefined ? false : body.walletShowAvatar;
    if (typeof walletShowAvatar !== 'boolean') {
      throw new WalletFlowError('Invalid Wallet avatar setting', 'wallet.settings.validate', 400);
    }
    const walletShowHeroImage = body.walletShowHeroImage === undefined ? false : body.walletShowHeroImage;
    if (typeof walletShowHeroImage !== 'boolean') {
      throw new WalletFlowError('Invalid Wallet hero image setting', 'wallet.settings.validate', 400);
    }

    if (!pageId) throw new WalletFlowError('Invalid page', 'profile.validate', 400);
    const walletConfigIsReady = issuerId === WALLET_ISSUER_ID && serviceEmail && privateKey;
    if (!walletConfigIsReady) {
      throw new WalletFlowError('Wallet setup is not available', 'configuration.wallet', 500);
    }

    step = 'profile.lookup';
    const { data: page, error: pageError } = await admin
      .from('siraty_pages')
      .select('id,user_id,display_name,headline,location,instapay,username,avatar_url,is_published,is_banned,noindex,maintenance')
      .eq('id', pageId)
      .eq('user_id', authData.user.id)
      .maybeSingle();
    if (pageError) throw new WalletFlowError('Could not load profile', step, 500);
    if (!page) throw new WalletFlowError('Profile not found', step, 404);
    if (!page.is_published || page.is_banned || page.noindex || page.maintenance) {
      throw new WalletFlowError('Profile is not public', 'profile.public_guard', 403);
    }

    step = 'account.entitlement';
    const { data: account, error: accountError } = await admin
      .from('accounts')
      .select('plan,pro_lifetime')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (accountError) throw new WalletFlowError('Could not verify Wallet entitlement', step, 500);
    if (account?.plan !== 'pro' && !account?.pro_lifetime) {
      throw new WalletFlowError('This feature is not available', step, 403);
    }

    if (action === 'create') {
      step = 'request.rate_limit';
      const requestWindow = new Date(Date.now() - 60_000).toISOString();
      const { count, error: rateError } = await admin.from('wallet_pass_requests')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', authData.user.id)
        .gte('created_at', requestWindow);
      if (rateError) throw new WalletFlowError('Could not verify request limit', step, 500);
      if ((count ?? 0) >= 5) throw new WalletFlowError('Please try again shortly', step, 429);
      const { error: requestInsertError } = await admin.from('wallet_pass_requests').insert({
        user_id: authData.user.id,
        page_id: pageId,
      });
      if (requestInsertError) throw new WalletFlowError('Could not record request limit', step, 500);
    }

    step = 'genericObject.payload';
    const slug = typeof page.username === 'string' ? page.username.trim() : '';
    if (!slug) throw new WalletFlowError('Profile URL is not available', 'profile.payload', 500);
    const canonicalUrl = `${PUBLIC_ORIGIN}/${encodeURIComponent(slug)}`;
    const headline = cleanText(page.headline, 120);
    const objectId = `${WALLET_ISSUER_ID}.siraty.${pageId.slice(0, 8)}`;
    context = { objectId, classId: FIXED_GENERIC_CLASS_ID };
    validateWalletIds(objectId, FIXED_GENERIC_CLASS_ID);
    const avatarUrl = walletShowAvatar && isPublicHttpsUrl(page.avatar_url)
      ? page.avatar_url.trim()
      : null;
    const genericObject = {
      id: objectId,
      classId: FIXED_GENERIC_CLASS_ID,
      hexBackgroundColor: walletBgColor,
      logo: avatarUrl
        ? {
            sourceUri: { uri: avatarUrl },
            contentDescription: {
              defaultValue: { language: 'en-US', value: 'Profile avatar' },
            },
          }
        : DEFAULT_WALLET_LOGO,
      ...(avatarUrl && walletShowHeroImage ? { heroImage: { sourceUri: { uri: avatarUrl } } } : {}),
      barcode: {
        type: 'QR_CODE',
        value: canonicalUrl,
        alternateText: 'Siraty profile',
      },
      cardTitle: { defaultValue: { language: 'en-US', value: 'Siraty Card' } },
      header: { defaultValue: { language: 'en-US', value: cleanText(page.display_name, 80) || 'Siraty' } },
      ...(headline
        ? { subheader: { defaultValue: { language: 'en-US', value: headline } } }
        : {}),
      textModulesData: [
        { id: 'profile', header: 'Profile', body: canonicalUrl.slice(0, 512) },
        page.location ? { id: 'location', header: 'Location', body: cleanText(page.location, 80) } : null,
        page.instapay ? { id: 'instapay', header: 'InstaPay', body: cleanText(page.instapay, 80) } : null,
      ].filter(Boolean),
      linksModuleData: {
        uris: [{
          uri: canonicalUrl,
          description: 'Open profile',
        }],
      },
    };

    step = 'service_account.private_key';
    logStep('log', `${step}.start`, context);
    let key: WalletSigningKey;
    try {
      key = await importPKCS8(privateKey, 'RS256');
    } catch {
      throw new WalletFlowError('Service-account private key could not be parsed', step, 500);
    }
    logStep('log', `${step}.complete`, context, 200);

    const accessToken = await getGoogleAccessToken(serviceEmail, key, context);
    await ensureGenericClass(accessToken, FIXED_GENERIC_CLASS_ID, context);
    const syncResult = await syncGenericObject(accessToken, genericObject, context, Boolean(avatarUrl));
    const fallbackWarnings = [
      ...(syncResult.logoFallback ? ['Google Wallet rejected the profile avatar logo, so the Siraty logo is shown instead.'] : []),
      ...(syncResult.avatarFallback ? ['Google Wallet rejected the hero image, so the pass was saved without it.'] : []),
    ];
    const fallbackResult = fallbackWarnings.length
      ? {
          ...(syncResult.logoFallback ? { logoFallback: true } : {}),
          ...(syncResult.avatarFallback ? { avatarFallback: true } : {}),
          message: fallbackWarnings.join(' '),
        }
      : {};
    if (action === 'patch') {
      return json(req, 200, { updated: true, ...fallbackResult });
    }

    step = 'jwt.sign';
    logStep('log', `${step}.start`, context);
    const now = Math.floor(Date.now() / 1000);
    let jwt: string;
    try {
      jwt = await new SignJWT({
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
    } catch (error) {
      const summary = errorSummary(error);
      logStep('error', `${step}.failed`, context, undefined, summary);
      throw new WalletFlowError('Save JWT signing failed', step, 500, undefined, summary);
    }
    logStep('log', `${step}.complete`, context, 200);
    const saveUrl = `https://pay.google.com/gp/v/save/${jwt}`;
    if (saveUrl.length >= 1800) {
      throw new WalletFlowError('Save URL exceeded the safe length limit', 'jwt.length', 500);
    }
    return json(req, 200, {
      saveUrl,
      expiresAt: new Date((now + 15 * 60) * 1000).toISOString(),
      ...fallbackResult,
    });
  } catch (error) {
    return failureResponse(req, error, step, context);
  }
});
