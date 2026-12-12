import { renderAdvertisePage } from '../lib/advertise-page.js';

const CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';

export function createAdvertiseHandler({ render = renderAdvertisePage } = {}) {
  return async function advertise(req, res) {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Cache-Control', 'no-store');
      res.status(405).send('Method not allowed');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', `public, max-age=0, ${CDN_CACHE.replace(/^public,\s*/, '')}`);
    res.setHeader('CDN-Cache-Control', CDN_CACHE);
    res.setHeader('Vercel-CDN-Cache-Control', CDN_CACHE);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.send(render());
  };
}

export default createAdvertiseHandler();
