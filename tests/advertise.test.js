import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createAdvertiseHandler } from '../api/advertise.js';
import { renderAdvertisePage } from '../lib/advertise-page.js';
import { SPONSOR_CONTACT_EMAIL } from '../lib/advertise-meta.js';
import { sitemapEntries } from '../lib/search-index.js';
import { adsAllowedOnPath } from '../public/ad-units.js';

function nodes(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const data = JSON.parse(blocks[0][1]);
  return data['@graph'];
}

test('advertise page is indexable, has no ads, and uses the published contact address', async () => {
  const html = renderAdvertisePage();
  const graph = nodes(html);
  const org = graph.find((node) => node['@type'] === 'Organization');
  const page = graph.find((node) => node['@type'] === 'WebPage');
  assert.equal(org.name, 'The Daily Pulse');
  assert.equal(page.url, 'https://thedailypulse.space/advertise');
  assert.equal(page.name, 'Advertise and Sponsor | The Daily Pulse');
  assert.equal(page.isPartOf['@id'], 'https://thedailypulse.space/#website');
  assert.equal(html.includes('<title>Advertise and Sponsor | The Daily Pulse</title>'), true);
  assert.equal(html.includes('rel="canonical" href="https://thedailypulse.space/advertise"'), true);
  assert.equal(html.includes('name="robots" content="index, follow"'), true);
  assert.equal(html.includes('world, technology, and finance'), true);
  assert.equal(html.includes('Sponsored mention'), true);
  assert.equal(html.includes('Display placement'), true);
  assert.equal(html.includes('Category sponsorship'), true);
  assert.equal(html.includes('href="/tech"'), true);
  assert.equal(html.includes('href="/finance"'), true);
  assert.equal(html.includes('href="/world"'), true);
  assert.equal(html.includes(`href="mailto:${SPONSOR_CONTACT_EMAIL}"`), true);
  assert.equal(readFileSync(new URL('../privacy.html', import.meta.url), 'utf8').includes(`mailto:${SPONSOR_CONTACT_EMAIL}`), true);
  for (const word of ['$', 'price', 'testimonial', 'readers a month', 'ad-loader.js', 'consent.js', 'highperformanceformat', 'adsterra', '<iframe']) {
    assert.equal(html.toLowerCase().includes(word.toLowerCase()), false, word);
  }
  const footer = html.slice(html.toLowerCase().lastIndexOf('<footer'));
  assert.equal(footer.includes(SPONSOR_CONTACT_EMAIL), false);
  assert.equal(/andrew/i.test(footer), false);
  assert.equal(footer.includes('href="/advertise"'), true);
  assert.equal(adsAllowedOnPath('/advertise'), false);

  const res = {
    headers: {},
    statusCode: 0,
    body: '',
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    end() { this.ended = true; return this; },
  };
  await createAdvertiseHandler()({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Content-Type'], 'text/html; charset=utf-8');
  assert.equal(res.body.includes('Advertise and sponsor'), true);
  assert.equal(sitemapEntries([]).some((entry) => entry.loc === 'https://thedailypulse.space/advertise'), true);

  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(home.includes('<a href="/advertise" class="px-4 py-2 rounded-full'), true);
  assert.equal(home.includes('<a href="/advertise" class="hover:text-brand-400'), true);
  assert.equal(home.includes('openAdvertiseModal()'), true);
  const footerStart = home.toLowerCase().lastIndexOf('<footer');
  const footerEnd = home.toLowerCase().indexOf('</footer>', footerStart);
  const homeFooter = home.slice(footerStart, footerEnd);
  assert.equal(homeFooter.includes('href="/advertise"'), true);
  assert.equal(homeFooter.includes('<button'), false);
});
