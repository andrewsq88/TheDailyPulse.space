import { handler } from '../netlify/functions/story.js';
import { toVercel } from './_lib/netlify-adapter.js';

export default toVercel(handler);
