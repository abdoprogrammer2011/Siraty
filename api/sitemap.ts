interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

declare const process: { env: Record<string, string | undefined> };

const escapeXml = (value: string): string =>
  value.replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const resolveOrigin = (request: VercelRequest): string => {
  const hostHeader = request.headers['x-forwarded-host'] || request.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const normalizedHost = (host || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');

  if (normalizedHost && !/^(localhost|127\.0\.0\.1)$/.test(normalizedHost)) {
    return `https://${normalizedHost}`;
  }

  const envOrigin = process.env.PUBLIC_SITE_URL || process.env.SITE_URL || process.env.VITE_SITE_URL;
  if (envOrigin) {
    try {
      const parsed = new URL(envOrigin);
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(parsed.hostname))) {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid deployment origin and use the request host.
    }
  }
  return 'https://siraty-five.vercel.app';
};

export default async function handler(request: VercelRequest, response: VercelResponse): Promise<void> {
  const emptySitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';
  response.setHeader('Content-Type', 'application/xml; charset=utf-8');

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.statusCode = 405;
    response.setHeader('Allow', 'GET, HEAD');
    response.setHeader('Cache-Control', 'no-store');
    response.end(request.method === 'HEAD' ? undefined : emptySitemap);
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    response.statusCode = 200;
    response.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    response.end(request.method === 'HEAD' ? undefined : emptySitemap);
    return;
  }

  const endpoint = new URL('/rest/v1/siraty_pages', supabaseUrl);
  endpoint.searchParams.set('select', 'username,updated_at');
  endpoint.searchParams.set('is_published', 'eq.true');
  endpoint.searchParams.set('is_banned', 'eq.false');
  endpoint.searchParams.set('noindex', 'eq.false');
  endpoint.searchParams.set('maintenance', 'eq.false');
  endpoint.searchParams.set('order', 'updated_at.desc');
  endpoint.searchParams.set('limit', '5000');

  try {
    const lookup = await fetch(endpoint, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!lookup.ok) throw new Error(`Sitemap lookup failed: ${lookup.status}`);
    const pages = await lookup.json() as Array<{ username: string; updated_at?: string }>;
    const origin = resolveOrigin(request);
    const urls = pages
      .filter((page) => /^[a-z0-9][a-z0-9_-]{2,31}$/.test(page.username))
      .map((page) => {
        let lastmod = '';
        if (page.updated_at) {
          const date = new Date(page.updated_at);
          if (!Number.isNaN(date.getTime())) lastmod = `<lastmod>${date.toISOString()}</lastmod>`;
        }
        const loc = `${origin}/${encodeURIComponent(page.username)}`;
        return `<url><loc>${escapeXml(loc)}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
      })
      .join('');
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/xml; charset=utf-8');
    response.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    response.end(request.method === 'HEAD' ? undefined : xml);
  } catch {
    response.statusCode = 200;
    response.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    response.end(request.method === 'HEAD' ? undefined : emptySitemap);
  }
}
