interface VercelRequest {
  method?: string;
}

interface VercelResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

declare const process: { env: Record<string, string | undefined> };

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
    response.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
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
    const allowedHosts = (process.env.ALLOWED_PUBLIC_HOSTS || 'siraty-five.vercel.app,siraty.app,www.siraty.app')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const host = allowedHosts.includes('siraty.app') ? 'siraty.app' : allowedHosts[0];
    const urls = pages
      .filter((page) => /^[a-z0-9][a-z0-9_-]{2,31}$/.test(page.username))
      .map((page) => {
        const lastmod = page.updated_at ? `<lastmod>${new Date(page.updated_at).toISOString()}</lastmod>` : '';
        return `<url><loc>https://${host}/${encodeURIComponent(page.username)}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
      })
      .join('');
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/xml; charset=utf-8');
    response.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    response.end(request.method === 'HEAD' ? undefined : xml);
  } catch {
    response.statusCode = 200;
    response.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    response.end(request.method === 'HEAD' ? undefined : emptySitemap);
  }
}
