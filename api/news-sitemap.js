import { handler } from '../netlify/functions/news-sitemap.js';
import { toVercel } from './_lib/netlify-adapter.js';

export default toVercel(handler);
