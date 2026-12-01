import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { rebuildDb } from './src/db.js';
import { search } from './src/search.js';
import { startTokenizerServer } from './src/tokenizerServer.js';

// GET /api/search?q=<query>&parser=regex|jev[&maxPrice=N][&maxMinutes=N] -> the search result as JSON,
// or { error } when the search throws. A missing or empty filter means no filter.
function searchApi({ TYPESAFE_API_KEY: apiKey, TOKENIZER_PORT }) {
  return {
    name: 'search-api',
    async configureServer(server) {
      const { url: tokenizerUrl } = await startTokenizerServer(TOKENIZER_PORT);
      const db = rebuildDb(resolve(import.meta.dirname, 'intent.db'));
      server.middlewares.use('/api/search', async (req, res) => {
        const params = new URL(req.url, 'http://localhost').searchParams;
        const filter = (name) => (params.get(name) ? Number(params.get(name)) : undefined);
        let body;
        try {
          body = await search(db, params.get('q') ?? '', params.get('parser'), {
            apiKey,
            tokenizerUrl,
            maxPrice: filter('maxPrice'),
            maxMinutes: filter('maxMinutes'),
          });
        } catch (err) {
          res.statusCode = 500;
          body = { error: err.message };
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(body));
      });
    },
  };
}

// Vitest also starts a Vite server (mode 'test'); skip the API there so tests don't rebuild intent.db.
export default defineConfig(({ mode }) => ({
  plugins: [react(), mode !== 'test' && searchApi(loadEnv(mode, import.meta.dirname, ''))],
  // The tokenizer's Python environment is no part of the page: keep Vite from watching it or scanning its HTML files.
  server: { watch: { ignored: ['**/tokenizer/.venv/**'] } },
  optimizeDeps: { entries: ['index.html'] },
  test: { globalSetup: './src/tokenizer.globalSetup.js' },
}));
