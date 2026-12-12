import { excerptText, getStories } from './feeds.js';
import { AD_UNITS } from '../../public/ad-units.js';
import { cleanSourceName } from '../../lib/source-name.js';
import { sectionById } from '../../lib/sections.js';
import {
  SITE_ORIGIN,
  PUBLICATION_NAME,
  ORGANIZATION_ID,
  WEBSITE_ID,
  escapeHtml,
  findStory,
  formatLastmod,
  siteStructuredData,
  storyIdFromEvent,
  storyUrl,
} from '../../lib/search-index.js';

function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function safeHttps(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol === 'https:') return url.href;
  } catch {
    return '';
  }
  return '';
}

const STORY_BANNER = AD_UNITS.leaderboard;

const STORY_AD_CSS = `
    .ad-slot { margin: 1.25rem 0; }
    .ad-label { margin: 0 0 0.35rem; font-size: 0.6875rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; text-align: center; color: #94a3b8; }
    .ad-scale { width: min(100%, ${STORY_BANNER.width}px); margin: 0 auto; }
    .ad-frame { position: relative; height: ${STORY_BANNER.height}px; overflow: hidden; background: #f1f5f9; border: 1px solid #e2e8f0; }
    .ad-frame iframe { position: absolute; top: 0; left: 50%; width: ${STORY_BANNER.width}px; height: ${STORY_BANNER.height}px; margin: 0; border: 0; transform: translateX(-50%); transform-origin: top center; }
    @media (min-width: 768px) {
      .ad-slot { width: ${STORY_BANNER.width}px; margin-left: calc(50% - ${STORY_BANNER.width / 2}px); }
      .ad-scale { width: ${STORY_BANNER.width}px; }
    }
    @media (max-width: 767px) {
      .ad-scale { container-type: inline-size; width: 100%; aspect-ratio: ${STORY_BANNER.width} / ${STORY_BANNER.height}; }
      .ad-frame { height: 100%; }
      .ad-frame iframe { transform: translateX(-50%) scale(calc(100cqi / ${STORY_BANNER.width}px)); }
    }
`;

function adSlot(placement) {
  return `<aside class="ad-slot" data-ad-placement="${placement}" data-ad-unit="leaderboard" aria-label="Advertisement">
      <p class="ad-label">Advertisement</p>
      <div class="ad-scale"><div class="ad-frame"><iframe title="Advertisement" scrolling="no" frameborder="0" marginwidth="0" marginheight="0"></iframe></div></div>
    </aside>`;
}

/** Short stories (under 4 body paragraphs) get the in-article unit at the midpoint. Longer stories get it after the 3rd paragraph. A second unit always closes the article. */
export function insertStoryAds(blocks) {
  const mid = adSlot('in-article');
  const end = adSlot('end');
  const parts = Array.isArray(blocks) ? blocks.filter(Boolean) : [];
  if (parts.length === 0) return `${mid}${end}`;
  if (parts.length === 1) return `${mid}${parts[0]}${end}`;
  const after = parts.length < 4 ? Math.ceil(parts.length / 2) : 3;
  const index = Math.min(parts.length, after);
  return `${parts.slice(0, index).join('')}${mid}${parts.slice(index).join('')}${end}`;
}

const OTHER_SITES_FOOTER_CSS = `
    .site-footer { margin-top: auto; background: linear-gradient(to bottom right, #0f172a, #1e293b); color: #94a3b8; padding: 3rem 1rem; text-align: center; }
    .site-footer nav { max-width: 80rem; margin: 0 auto; }
    .site-footer h2 { margin: 0 0 0.75rem; font-size: 0.875rem; font-weight: 600; color: #cbd5e1; }
    .site-footer ul { list-style: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.25rem 1.5rem; margin: 0; padding: 0; }
    .site-footer a { display: inline-block; padding: 0.5rem 0; color: #cbd5e1; font-size: 0.875rem; font-weight: 600; text-decoration: none; }
    .site-footer a:hover, .site-footer a:focus-visible { color: #fb7185; }
    .site-footer a:focus-visible { outline: 2px solid #fb7185; outline-offset: 2px; }
    .site-footer .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
`;

function otherSitesFooter() {
  return `<footer class="site-footer">
  <nav aria-labelledby="explore-other-sites">
    <h2 id="explore-other-sites">Explore our other sites</h2>
    <ul>
      <li><a href="https://www.lushlandsmanagement.com/?utm_source=dailypulse&amp;utm_medium=crosslink&amp;utm_campaign=footer-2026-11">LushLands Management</a></li>
      <li><a href="https://www.weeklymealplan.space/?utm_source=dailypulse&amp;utm_medium=crosslink&amp;utm_campaign=footer-2026-11">Weekly Meal Planner</a></li>
    </ul>
  </nav>
  <nav aria-labelledby="legal-pages">
    <h2 id="legal-pages" class="sr-only">Legal</h2>
    <ul>
      <li><a href="/privacy.html">Privacy Policy</a></li>
      <li><a href="/terms.html">Terms of Service</a></li>
      <li><a href="/cookies.html">Cookie Policy</a></li>
      <li><a href="/advertise">Advertise</a></li>
    </ul>
  </nav>
</footer>`;
}

