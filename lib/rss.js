import { SITE_DESCRIPTION, SITE_ORIGIN, PUBLICATION_NAME, escapeXml } from './search-index.js';
import { cleanSourceName } from './source-name.js';
import { storyUrl } from './story-url.js';

function rfc822(value) {
  const timestamp = Date.parse(value || '');
  if (Number.isNaN(timestamp)) return '';
  return new Date(timestamp).toUTCString();
}

export function renderRss(stories) {
  const items = [...(stories || [])]
    .filter((story) => story?.title && story?.link)
    .slice(0, 50);
  const body = items.map((story) => {
    const page = storyUrl(story.link);
    const lines = [
      '    <item>',
      `      <title>${escapeXml(story.title)}</title>`,
      `      <link>${escapeXml(page)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(page)}</guid>`,
    ];
    const published = rfc822(story.pubDate);
    if (published) lines.push(`      <pubDate>${escapeXml(published)}</pubDate>`);
    if (story.description) lines.push(`      <description>${escapeXml(story.description)}</description>`);
    const source = cleanSourceName(story.sourceName);
    if (source) lines.push(`      <source url="${escapeXml(story.link)}">${escapeXml(source)}</source>`);
    lines.push('    </item>');
    return lines.join('\n');
  }).join('\n');
  const inner = body ? `\n${body}\n` : '\n';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>${escapeXml(PUBLICATION_NAME)}</title>\n    <link>${SITE_ORIGIN}/</link>\n    <description>${escapeXml(SITE_DESCRIPTION)}</description>\n    <language>en</language>${inner}  </channel>\n</rss>\n`;
}
