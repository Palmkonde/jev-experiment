import { reviews } from '../../../lib/reviews.ts';
import { route } from '../../../server/api.ts';

// GET /api/reviews?restaurant=<id> -> the restaurant's reviews, average, count and count per star as JSON.
export const GET = route((params, { db }) => reviews(db, params.get('restaurant') ?? ''));
