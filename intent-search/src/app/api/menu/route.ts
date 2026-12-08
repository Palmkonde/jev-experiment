import { menu } from '../../../lib/menu.ts';
import { route } from '../../../server/api.ts';

// GET /api/menu?restaurant=<id> -> the restaurant's menu items as JSON.
export const GET = route((params, { db }) => menu(db, params.get('restaurant') ?? ''));
