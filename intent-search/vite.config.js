import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { loadDb } from './src/db.js';
import { search } from './src/search.js';

// GET /api/search?q=<query>&parser=regex|jev[&maxPrice=N][&maxMinutes=N] -> the search result as JSON,
// or { error } when the search throws. A missing or empty filter means no filter.
// Dev server only. The key stays here: it is not VITE_-prefixed, so Vite never sends it to the browser.
function searchApi(apiKey) {
  return {
    name: 'search-api',
    configureServer(server) {
      const db = loadDb(resolve(import.meta.dirname, 'intent.db'));
      server.middlewares.use('/api/search', async (req, res) => {
        const params = new URL(req.url, 'http://localhost').searchParams;
        // Number('') is 0, so an empty filter box must become no filter, not 0.
        const filter = (name) => (params.get(name) ? Number(params.get(name)) : undefined);
        let body;
        try {
          body = await search(db, params.get('q') ?? '', params.get('parser'), {
            apiKey,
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
  plugins: [react(), mode !== 'test' && searchApi(loadEnv(mode, import.meta.dirname, '').TYPESAFE_API_KEY)],
}));
