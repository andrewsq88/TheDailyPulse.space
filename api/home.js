/**
 * Homepage for Vercel. The Netlify edge function refreshes the static page on
 * every request; this function reuses that injection and the feed loader, then
 * lets the CDN hold the HTML so the free plan is not invoked on each view.
 * A feed failure serves the built page, which already has headlines from the
 * last deploy.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { injectHeadlines } from '../netlify/edge-functions/fresh-headlines.js';
import { getStories } from '../netlify/functions/feeds.js';

const MODULE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Edge function budget is 2.5s because it blocks every view. This response is cached, so a cache fill can wait longer and still stay inside a short function limit. */
export const FEED_TIMEOUT_MS = 8000;
export const FRESH_CDN_CACHE = 'public, s-maxage=300, stale-while-revalidate=600';
export const FALLBACK_CDN_CACHE = 'public, s-maxage=60, stale-while-revalidate=120';

export function withTimeout(promise, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('feed timeout')), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function homepageFileCandidates() {
  // The built file is not dist/index.html. Vercel serves that path before rewrites,
  // which froze "/" on the deploy-time copy. The function reads the renamed template.
  const relatives = [join('build', 'home-template.html'), join('dist', 'index.html'), 'index.html'];
  const roots = [process.cwd(), MODULE_ROOT];
  const paths = [];
  for (const root of roots) {
    for (const relative of relatives) paths.push(join(root, relative));
  }
  return paths;
}

let cachedHtml;

export async function readHomepageHtml() {
  if (cachedHtml) return cachedHtml;
  let lastError;
  for (const path of homepageFileCandidates()) {
    try {
      cachedHtml = await readFile(path, 'utf8');
      return cachedHtml;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Homepage HTML is missing');
}

export function fetchWithBudget(timeoutMs) {
  return (url, init = {}) => fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function loadHomepageItems({ timeoutMs = FEED_TIMEOUT_MS, fetchImpl } = {}) {
  const result = await getStories({ fetchImpl: fetchImpl || fetchWithBudget(timeoutMs) });
  return result.stories || [];
}

export function homepageHeaders(cdnCache) {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': `public, max-age=0, ${cdnCache.replace(/^public,\s*/, '')}`,
    'CDN-Cache-Control': cdnCache,
    'Vercel-CDN-Cache-Control': cdnCache,
  };
}

/**
 * @param {{ readHtml?: () => Promise<string>, loadItems?: (options: { timeoutMs: number }) => Promise<Array>, timeoutMs?: number }} [deps]
 */
export function createHomeHandler({
  readHtml = readHomepageHtml,
  loadItems = loadHomepageItems,
  timeoutMs = FEED_TIMEOUT_MS,
} = {}) {
  return async function home(req, res) {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Cache-Control', 'no-store');
      res.status(405).send('Method not allowed');
      return;
    }

    let html;
    try {
      html = await readHtml();
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.status(500).send('Homepage unavailable');
      return;
    }

    let cdnCache = FALLBACK_CDN_CACHE;
    try {
      const items = await withTimeout(loadItems({ timeoutMs }), timeoutMs);
      if (Array.isArray(items) && items.length) {
        html = injectHeadlines(html, items);
        cdnCache = FRESH_CDN_CACHE;
      }
    } catch {
      // Keep the built page. Its markers already hold the last deploy's headlines.
    }

    const headers = homepageHeaders(cdnCache);
    for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
    res.status(200);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.send(html);
  };
}

export default createHomeHandler();
