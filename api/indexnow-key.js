import { handler } from '../netlify/functions/indexnow-key.js';
import { toVercel } from './_lib/netlify-adapter.js';

export default toVercel(handler);
