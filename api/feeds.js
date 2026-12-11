import { handler } from '../netlify/functions/feeds.js';
import { toVercel } from './_lib/netlify-adapter.js';

export default toVercel(handler);
