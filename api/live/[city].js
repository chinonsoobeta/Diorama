// Live reports online: Vercel runs this for /api/live/<city>. At home the dev server does the same (vite.config.js).
import { liveRouter } from '../../tools/live-proxy.js';

export default liveRouter(process.env.TRANSLINK_API_KEY);
