import { handler } from '../netlify/functions/sitemap.js';
import { toVercel } from './_lib/netlify-adapter.js';

export default toVercel(handler);
