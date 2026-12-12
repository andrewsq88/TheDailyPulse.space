/** Indexable section pages. Paths stay extensionless and match the nav labels. */
export const SECTIONS = Object.freeze([
  Object.freeze({
    id: 'tech',
    path: '/tech',
    label: 'Technology',
    title: 'Technology News | The Daily Pulse',
    description: 'Technology headlines from TechCrunch, The Verge, and other publishers, gathered on one page by The Daily Pulse.',
    heading: 'Technology',
    listName: 'Technology Stories',
  }),
  Object.freeze({
    id: 'finance',
    path: '/finance',
    label: 'Finance',
    title: 'Finance and Markets News | The Daily Pulse',
    description: 'Markets and finance headlines from Yahoo Finance, Cointelegraph, and other publishers, gathered on one page by The Daily Pulse.',
    heading: 'Finance',
    listName: 'Finance Stories',
  }),
  Object.freeze({
    id: 'world',
    path: '/world',
    label: 'Global',
    title: 'World News | The Daily Pulse',
    description: 'Global headlines from BBC News, The New York Times, and other publishers, gathered on one page by The Daily Pulse.',
    heading: 'Global',
    listName: 'Global Stories',
  }),
]);

export function sectionById(id) {
  return SECTIONS.find((section) => section.id === id) || null;
}
