interface VercelRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

declare const process: { env: Record<string, string | undefined> };

interface PublicProfile {
  username: string;
  display_name: string;
  headline: string;
  bio: string;
  avatar_url: string;
  cover_url?: string;
  noindex?: boolean;
  maintenance?: boolean;
  updated_at?: string;
}

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });

const htmlPage = (title: string, description: string, image: string, canonicalUrl: string, noindex = false): string => `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow'}">
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
    <meta property="og:type" content="profile">
    <meta property="og:site_name" content="Siraty | سيرتي">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
    ${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ''}
    <meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    ${image ? `<meta name="twitter:image" content="${escapeHtml(image)}">` : ''}
    <meta http-equiv="refresh" content="0;url=${escapeHtml(canonicalUrl)}">
    ${noindex ? '' : `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Person",
      name: title.replace(/\s*\|\s*Siraty\s*$/, ''),
      description,
      url: canonicalUrl,
      image: image || undefined,
    }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')}</script>`}
  </head>
  <body><a href="${escapeHtml(canonicalUrl)}">Continue to Siraty</a></body>
</html>`;

export default async function handler(request: VercelRequest, response: VercelResponse): Promise<void> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    response.statusCode = 405;
    response.end('Method not allowed');
    return;
  }

  const username = new URL(request.url || '/', 'https://siraty.app').searchParams.get('username')?.trim().toLowerCase();
  if (!username || !/^[a-z0-9][a-z0-9_-]{2,31}$/.test(username)) {
    response.statusCode = 400;
    response.end('Invalid profile');
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    response.statusCode = 503;
    response.end('Profile metadata is not configured');
    return;
  }

  try {
    const endpoint = new URL('/rest/v1/siraty_pages', supabaseUrl);
    endpoint.searchParams.set('select', 'username,display_name,headline,bio,avatar_url,cover_url,noindex,maintenance,updated_at');
    endpoint.searchParams.set('username', `eq.${username}`);
    endpoint.searchParams.set('is_published', 'eq.true');
    endpoint.searchParams.set('is_banned', 'eq.false');
    endpoint.searchParams.set('limit', '1');

    const profileResponse = await fetch(endpoint, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!profileResponse.ok) throw new Error(`Profile lookup failed with status ${profileResponse.status}`);

    const hostHeader = request.headers['x-forwarded-host'] || request.headers.host || 'siraty.app';
    const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
    const allowedHosts = new Set(
      (process.env.ALLOWED_PUBLIC_HOSTS || 'siraty-five.vercel.app,siraty.app,www.siraty.app')
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
    );
    const normalizedHost = (host || '')
      .split(',')[0]
      .trim()
      .toLowerCase()
      .replace(/:\d+$/, '');
    const safeHost = allowedHosts.has(normalizedHost) ? normalizedHost : 'siraty.app';
    const canonicalUrl = `https://${safeHost}/${encodeURIComponent(username)}`;
    const profiles = (await profileResponse.json()) as PublicProfile[];
    const profile = profiles[0];
    if (!profile || profile.noindex || profile.maintenance) {
      const neutralImage = `https://${safeHost}/og-default.svg`;
      response.statusCode = 200;
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('X-Robots-Tag', 'noindex, nofollow');
      response.end(request.method === 'HEAD'
        ? undefined
        : htmlPage('Siraty | سيرتي', 'Create your professional profile on Siraty.', neutralImage, canonicalUrl, true));
      return;
    }

    const canonicalProfileUrl = `https://${safeHost}/${encodeURIComponent(profile.username)}`;
    const title = `${profile.display_name} | Siraty`;
    const description = (profile.bio || profile.headline || 'Profile, CV and portfolio on Siraty').slice(0, 300);
    let image = '';
    for (const candidate of [profile.cover_url, profile.avatar_url]) {
      if (!candidate) continue;
      try {
        const imageUrl = new URL(candidate);
        if (imageUrl.protocol === 'https:') {
          image = imageUrl.href;
          break;
        }
      } catch {
        continue;
      }
    }

    response.statusCode = 200;
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(request.method === 'HEAD' ? undefined : htmlPage(title, description, image || `https://${safeHost}/og-default.svg`, canonicalProfileUrl));
  } catch (error) {
    console.error('Unable to render profile social metadata', error);
    response.statusCode = 502;
    response.end('Unable to load profile metadata');
  }
}
