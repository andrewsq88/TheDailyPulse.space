import { getStories } from '../netlify/functions/feeds.js';
import { renderRss } from '../lib/rss.js';

const FRESH_CACHE = 'public, max-age=600, s-maxage=900, stale-while-revalidate=120';
const EMPTY_CACHE = 'public, max-age=60, s-maxage=60, stale-while-revalidate=60';

export function createRssHandler({ loadStories = () => getStories() } = {}) {
  return async function rss(req, res) {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Cache-Control', 'no-store');
      res.status(405).send('Method not allowed');
      return;
    }
    let stories = [];
    try {
      const result = await loadStories();
      stories = result?.stories || [];
    } catch {
      stories = [];
    }
    const cache = stories.length ? FRESH_CACHE : EMPTY_CACHE;
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', cache);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.send(renderRss(stories));
  };
}

export default createRssHandler();
