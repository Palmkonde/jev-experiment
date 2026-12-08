import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { rebuildDb } from './src/db.js';
import { menu } from './src/menu.js';
import { search } from './src/search.js';
import { startTokenizerServer } from './src/tokenizerServer.js';
import { topUps } from './src/topUps.js';

// GET /api/search?q=<query>&parser=regex|jev[&maxPrice=N][&maxMinutes=N] -> the search result as JSON.
// A missing or empty filter means no filter.
// GET /api/menu?restaurant=<id> -> the restaurant's menu items as JSON.
// GET /api/top-ups?restaurant=<id>&parser=regex|jev&basket=<id,id>&unwanted=<foodType,foodType>[&unwantedTags=<tag,tag>][&inside=<text>]
// -> the top-ups and hidden menu item ids as JSON. unwanted and unwantedTags are the Regex parser's unwanted food types and tags; inside
// is the search's text inside negation (split.inside), asked about by the Jev parser. basket, unwanted, unwantedTags and inside may be empty.
// All answer 500 with { error } when they throw.
function api({ TYPESAFE_API_KEY: apiKey, TOKENIZER_PORT }) {
  return {
    name: 'api',
    async configureServer(server) {
      const { url: tokenizerUrl } = await startTokenizerServer(TOKENIZER_PORT);
      const db = rebuildDb(resolve(import.meta.dirname, 'intent.db'));
      const route = (path, handle) =>
        server.middlewares.use(path, async (req, res) => {
          let body;
          try {
            body = await handle(new URL(req.url, 'http://localhost').searchParams);
          } catch (err) {
            res.statusCode = 500;
            body = { error: err.message };
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(body));
        });
      route('/api/search', (params) => {
        const filter = (name) => (params.get(name) ? Number(params.get(name)) : undefined);
        return search(db, params.get('q') ?? '', params.get('parser'), {
          apiKey,
          tokenizerUrl,
          maxPrice: filter('maxPrice'),
          maxMinutes: filter('maxMinutes'),
        });
      });
      route('/api/menu', (params) => menu(db, params.get('restaurant') ?? ''));
      route('/api/top-ups', (params) => {
        const list = (name) => (params.get(name) ? params.get(name).split(',') : []);
        return topUps(db, {
          restaurantId: params.get('restaurant') ?? '',
          parser: params.get('parser'),
          basket: list('basket'),
          unwanted: list('unwanted'),
          unwantedTags: list('unwantedTags'),
          inside: params.get('inside') ?? '',
          apiKey,
        });
      });
    },
  };
}

// Vitest also starts a Vite server (mode 'test'); skip the API there so tests don't rebuild intent.db.
export default defineConfig(({ mode }) => ({
  plugins: [react(), mode !== 'test' && api(loadEnv(mode, import.meta.dirname, ''))],
  // The Python environments are no part of the page: keep Vite from watching them or scanning their HTML files.
  server: { watch: { ignored: ['**/tokenizer/.venv/**', '**/bge-m3-vs-jev/.venv/**'] } },
  optimizeDeps: { entries: ['index.html'] },
  test: { globalSetup: './src/tokenizer.globalSetup.js' },
}));
