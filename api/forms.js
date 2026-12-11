import { handler } from '../netlify/functions/forms.js';
import { toVercel } from './_lib/netlify-adapter.js';

export default toVercel(handler);
