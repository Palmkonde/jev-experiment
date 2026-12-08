import { search } from '../../../lib/search.ts';
import { route } from '../../../server/api.ts';

// GET /api/search?q=<query>&parser=regex|jev[&maxPrice=N][&maxMinutes=N] -> the search result as JSON.
// A missing or empty filter means no filter.
export const GET = route((params, { db, tokenizerUrl }) => {
  const filter = (name: string) => (params.get(name) ? Number(params.get(name)) : undefined);
  return search(db, params.get('q') ?? '', params.get('parser'), {
    apiKey: process.env.TYPESAFE_API_KEY,
    tokenizerUrl,
    maxPrice: filter('maxPrice'),
    maxMinutes: filter('maxMinutes'),
  });
});
