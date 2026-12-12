/**
 * Static sponsor page. The address is the one already published on the
 * privacy, terms, and cookie pages. It stays out of the footer.
 */
import {
  ADVERTISE_DESCRIPTION,
  ADVERTISE_PATH,
  ADVERTISE_TITLE,
  SPONSOR_CONTACT_EMAIL,
} from './advertise-meta.js';
import {
  ORGANIZATION_ID,
  PUBLICATION_NAME,
  SITE_ORIGIN,
  WEBSITE_ID,
  escapeHtml,
  siteStructuredData,
} from './search-index.js';

const ADVERTISE_URL = `${SITE_ORIGIN}${ADVERTISE_PATH}`;

export { ADVERTISE_DESCRIPTION, ADVERTISE_TITLE, ADVERTISE_URL, SPONSOR_CONTACT_EMAIL };

function jsonLd() {
  const data = siteStructuredData();
  data['@graph'].push({
    '@type': 'WebPage',
    '@id': `${ADVERTISE_URL}#webpage`,
    url: ADVERTISE_URL,
    name: ADVERTISE_TITLE,
    description: ADVERTISE_DESCRIPTION,
    inLanguage: 'en',
    isPartOf: { '@id': WEBSITE_ID },
    publisher: { '@id': ORGANIZATION_ID },
  });
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function renderAdvertisePage() {
  const email = escapeHtml(SPONSOR_CONTACT_EMAIL);
  const mailto = `mailto:${email}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(ADVERTISE_TITLE)}</title>
    <meta name="description" content="${escapeHtml(ADVERTISE_DESCRIPTION)}">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="${ADVERTISE_URL}">
    <link rel="alternate" type="application/rss+xml" title="${escapeHtml(PUBLICATION_NAME)}" href="${SITE_ORIGIN}/rss.xml">
    <meta property="og:title" content="${escapeHtml(ADVERTISE_TITLE)}">
    <meta property="og:description" content="${escapeHtml(ADVERTISE_DESCRIPTION)}">
    <meta property="og:url" content="${ADVERTISE_URL}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${escapeHtml(PUBLICATION_NAME)}">
    <meta property="og:image" content="${SITE_ORIGIN}/og-home.jpg">
    <script type="application/ld+json">${jsonLd()}</script>
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" href="/favicon-32.png">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="stylesheet" href="/site.css">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap" media="print" onload="this.media='all'">
    <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap"></noscript>
    <script src="/cookieless-analytics.js" defer></script>
</head>
<body class="bg-slate-50 text-slate-800 font-sans">
    <header class="bg-gradient-to-r from-white via-white to-brand-50 border-b border-brand-100 py-4">
        <div class="max-w-4xl mx-auto px-8">
            <a href="/" class="flex items-center gap-2 text-slate-900">
                <img src="/dp-logo.jpg" width="32" height="32" alt="The Daily Pulse logo" class="w-8 h-8 object-contain">
                <div>
                    <p class="text-xl font-bold tracking-tight leading-none">${escapeHtml(PUBLICATION_NAME)}</p>
                    <p class="text-[10px] text-slate-500 font-medium tracking-wider uppercase">Live Aggregator</p>
                </div>
            </a>
        </div>
    </header>
    <div class="max-w-4xl mx-auto px-8 py-8">
        <h1 class="text-4xl font-bold mb-2 bg-gradient-to-r from-brand-600 to-brand-700 bg-clip-text text-transparent">Advertise and sponsor</h1>
        <p class="mb-8 text-slate-600">For sponsors who want to sit alongside the day's headlines.</p>

        <p class="mb-4 text-slate-700 leading-relaxed">The Daily Pulse gathers world, technology, and finance headlines from public feeds onto one page. Readers open it to catch up on those three beats.</p>

        <h2 class="text-2xl font-bold mt-8 mb-3 text-slate-900 border-l-4 border-brand-500 pl-4">Who this is for</h2>
        <p class="mb-4 text-slate-700 leading-relaxed">The audience is people reading world news, technology headlines, and finance and markets coverage in the same visit. A sponsorship sits next to that reading. It does not replace the headlines.</p>

        <h2 class="text-2xl font-bold mt-8 mb-3 text-slate-900 border-l-4 border-brand-500 pl-4">Ways to take part</h2>
        <p class="mb-4 text-slate-700 leading-relaxed">Three formats. Each one is labeled so a reader can tell it from a news headline.</p>

        <h3 class="text-xl font-bold mt-8 mb-3 text-slate-900">Sponsored mention</h3>
        <p class="mb-4 text-slate-700 leading-relaxed">A short, labeled note in the style of a newsletter mention. It appears with the day's headlines and names the sponsor. It is not presented as a news story.</p>

        <h3 class="text-xl font-bold mt-8 mb-3 text-slate-900">Display placement</h3>
        <p class="mb-4 text-slate-700 leading-relaxed">A display position on the homepage or on a story page. The placement is marked as an advertisement.</p>

        <h3 class="text-xl font-bold mt-8 mb-3 text-slate-900">Category sponsorship</h3>
        <p class="mb-4 text-slate-700 leading-relaxed">Sponsor one section of the site: <a class="underline decoration-slate-300 underline-offset-2" href="/tech">Technology</a>, <a class="underline decoration-slate-300 underline-offset-2" href="/finance">Finance</a>, or <a class="underline decoration-slate-300 underline-offset-2" href="/world">Global</a>. The section keeps its headlines. The sponsorship is labeled as a sponsorship.</p>

        <h2 class="text-2xl font-bold mt-8 mb-3 text-slate-900 border-l-4 border-brand-500 pl-4">Get in touch</h2>
        <p class="mb-4 text-slate-700 leading-relaxed">Email the operator and say which format you have in mind. <a class="underline decoration-slate-300 underline-offset-2 font-semibold text-brand-700" href="${mailto}">${email}</a></p>

        <div class="mt-12 pt-8 border-t border-slate-200">
            <a href="/" class="inline-flex items-center gap-2 text-brand-600 hover:text-brand-700 font-semibold transition-colors">Back to Home</a>
        </div>
    </div>

    <footer class="bg-gradient-to-br from-slate-900 to-slate-800 text-slate-400 py-12 mt-8">
        <div class="max-w-7xl mx-auto px-4 text-center">
            <nav aria-labelledby="explore-other-sites" class="mb-8">
                <h2 id="explore-other-sites" class="text-sm font-semibold text-slate-300 mb-3">Explore our other sites</h2>
                <ul class="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 list-none m-0 p-0 text-sm font-semibold">
                    <li>
                        <a href="https://www.lushlandsmanagement.com/?utm_source=dailypulse&amp;utm_medium=crosslink&amp;utm_campaign=footer-2026-11" class="inline-block py-2 text-slate-300 hover:text-brand-400 focus-visible:text-brand-400 transition-colors">LushLands Management</a>
                    </li>
                    <li>
                        <a href="https://www.weeklymealplan.space/?utm_source=dailypulse&amp;utm_medium=crosslink&amp;utm_campaign=footer-2026-11" class="inline-block py-2 text-slate-300 hover:text-brand-400 focus-visible:text-brand-400 transition-colors">Weekly Meal Planner</a>
                    </li>
                </ul>
            </nav>
            <nav aria-labelledby="legal-pages" class="mb-8">
                <h2 id="legal-pages" class="sr-only">Legal</h2>
                <ul class="flex flex-wrap justify-center gap-6 text-sm font-semibold text-slate-300 list-none m-0 p-0">
                    <li><a href="/privacy.html" class="hover:text-brand-400 transition-colors">Privacy Policy</a></li>
                    <li><a href="/terms.html" class="hover:text-brand-400 transition-colors">Terms of Service</a></li>
                    <li><a href="/cookies.html" class="hover:text-brand-400 transition-colors">Cookie Policy</a></li>
                    <li><a href="/advertise" class="hover:text-brand-400 transition-colors">Advertise</a></li>
                </ul>
            </nav>
            <p class="text-xs text-slate-600">&copy; 2026 The Daily Pulse. Content aggregated from RSS feeds.</p>
        </div>
    </footer>
</body>
</html>`;
}
