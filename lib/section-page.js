/**
 * Turns the homepage template into one indexable section page.
 * The organization JSON-LD stays the site-wide description.
 */
import { escapeHtml } from './headline-render.js';
import { sectionById } from './sections.js';

const DESKTOP_ACTIVE = 'px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-md';
const DESKTOP_IDLE = 'px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 text-slate-600 hover:text-brand-600 hover:bg-brand-50';
const MOBILE_ACTIVE = 'block w-full text-left px-4 py-3 rounded-md bg-brand-50 font-medium text-brand-700';
const MOBILE_IDLE = 'block w-full text-left px-4 py-3 rounded-md hover:bg-brand-50 font-medium text-slate-700 transition-colors';

function replaceContent(html, marker, value) {
  const token = `${marker} content="`;
  const start = html.indexOf(token);
  if (start === -1) return html;
  const valueStart = start + token.length;
  const valueEnd = html.indexOf('"', valueStart);
  if (valueEnd === -1) return html;
  return `${html.slice(0, valueStart)}${escapeHtml(value)}${html.slice(valueEnd)}`;
}

function paintNav(html, activeId) {
  return html.replace(/<a\b[^>]*\bdata-section="(all|tech|finance|world)"[^>]*>/g, (tag, id) => {
    const mobile = tag.includes('data-nav="mobile"');
    const active = id === activeId;
    const cls = mobile
      ? (active ? MOBILE_ACTIVE : MOBILE_IDLE)
      : (active ? DESKTOP_ACTIVE : DESKTOP_IDLE);
    let next = tag.replace(/\saria-current="page"/g, '');
    if (next.includes('class="')) next = next.replace(/class="[^"]*"/, `class="${cls}"`);
    else next = next.replace('<a', `<a class="${cls}"`);
    if (active) next = next.replace('<a', '<a aria-current="page"');
    return next;
  });
}

export function applySection(html, sectionId) {
  const section = sectionById(sectionId);
  if (!section || typeof html !== 'string') return html;
  const canonical = `https://thedailypulse.space${section.path}`;
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(section.title)}</title>`);
  out = replaceContent(out, '<meta name="description"', section.description);
  out = replaceContent(out, '<meta property="og:title"', section.title);
  out = replaceContent(out, '<meta property="og:description"', section.description);
  out = replaceContent(out, '<meta property="og:url"', canonical);
  out = replaceContent(out, '<meta name="twitter:title"', section.title);
  out = replaceContent(out, '<meta name="twitter:description"', section.description);
  out = out.replace(
    /<link rel="canonical" href="[^"]*">/,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
  );
  out = out.replace(
    /(<span data-section-heading>)[^<]*(<\/span>)/,
    `$1${escapeHtml(section.heading)}$2`,
  );
  out = out.replace("window.__PULSE_SECTION__='all'", `window.__PULSE_SECTION__='${section.id}'`);
  return paintNav(out, section.id);
}
