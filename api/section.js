/**
 * Server-rendered section pages (/tech, /finance, /world).
 * They reuse the homepage template and the same CDN cache windows.
 */
import { injectHeadlines } from '../netlify/edge-functions/fresh-headlines.js';
import { sectionById } from '../lib/sections.js';
import { applySection } from '../lib/section-page.js';
import {
  FALLBACK_CDN_CACHE,
  FEED_TIMEOUT_MS,
  FRESH_CDN_CACHE,
  homepageHeaders,
  loadHomepageItems,
  readHomepageHtml,
  withTimeout,
} from './home.js';

function replaceMarked(html, name, contents) {
  const pattern = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  if (!pattern.test(html)) return html;
  return html.replace(pattern, `<!-- ${name}:start -->\n${contents}\n<!-- ${name}:end -->`);
}

const EMPTY_HEADLINES = '<div class="col-span-1 md:col-span-2 p-8 bg-white border border-slate-100 rounded-xl text-center"><p class="text-slate-600 font-medium">Headlines are updating. Please refresh in a moment.</p></div>';

function categoryOf(req) {
  const query = req?.query?.category;
  if (typeof query === 'string' && query) return query;
  try {
    return new URL(req?.url || '/', 'https://thedailypulse.space').searchParams.get('category') || '';
  } catch {
    return '';
  }
}

export function createSectionHandler({
  readHtml = readHomepageHtml,
  loadItems = loadHomepageItems,
  timeoutMs = FEED_TIMEOUT_MS,
} = {}) {
  return async function section(req, res) {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Cache-Control', 'no-store');
      res.status(405).send('Method not allowed');
      return;
    }

    const sectionMeta = sectionById(categoryOf(req));
    if (!sectionMeta) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex');
      res.status(404).send('Not found');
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

    html = applySection(html, sectionMeta.id);
    let cdnCache = FALLBACK_CDN_CACHE;
    try {
      const items = await withTimeout(loadItems({ timeoutMs }), timeoutMs);
      const filtered = (Array.isArray(items) ? items : []).filter((item) => item?.category === sectionMeta.id);
      if (filtered.length) {
        html = injectHeadlines(html, filtered, { listName: sectionMeta.listName });
        cdnCache = FRESH_CDN_CACHE;
      } else {
        html = replaceMarked(html, 'headlines', EMPTY_HEADLINES);
        html = replaceMarked(html, 'headline-jsonld', '');
      }
    } catch {
      html = replaceMarked(html, 'headlines', EMPTY_HEADLINES);
      html = replaceMarked(html, 'headline-jsonld', '');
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

export default createSectionHandler();