export function relatedStories(story, stories, limit = 6) {
  const current = story?.link;
  const same = [];
  const other = [];
  for (const item of stories || []) {
    if (!item?.link || !item?.title || item.link === current) continue;
    if (story?.category && item.category === story.category) same.push(item);
    else other.push(item);
  }
  const cap = Math.min(6, Math.max(0, limit));
  return same.concat(other).slice(0, cap);
}

function breadcrumbTrail(story, pageUrl, title) {
  const section = sectionById(story?.category);
  const crumbs = [{ name: 'Home', href: `${SITE_ORIGIN}/` }];
  if (section) crumbs.push({ name: section.label, href: `${SITE_ORIGIN}${section.path}` });
  crumbs.push({ name: title, href: pageUrl });
  return crumbs;
}

function breadcrumbHtml(crumbs) {
  const parts = crumbs.map((crumb, index) => {
    const last = index === crumbs.length - 1;
    if (last) return `<span aria-current="page">${escapeHtml(crumb.name)}</span>`;
    return `<a href="${escapeHtml(crumb.href)}">${escapeHtml(crumb.name)}</a>`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb">${parts.join(' / ')}</nav>`;
}

function relatedHtml(items) {
  const list = (Array.isArray(items) ? items : [])
    .filter((item) => item?.link && item?.title)
    .slice(0, 6);
  if (!list.length) return '';
  const rows = list.map((item) => {
    const source = cleanSourceName(item.sourceName) || 'News';
    return `<li><a href="${escapeHtml(storyUrl(item.link))}">${escapeHtml(item.title)}</a><span>${escapeHtml(source)}</span></li>`;
  }).join('');
  return `<section class="more" aria-labelledby="more-stories"><h2 id="more-stories">More top stories</h2><ul>${rows}</ul></section>`;
}

export function renderStoryHtml(story, related = []) {
  const title = String(story.title || '');
  const source = cleanSourceName(story.sourceName) || 'News';
  const excerpt = excerptText(story?.description);
  const pageUrl = storyUrl(story.link);
  const published = formatLastmod(story.pubDate);
  const updatedStamp = Date.parse(story.updated || '');
  const publishedStamp = Date.parse(story.pubDate || '');
  const modified = !Number.isNaN(updatedStamp) && (Number.isNaN(publishedStamp) || updatedStamp >= publishedStamp)
    ? formatLastmod(story.updated)
    : published;
  const dateLabel = published
    ? new Date(story.pubDate).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
      timeZoneName: 'short',
    })
    : '';
  const image = safeHttps(story.thumbnail) || `${SITE_ORIGIN}/dp-logo.jpg`;
  const outbound = /^https?:\/\//.test(String(story.link)) ? String(story.link) : '';
  const bodyBlocks = [];
  if (excerpt) bodyBlocks.push(`<p class="excerpt">${escapeHtml(excerpt)}</p>`);
  if (outbound) {
    bodyBlocks.push(`<p>Originally published by ${escapeHtml(source)}. <a class="read" href="${escapeHtml(outbound)}" rel="noopener noreferrer">Read the original article</a>.</p>`);
  }
  const pageTitle = `${title} | ${PUBLICATION_NAME}`;
  const metaDescription = excerpt || `${title} — ${source}`;
  const crumbs = breadcrumbTrail(story, pageUrl, title);
  const structured = siteStructuredData();
  const article = {
    '@type': 'NewsArticle',
    headline: title,
    image,
    inLanguage: 'en',
    url: pageUrl,
    mainEntityOfPage: pageUrl,
    isPartOf: { '@id': WEBSITE_ID },
    publisher: { '@id': ORGANIZATION_ID },
    author: {
      '@type': 'Organization',
      name: source,
    },
  };
  if (published) article.datePublished = published;
  if (modified) article.dateModified = modified;
  if (excerpt) article.description = excerpt;
  if (outbound) article.isBasedOn = outbound;
  structured['@graph'].push(article);
  structured['@graph'].push({
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.href,
    })),
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${escapeHtml(pageUrl)}">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(PUBLICATION_NAME)}" href="${SITE_ORIGIN}/rss.xml">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${escapeHtml(pageUrl)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="${escapeHtml(PUBLICATION_NAME)}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
  ${published ? `<meta property="article:published_time" content="${escapeHtml(published)}">` : ''}
  ${modified ? `<meta property="article:modified_time" content="${escapeHtml(modified)}">` : ''}
  <script type="application/ld+json">${jsonLd(structured)}</script>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap"></noscript>
  <link rel="stylesheet" href="/site.css">
  <style>
    body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; font-family: Inter, sans-serif; background: #f8fafc; color: #1e293b; }
    header, main { width: 100%; max-width: 42rem; margin: 0 auto; padding: 1.5rem; box-sizing: border-box; }
    main { flex: 1 0 auto; }
    header a { color: #0f172a; font-weight: 700; text-decoration: none; display: inline-flex; gap: 0.75rem; align-items: center; }
    article h1 { font-size: 2rem; line-height: 1.25; margin: 0 0 0.75rem; }
    .byline, .note { color: #64748b; font-size: 0.95rem; }
    p { line-height: 1.6; }
    a.read { color: #be123c; font-weight: 600; }
    .crumbs { margin: 0 0 0.75rem; color: #64748b; font-size: 0.875rem; }
    .crumbs a { color: #be123c; font-weight: 600; text-decoration: none; }
    .crumbs a:hover, .crumbs a:focus-visible { text-decoration: underline; }
    .more { margin-top: 2rem; }
    .more h2 { margin: 0 0 0.75rem; font-size: 1.25rem; }
    .more ul { list-style: none; margin: 0; padding: 0; }
    .more li { margin: 0 0 0.85rem; }
    .more a { color: #0f172a; font-weight: 600; text-decoration: none; }
    .more a:hover, .more a:focus-visible { color: #be123c; }
    .more span { display: block; margin-top: 0.15rem; color: #64748b; font-size: 0.85rem; font-weight: 400; }
    ${STORY_AD_CSS}
    ${OTHER_SITES_FOOTER_CSS}
  </style>
  <script src="/consent.js" defer></script>
</head>
<body>
  <header>
    <a href="${SITE_ORIGIN}/">
      <img src="/dp-logo.jpg" alt="" width="40" height="40">
      ${escapeHtml(PUBLICATION_NAME)}
    </a>
  </header>
  <main>
    <article>
      ${breadcrumbHtml(crumbs)}
      <h1>${escapeHtml(title)}</h1>
      <p class="byline">${dateLabel ? `<time datetime="${escapeHtml(published)}">${escapeHtml(dateLabel)}</time> · ` : ''}${escapeHtml(source)}</p>
      ${insertStoryAds(bodyBlocks)}
    </article>
    ${relatedHtml(related)}
  </main>
  ${otherSitesFooter()}
  <script type="module" src="/ad-loader.js"></script>
</body>
</html>`;
}

export function renderMissingStoryHtml(pageUrl = '') {
  const title = `Story not found | ${PUBLICATION_NAME}`;
  const description = 'This story is no longer in today\'s feed.';
  const canonical = pageUrl
    ? `<link rel="canonical" href="${escapeHtml(pageUrl)}">`
    : '';
  const ogUrl = pageUrl
    ? `<meta property="og:url" content="${escapeHtml(pageUrl)}">`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="noindex">
  ${canonical}
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  ${ogUrl}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(PUBLICATION_NAME)}">
  <script type="application/ld+json">${jsonLd(siteStructuredData())}</script>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; font-family: Inter, sans-serif; background: #f8fafc; color: #1e293b; }
    main { flex: 1 0 auto; width: 100%; max-width: 42rem; margin: 0 auto; padding: 1.5rem; box-sizing: border-box; }
    ${OTHER_SITES_FOOTER_CSS}
  </style>
</head>
<body>
  <main>
    <p>This story is no longer in today's feed.</p>
    <p><a href="${SITE_ORIGIN}/">Back to ${escapeHtml(PUBLICATION_NAME)}</a></p>
  </main>
  ${otherSitesFooter()}
</body>
</html>`;
}

function htmlResponse(statusCode, body, cacheable) {
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cacheable ? 'public, max-age=600' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (cacheable) {
    headers['Netlify-CDN-Cache-Control'] = 'public, s-maxage=900, stale-while-revalidate=120';
  } else {
    headers['X-Robots-Tag'] = 'noindex';
  }
  return { statusCode, headers, body };
}

export async function handler(event) {
  const id = storyIdFromEvent(event);
  const missingUrl = id ? `${SITE_ORIGIN}/stories/${id}` : '';
  if (!id) return htmlResponse(404, renderMissingStoryHtml(missingUrl), false);
  try {
    const result = await getStories();
    const story = findStory(result.stories, id);
    if (!story) return htmlResponse(404, renderMissingStoryHtml(missingUrl), false);
    return htmlResponse(200, renderStoryHtml(story, relatedStories(story, result.stories)), true);
  } catch {
    return htmlResponse(404, renderMissingStoryHtml(missingUrl), false);
  }
}
