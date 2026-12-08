import { route } from '../../../server/api.ts';
import { topUps } from '../../../lib/topUps.ts';

// GET /api/top-ups?restaurant=<id>&parser=regex|jev&basket=<id,id>&unwanted=<foodType,foodType>[&unwantedTags=<tag,tag>][&inside=<text>]
// -> the top-ups and hidden menu item ids as JSON. unwanted and unwantedTags are the Regex parser's unwanted food types and tags; inside
// is the search's text inside negation (split.inside), asked about by the Jev parser. basket, unwanted, unwantedTags and inside may be empty.
export const GET = route((params, { db }) => {
  const list = (name: string) => (params.get(name) ? params.get(name)!.split(',') : []);
  return topUps(db, {
    restaurantId: params.get('restaurant') ?? '',
    parser: params.get('parser'),
    basket: list('basket'),
    unwanted: list('unwanted'),
    unwantedTags: list('unwantedTags'),
    inside: params.get('inside') ?? '',
    apiKey: process.env.TYPESAFE_API_KEY,
  });
});
