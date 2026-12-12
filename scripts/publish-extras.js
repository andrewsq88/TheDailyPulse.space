/**
 * After Vite copies the site, keep privacy.html available and, when the
 * publishers respond, bake the latest headlines into the HTML for crawlers.
 * A feed outage must not fail the deploy; the browser still calls the function.
 * IndexNow is notified when INDEXNOW_KEY is set. The key is public, but it is
 * read from the environment and never printed.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { getStories, itemListJsonLd, resetFeedCache, storyCardsHtml } from '../netlify/functions/feeds.js';
import { indexNowUrls, pingIndexNow, writeIndexNowKeyFile } from '../lib/search-index.js';

function replaceMarked(html, name, contents) {
  const pattern = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  if (!pattern.test(html)) return html;
  return html.replace(pattern, `<!-- ${name}:start -->\n${contents}\n<!-- ${name}:end -->`);
}

await copyFile(new URL('../privacy.html', import.meta.url), new URL('../dist/privacy.html', import.meta.url));
await copyFile(new URL('../terms.html', import.meta.url), new URL('../dist/terms.html', import.meta.url));
await copyFile(new URL('../cookies.html', import.meta.url), new URL('../dist/cookies.html', import.meta.url));

const indexPath = new URL('../dist/index.html', import.meta.url);
let html = await readFile(indexPath, 'utf8');
let stories = [];

try {
  resetFeedCache();
  const result = await getStories();
  stories = result.stories;
  const top = stories.slice(0, 12);
  if (top.length) {
    html = replaceMarked(html, 'headlines', storyCardsHtml(top));
    html = replaceMarked(
      html,
      'headline-jsonld',
      `<script type="application/ld+json">${itemListJsonLd(top)}</script>`,
    );
    if (top[0].thumbnail) {
      const preload = `<link rel="preload" as="image" href="${String(top[0].thumbnail).replace(/"/g, '&quot;')}">`;
      html = replaceMarked(html, 'lcp-preload', preload);
    }
    console.log(`Injected ${top.length} headlines into dist/index.html`);
  } else {
    console.warn('Headline injection skipped: no stories returned');
  }
} catch (error) {
  console.warn(`Headline injection skipped: ${error instanceof Error ? error.message : error}`);
}

await mkdir(new URL('../build/', import.meta.url), { recursive: true });
await writeFile(new URL('../build/home-template.html', import.meta.url), html);
await rm(indexPath, { force: true });
console.log('Homepage template written to build/home-template.html; dist/index.html removed so / is dynamic');

try {
  const keyFile = await writeIndexNowKeyFile(new URL('../dist/', import.meta.url));
  if (!keyFile.written) {
    console.warn('IndexNow skipped: INDEXNOW_KEY is not set');
  } else {
    await pingIndexNow(indexNowUrls(stories), { timeoutMs: 8000, log: console });
  }
} catch {
  console.warn('IndexNow skipped: key file or ping failed');
}
