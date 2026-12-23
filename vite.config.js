import { defineConfig, loadEnv } from 'vite';
import { liveRouter } from './tools/live-proxy.js';
import { release } from './tools/release.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const live = (s) => { s.middlewares.use('/api/live', liveRouter(env.TRANSLINK_API_KEY)); };
  return {
    plugins: [{
      name: 'live-positions',
      configureServer: live, configurePreviewServer: live,
    }, release()],
    worker: { format: 'es' },
    server: { watch: { ignored: ['**/data/**'] } },
    build: { chunkSizeWarningLimit: 2500, rollupOptions: { input: ['index.html', 'map.html', '404.html'] } }, // the front page, the map, and the page for addresses that lead nowhere
  };
});
