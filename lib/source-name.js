/**
 * Feed channel titles are often section labels. Cards and story pages show
 * the publication name a reader would recognize.
 */
export function cleanSourceName(value) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (/yahoo!?\s*finance/i.test(text)) return 'Yahoo Finance';
  if (/^nyt\b/i.test(text) || /\bnew york times\b/i.test(text)) return 'The New York Times';
  if (/^bbc\b/i.test(text)) return 'BBC News';
  if (/^techcrunch\b/i.test(text)) return 'TechCrunch';
  if (/^the verge\b/i.test(text)) return 'The Verge';
  if (/^cointelegraph\b/i.test(text)) return 'Cointelegraph';
  return text;
}
