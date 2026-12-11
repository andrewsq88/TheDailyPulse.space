/**
 * Runs a Netlify-style handler (event in, { statusCode, headers, body } out)
 * as a Vercel Node function, so the existing function code is shared.
 * Netlify-only CDN headers are translated to Vercel's equivalent.
 */
export function toVercel(handler) {
  return async function vercelHandler(req, res) {
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const url = new URL(req.url || '/', `${proto}://${host}`);
    let body = req.body;
    if (body !== undefined && body !== null && typeof body !== 'string') {
      body = Buffer.isBuffer(body) ? body.toString('utf8') : JSON.stringify(body);
    }
    const event = {
      httpMethod: req.method || 'GET',
      headers: req.headers || {},
      queryStringParameters: Object.fromEntries(url.searchParams),
      path: url.pathname,
      rawUrl: url.href,
      body: body || null,
      isBase64Encoded: false,
    };
    try {
      const result = (await handler(event)) || {};
      const headers = { ...(result.headers || {}) };
      const cdn = headers['Netlify-CDN-Cache-Control'];
      delete headers['Netlify-CDN-Cache-Control'];
      if (cdn) headers['Vercel-CDN-Cache-Control'] = cdn;
      for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
      res.status(result.statusCode || 200).send(result.body ?? '');
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      res.status(500).json({ status: 'error', error: 'Server error' });
    }
  };
}
