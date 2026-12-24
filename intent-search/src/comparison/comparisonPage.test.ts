import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ComparisonPage } from './comparisonPage.tsx';

describe('BGE-M3 vs Jev page, from the saved files', () => {
  const page = renderToStaticMarkup(createElement(ComparisonPage)).replace(/<[^>]+>/g, ' ').replaceAll('&#x27;', "'").replace(/\s+/g, ' ');
  const from = page.indexOf('Other typed-decision models');
  const section = page.slice(from, page.indexOf('As the menu grows', from));

  it('gives d1-2B, alone and after BGE-M3, a verdict against Jev and against BGE-M3 + Jev', () => {
    const difference = '[+−]\\d\\.\\d\\d \\([+−]\\d\\.\\d\\d to [+−]\\d\\.\\d\\d\\): (clearly better|clearly worse|no clear difference)';
    expect(section).toMatch(new RegExp(`d1-2B 0\\.53 [^A-Z]*?${difference} –`));
    expect(section).toMatch(new RegExp(`BGE-M3 \\+ d1-2B 0\\.\\d\\d [^A-Z]*?${difference} ${difference}`));
    expect(section).toMatch(new RegExp(` OpenThai-SystemOne 0\\.\\d\\d [^A-Z]*?${difference} –`));
    expect(section).toMatch(new RegExp(`BGE-M3 \\+ OpenThai-SystemOne 0\\.\\d\\d [^A-Z]*?${difference} ${difference}`));
  });

  it('says that they were added later, where they ran, whether runs differed, and what the cost leaves out', () => {
    for (const part of ['added after the first results were seen', 'company server with an NVIDIA T4', 'Apple M2 Mac with 16 GB', 'requests of 43 and 42', '$0 per call, Mac not included', "none of d1-2B's 15,750 relatedness values changed", '$0 per call, server cost not included', 'Jev was measured on another day', 'not model speed']) {
      expect(section).toContain(part);
    }
    expect(section).toMatch(/OpenThai-SystemOne's 3,150 relatedness values changed/);
    for (const arm of ['d1-2B', 'OpenThai-SystemOne', 'BGE-M3 \\+ d1-2B', 'BGE-M3 \\+ OpenThai-SystemOne']) expect(section).toMatch(new RegExp(`${arm} 20 of 20 [\\d.]+ (ms|s)`));
  });

  it('times the added models on larger menus, and says what was left out', () => {
    for (const [size, arm] of [['1,000', 'd1-2B'], ['1,000', 'OpenThai-SystemOne'], ['10,000', 'BGE-M3 \\+ d1-2B'], ['10,000', 'BGE-M3 \\+ OpenThai-SystemOne']]) {
      expect(section).toMatch(new RegExp(` ${size} ${arm} 20 of 20 [\\d.]+ (ms|s)`));
    }
    expect(section).toContain('Neither model was timed alone on 10,000 names');
    expect(section).toContain('each of its searches has its own query');
  });

  it('says that the scores depend on the other names in the request', () => {
    expect(section).toMatch(/depends on the other names in the request.*d1-2B: with the top 20 alone instead of all 85, 3,000 of 3,000 moved.*OpenThai-SystemOne: with the top 20 alone/);
  });

  it('scores every added arm on the query variants', () => {
    const variants = section.slice(section.indexOf('R-precision on the query variants'), section.indexOf('Response time and cost'));
    for (const arm of ['Jev', 'd1-2B', 'OpenThai-SystemOne', 'BGE-M3 \\+ Jev', 'BGE-M3 \\+ d1-2B', 'BGE-M3 \\+ OpenThai-SystemOne']) expect(variants).toMatch(new RegExp(` ${arm}(?: 0\\.\\d\\d(?: \\([^)]*\\))?){5} `));
    expect(section).toContain('3 times on the base queries and once on the query variants');
  });

  it('names each pair by its models, and gives the shortlist size where sizes are compared', () => {
    expect(page).not.toMatch(/combined/i);
    for (const part of ['BGE-M3 + Jev: BGE-M3 picks a shortlist of 20 names', 'BGE-M3 + Jev (top 20) 0.76', 'BGE-M3 + Jev (top 50) 0.83', 'Jev alone (all 85) 0.84']) expect(page).toContain(part);
  });

  it('lists the top names of all eight arms for each query and variant', () => {
    const cards = page.slice(page.indexOf('Each query: the top names'), page.indexOf('What the Jev runs used'));
    // 30 base queries and their 120 variants.
    for (const arm of ['BM25', 'Jev', 'BGE-M3 \\+ Jev', 'd1-2B', 'BGE-M3 \\+ d1-2B', 'OpenThai-SystemOne', 'BGE-M3 \\+ OpenThai-SystemOne']) {
      expect(cards.match(new RegExp(`(?<!\\+) ${arm} R-precision 0?\\d?\\.?`, 'g'))).toHaveLength(150);
    }
    expect(cards).toMatch(/· OpenThai 0\.\d{3}/);
    expect(cards).toMatch(/· d1-2B 0\.\d{3}/);
  });

  it('leaves the first arms’ tables as they were', () => {
    expect(page.slice(0, page.indexOf('Each query: the top names'))).not.toMatch(/d1-2B|SystemOne/);
    expect(page.slice(0, from)).toContain('Jev 0.84');
  });
});
