import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  createHomeHandler,
  FALLBACK_CDN_CACHE,
  FRESH_CDN_CACHE,
  readHomepageHtml,
} from '../api/home.js';
import { storyUrl } from '../lib/search-index.js';

const page = '<head><!-- headline-jsonld:start -->\nOLD\n<!-- headline-jsonld:end --></head><div><!-- headlines:start -->\nOLD\n<!-- headlines:end --></div>';

function mockRes() {
  return {
    headers: {},
    statusCode: 200,
    body: undefined,
    ended: false,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

const story = {
  title: 'Today $& <b>',
  link: 'https://example.com/a',
  pubDate: '2026-10-28T12:00:00Z',
  sourceName: 'X',
};

test('homepage swaps baked headlines and caches the CDN response', async () => {
  const handler = createHomeHandler({
    readHtml: async () => page,
    loadItems: async () => [story],
  });
  const res = mockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.includes('OLD'), false);
  assert.equal(res.body.includes('Today $&amp; &lt;b&gt;'), true);
  assert.equal(res.body.includes('"@type":"ItemList"'), true);
  assert.equal(res.body.includes(storyUrl(story.link)), true);
  assert.equal(res.body.includes('href="https://example.com/a"'), false);
  assert.equal(res.body.includes('target="_blank"'), false);
  assert.equal(res.headers['Vercel-CDN-Cache-Control'], FRESH_CDN_CACHE);
  assert.equal(res.headers['CDN-Cache-Control'], FRESH_CDN_CACHE);
  assert.match(res.headers['Cache-Control'], /s-maxage=300/);
  assert.match(res.headers['Cache-Control'], /stale-while-revalidate=600/);
  assert.match(res.headers['Cache-Control'], /max-age=0/);
  assert.equal(res.headers['Content-Type'], 'text/html; charset=utf-8');
});

test('homepage keeps the built page when the feed fails or is empty', async () => {
  const failing = createHomeHandler({
    readHtml: async () => page,
    loadItems: async () => {
      throw new Error('feeds down');
    },
  });
  const failed = mockRes();
  await failing({ method: 'GET' }, failed);
  assert.equal(failed.statusCode, 200);
  assert.equal(failed.body, page);
  assert.equal(failed.headers['Vercel-CDN-Cache-Control'], FALLBACK_CDN_CACHE);

  const empty = mockRes();
  const emptyHandler = createHomeHandler({
    readHtml: async () => page,
    loadItems: async () => [],
  });
  await emptyHandler({ method: 'GET' }, empty);
  assert.equal(empty.body, page);
  assert.equal(empty.headers['Vercel-CDN-Cache-Control'], FALLBACK_CDN_CACHE);
});

test('homepage does not wait on a slow feed', async () => {
  const handler = createHomeHandler({
    readHtml: async () => page,
    loadItems: () => new Promise(() => {}),
    timeoutMs: 20,
  });
  const res = mockRes();
  const started = Date.now();
  await handler({ method: 'GET' }, res);
  assert.equal(res.body, page);
  assert.equal(res.headers['Vercel-CDN-Cache-Control'], FALLBACK_CDN_CACHE);
  assert.ok(Date.now() - started < 1000);
});

test('homepage rejects other methods without caching them', async () => {
  let reads = 0;
  const handler = createHomeHandler({
    readHtml: async () => {
      reads += 1;
      return page;
    },
    loadItems: async () => [story],
  });
  const res = mockRes();
  await handler({ method: 'POST' }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(reads, 0);
});

test('homepage template still has the headline markers', async () => {
  const html = await readHomepageHtml();
  assert.match(html, /<!-- headlines:start -->/);
  assert.match(html, /<!-- headline-jsonld:start -->/);
});

test('vercel.json sends the homepage to the cached function', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const routes = config.rewrites.filter((rule) => rule.destination === '/api/home');
  assert.deepEqual(routes.map((rule) => rule.source).sort(), ['/', '/index.html']);
  assert.match(config.functions['api/home.js'].includeFiles, /build\/home-template\.html/);
  assert.match(config.functions['api/home.js'].includeFiles, /index\.html/);
  assert.equal(config.functions['api/home.js'].includeFiles.includes('dist/index.html'), false);
});
