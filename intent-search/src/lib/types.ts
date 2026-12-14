// The shapes the search, the API routes and the page share. Terms follow GLOSSARY.md.
import type { ASPECTS, NOT_MENTIONED, POLARITIES } from './constants.ts';

export type Split = { outside: string; inside: string };
export type Answer = { chosen: string[]; probabilities: Record<string, number> };
// The Regex parser answers all four; the Jev parser answers type only.
export type Answers = { type: Answer; unwanted?: Answer; wantedTags?: Answer; unwantedTags?: Answer };

// A noul's criteria are true and false; a choice question's are its options.
export type Question = { type: string; instructions: string | { candidate: string; question: string }; criteria: Record<string, string> };
export type JevRequest = { state: { query?: string; unwanted?: string; basket?: string[]; review?: string }; model: string; questions: Record<string, Question> };
type JevAnswer = { noul?: number; choice?: string; probabilities?: Record<string, number> };
export type JevResponse = { answers?: Record<string, JevAnswer | undefined>; model?: string; usage?: { input_tokens: number; output_tokens: number } };
export type JevCall = { request: JevRequest; response: JevResponse };

export type Restaurant = { id: string; name: string; categories: string[] };
export type Delivery = { distanceKm: number; deliveryMinutes: number };
export type MenuEntry = { id: string; name: string; price: number };
export type MenuItem = MenuEntry &
  Delivery & {
    foodTypes: string[];
    tags: string[];
    restaurant: Restaurant;
    factors?: { type: number; tag: number; exclusion: number };
    confidence?: number;
    relatedness?: number;
    unwantedProbability?: number;
  };
export type RecommendedRestaurant = Restaurant & Delivery & Rating & { confidence?: number; relatedness?: number };

export type SearchResult = {
  split: Split;
  answers: Answers;
  // After the Jev parser: { wanted }. After the Regex parser: { request, response }.
  raw: { wanted?: JevCall | null; request?: { query: string }; response?: Answers };
  relatednessAndUnwantedRaw: JevCall | null;
  menuItems: MenuItem[];
  hiddenMenuItems: MenuItem[];
  restaurants: RecommendedRestaurant[];
};

export type Stars = 1 | 2 | 3 | 4 | 5;
export type Polarity = (typeof POLARITIES)[number];
export type Aspect = (typeof ASPECTS)[number];
export type Field = 'overall' | Aspect;
// What a field can be labelled: only an aspect can be not mentioned.
export type Label = Polarity | typeof NOT_MENTIONED;
export type ReviewLabel = { label: Polarity; byHand: boolean };
// The person's labels, as seed/review-hand-labels.json holds them: by review id, then field.
export type HandLabels = Record<string, Partial<Record<Field, Label>>>;
export type Review = {
  id: string;
  stars: Stars;
  text: string;
  posted_on: string;
  // The labeller's, or a hand label in its place: overall is null when there are no labels, and an aspect the review does not mention is left out.
  overall: ReviewLabel | null;
  aspects: Partial<Record<Aspect, ReviewLabel>>;
  // A field has a hand label, even one that says an aspect is not mentioned and so is left out above.
  byHand: boolean;
  // reviewCount and averageStars cover every restaurant the reviewer reviewed. flag is the star of the Reviewer flag.
  reviewer: { name: string; reviewCount: number; averageStars: number; flag: 1 | 5 | null };
};
// averageStars is null when there is no review.
export type Rating = { averageStars: number | null; reviewCount: number };
export type ReviewsReply = Rating & { reviews: Review[]; starCounts: Record<Stars, number> };

export type TopUp = { menuItemIds: string[]; total: number };
export type TopUpsReply = {
  probabilities: Record<string, number> | null;
  unwantedProbabilities: Record<string, number> | null;
  topUps: TopUp[];
  hiddenMenuItemIds: string[];
  raw: JevCall | null;
};
