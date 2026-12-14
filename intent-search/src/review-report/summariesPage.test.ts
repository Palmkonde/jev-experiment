import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { parseJsonl } from './files.ts';
import { mainPointsFile } from './mainPoints.ts';
import { extractiveSentences, SummariesPage } from './summariesPage.tsx';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const reviews = parseJsonl(read('seed/reviews.jsonl'));
const restaurants = parseJsonl<{ id: string; name: string }>(read('seed/restaurants.jsonl'));
const extractive = JSON.parse(read('review-sentiment/extractive.json'));

describe('saved main points', () => {
  it('are what the answer key gives for the reviews now', () => {
    const saved = JSON.parse(read('review-sentiment/main-points.json'));
    expect(saved, 'stale: see node review-sentiment/main-points.js').toEqual(mainPointsFile(reviews, parseJsonl(read('seed/answer-key.jsonl'))));
  });
});

describe('extractive floor', () => {
  it('gives 3 sentences for every restaurant, made from the reviews now', () => {
    const sentences = extractiveSentences(extractive, reviews);
    expect(Object.keys(sentences).sort()).toEqual(restaurants.map((r) => r.id).sort());
    for (const three of Object.values(sentences)) expect(three).toHaveLength(3);
  });

  it('fails loudly, naming the step, when a review text has changed', () => {
    const changed = [{ ...reviews[0], text: `${reviews[0].text} ใหม่` }, ...reviews.slice(1)];
    expect(() => extractiveSentences(extractive, changed)).toThrow('review-sentiment/extractive.py');
  });
});

describe('summary report page', () => {
  it('shows all 20 restaurants with their two floor summaries', () => {
    const page = renderToStaticMarkup(createElement(SummariesPage));
    expect(restaurants).toHaveLength(20);
    for (const { name } of restaurants) expect(page).toContain(`${name}</h2>`);
    expect(page.match(/Template floor<\/h3>/g)).toHaveLength(20);
    expect(page.match(/Extractive floor<\/h3>/g)).toHaveLength(20);
    expect(page).toContain('researcher’s idea');
  });
});
