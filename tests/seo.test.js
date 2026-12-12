import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createSectionHandler } from '../api/section.js';
import { createRssHandler } from '../api/rss.js';
import { applySection } from '../lib/section-page.js';
import { renderRss } from '../lib/rss.js';
import { storyUrl } from '../lib/search-index.js';
import { relatedStories, renderStoryHtml } from '../netlify/functions/story.js';

function jsonLdNodes(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const nodes = [];
  for (const block of blocks) {
    const data = JSON.parse(block[1]);
    if (Array.isArray(data['@graph'])) nodes.push(...data['@graph']);
    else nodes.push(data);
  }
  return nodes;
}

function jpegSize(buf) {
  assert.equal(buf[0], 0xff);
  assert.equal(buf[1], 0xd8);
  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error('JPEG size marker missing');
}

function withoutNoscript(html) {
  return html.replace(/<noscript>[\s\S]*?<\/noscript>/gi, '');
}

test('story pages add breadcrumb, related stories, and article metadata', () => {
  const current = {
    title: 'Markets rally & hold',
    link: 'https://example.com/rally',
    description: 'Stocks rose today.',
    pubDate: '2026-10-25T11:00:00.000Z',
    updated: '2026-10-25T12:00:00.000Z',
    sourceName: 'Yahoo! Finance: ^GSPC News',
    thumbnail: 'https://images.example.com/wide.jpg',
    category: 'finance',
  };
  const others = Array.from({ length: 8 }, (_, index) => ({
    title: `Other ${index}`,
    link: `https://example.com/o${index}`,
    sourceName: index < 3 ? 'Yahoo Finance' : 'NYT > World News',
    category: index < 3 ? 'finance' : 'world',
  }));
  const html = renderStoryHtml(current, relatedStories(current, others));
  const nodes = jsonLdNodes(html);
  const article = nodes.find((node) => node['@type'] === 'NewsArticle');
  const crumbs = nodes.find((node) => node['@type'] === 'BreadcrumbList');
  assert.equal(article.headline, 'Markets rally & hold');
  assert.equal(article.image, 'https://images.example.com/wide.jpg');
  assert.equal(article.datePublished, '2026-10-25T11:00:00Z');
  assert.equal(article.dateModified, '2026-10-25T12:00:00Z');
  assert.equal(article.author.name, 'Yahoo Finance');
  assert.deepEqual(crumbs.itemListElement.map((item) => item.name), ['Home', 'Finance', 'Markets rally & hold']);
  assert.equal(crumbs.itemListElement[2].item, storyUrl(current.link));
  assert.equal(html.includes('aria-label="Breadcrumb"'), true);
  assert.equal(html.includes('>Finance</a>'), true);
  assert.equal(html.includes('href="https://thedailypulse.space/finance"'), true);
  assert.equal(html.includes('content="index, follow, max-image-preview:large"'), true);
  assert.equal(html.includes('property="article:modified_time" content="2026-10-25T12:00:00Z"'), true);
  assert.equal(html.includes('name="twitter:card" content="summary_large_image"'), true);
  assert.equal(html.includes('name="twitter:image" content="https://images.example.com/wide.jpg"'), true);
  assert.equal(html.includes('rel="alternate" type="application/rss+xml"'), true);
  assert.equal(html.includes('href="https://example.com/rally"'), true);
  assert.equal(html.includes('Originally published by Yahoo Finance.'), true);
  const moreStart = html.indexOf('id="more-stories"');
  const more = html.slice(moreStart, html.indexOf('</section>', moreStart));
  const links = [...more.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(links.length, 6);
  assert.deepEqual(links.slice(0, 3), [0, 1, 2].map((index) => storyUrl(`https://example.com/o${index}`)));
  assert.equal(links.every((href) => /^https:\/\/thedailypulse\.space\/stories\/[a-f0-9]{20}$/.test(href)), true);
  assert.equal(links.includes(storyUrl(current.link)), false);
  assert.equal(more.includes('The New York Times'), true);
  assert.equal(html.includes('content:encoded'), false);
  const fontLinks = [...withoutNoscript(html).matchAll(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/g)].map((match) => match[0]);
  assert.equal(fontLinks.length, 1);
  assert.equal(fontLinks[0].includes('media="print"'), true);
});

test('section pages are unique, indexable, and link to story pages', async () => {
  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(home.includes('href="/tech"'), true);
  assert.equal(home.includes('href="/finance"'), true);
  assert.equal(home.includes('href="/world"'), true);
  assert.equal(home.includes('<button'), true);
  assert.equal(home.includes("window.__PULSE_SECTION__='all'"), true);
  const techHtml = applySection(home, 'tech');
  assert.equal(techHtml.includes('<title>Technology News | The Daily Pulse</title>'), true);
  assert.equal(techHtml.includes('rel="canonical" href="https://thedailypulse.space/tech"'), true);
  assert.equal(techHtml.includes('rel="canonical" href="https://thedailypulse.space/"'), false);
  assert.equal(techHtml.includes('Technology headlines from TechCrunch'), true);
  assert.equal(techHtml.includes("The day's top stories from business, tech, markets and the world"), true);
  assert.equal(techHtml.includes("window.__PULSE_SECTION__='tech'"), true);
  assert.equal(techHtml.includes('<span data-section-heading>Technology</span>'), true);
  const techLink = techHtml.match(/<a\b[^>]*data-nav="desktop"[^>]*data-section="tech"[^>]*>/)[0];
  assert.equal(techLink.includes('aria-current="page"'), true);
  assert.equal(techLink.includes('from-brand-500'), true);
  const homeLink = techHtml.match(/<a\b[^>]*data-nav="desktop"[^>]*data-section="all"[^>]*>/)[0];
  assert.equal(homeLink.includes('aria-current'), false);
  assert.equal(homeLink.includes('from-brand-500'), false);

  const handler = createSectionHandler({
    readHtml: async () => home,
    loadItems: async () => [
      {
        title: 'Chip & <b>',
        link: 'https://example.com/chip',
        category: 'tech',
        sourceName: 'The Verge',
        pubDate: '2026-12-12T00:00:00Z',
        description: 'A chip.',
      },
      {
        title: 'Markets only',
        link: 'https://example.com/markets',
        category: 'finance',
        sourceName: 'Yahoo Finance',
        pubDate: '2026-12-12T00:00:00Z',
        description: 'Up.',
      },
    ],
  });
  const res = {
    headers: {},
    statusCode: 200,
    body: '',
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    end() { return this; },
  };
  await handler({ method: 'GET', url: '/api/section?category=tech' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Vercel-CDN-Cache-Control'], 'public, s-maxage=300, stale-while-revalidate=600');
  assert.match(res.headers['Cache-Control'], /max-age=0/);
  assert.equal(res.body.includes(storyUrl('https://example.com/chip')), true);
  assert.equal(res.body.includes('Markets only'), false);
  assert.equal(res.body.includes('href="https://example.com/chip"'), false);
  const list = jsonLdNodes(res.body).find((node) => node['@type'] === 'ItemList');
  assert.equal(list.name, 'Technology Stories');
  assert.equal(list.itemListElement[0].url, storyUrl('https://example.com/chip'));

  const missing = {
    headers: {},
    statusCode: 200,
    body: '',
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    end() { return this; },
  };
  await handler({ method: 'GET', url: '/api/section?category=nope' }, missing);
  assert.equal(missing.statusCode, 404);
  assert.equal(missing.headers['X-Robots-Tag'], 'noindex');
});

test('rss lists internal story urls and the 404 page is noindex', async () => {
  const xml = renderRss([{
    title: 'Markets & rally',
    link: 'https://example.com/rally',
    description: 'Stocks rose',
    sourceName: 'Yahoo! Finance: ^GSPC News',
    pubDate: '2026-10-25T11:00:00.000Z',
  }]);
  assert.equal(xml.includes(`<link>${storyUrl('https://example.com/rally')}</link>`), true);
  assert.equal(xml.includes('<link>https://example.com/rally</link>'), false);
  assert.equal(xml.includes('<source url="https://example.com/rally">Yahoo Finance</source>'), true);
  assert.equal(xml.includes('Markets &amp; rally'), true);
  assert.equal(xml.includes('<guid isPermaLink="true">'), true);

  const res = {
    headers: {},
    statusCode: 0,
    body: '',
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    end() { return this; },
  };
  await createRssHandler({ loadStories: async () => ({ stories: [] }) })({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Content-Type'], 'application/rss+xml; charset=utf-8');
  assert.equal(res.body.includes('<rss version="2.0">'), true);

  const missing = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');
  assert.equal(missing.includes('content="noindex"'), true);
  assert.equal(missing.includes('Page not found'), true);
  assert.equal(missing.includes('href="/tech"'), true);
  assert.equal(missing.includes('/ad-loader.js'), false);
  assert.equal(missing.includes('highperformanceformat'), false);
  assert.equal(/andrew/i.test(missing), false);
});

test('routing, font loading, and the homepage share image stay in place', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const rewrite = Object.fromEntries(config.rewrites.map((rule) => [rule.source, rule.destination]));
  assert.equal(rewrite['/'], '/api/home');
  assert.equal(rewrite['/tech'], '/api/section?category=tech');
  assert.equal(rewrite['/finance'], '/api/section?category=finance');
  assert.equal(rewrite['/world'], '/api/section?category=world');
  assert.equal(rewrite['/rss.xml'], '/api/rss');
  assert.equal(rewrite['/sitemap.xml'], '/api/sitemap');
  assert.equal(rewrite['/news-sitemap.xml'], '/api/news-sitemap');
  assert.equal(rewrite['/stories/:id'], '/api/story?id=:id');
  assert.equal(rewrite['/:file([^/]+\\.txt)'], '/api/indexnow-key?file=:file');
  assert.equal(rewrite['/privacy'], undefined);
  const www = config.redirects.find((rule) => rule.destination === 'https://thedailypulse.space/:path*');
  assert.equal(www.permanent, true);
  for (const source of ['/privacy', '/terms', '/cookies']) {
    const rule = config.redirects.find((entry) => entry.source === source);
    assert.equal(rule.destination, `${source}.html`);
    assert.equal(rule.statusCode, 301);
  }

  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const fontLinks = [...withoutNoscript(home).matchAll(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/g)].map((match) => match[0]);
  assert.equal(fontLinks.length, 1);
  assert.equal(fontLinks[0].includes('media="print"'), true);
  assert.equal(home.includes('content="https://thedailypulse.space/og-home.jpg"'), true);
  assert.equal(home.includes('"logo": "https://thedailypulse.space/dp-logo.jpg"'), true);
  const image = readFileSync(new URL('../public/og-home.jpg', import.meta.url));
  assert.deepEqual(jpegSize(image), { width: 1200, height: 630 });
  assert.equal(home.includes('id="adsterra-sidebar"'), true);
  assert.equal(home.includes('id="adsterra-infeed"'), true);
});
