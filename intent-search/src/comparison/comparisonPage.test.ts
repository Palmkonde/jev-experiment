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

  it('says that OpenThai-SystemOne is slower on a query it has not seen', () => {
    expect(section).toContain('The first search of each query took 8.4 s to 9.0 s on all 85 names, and 2.2 s to 2.6 s after BGE-M3');
  });

  it('says that the scores depend on the other names in the request', () => {
    expect(section).toMatch(/depends on the other names in the request.*d1-2B: with the top 20 alone instead of all 85, 3,000 of 3,000 moved.*OpenThai-SystemOne: with the top 20 alone/);
  });

  it('names each pair by its models, and gives the shortlist size where sizes are compared', () => {
    expect(page).not.toMatch(/combined/i);
    for (const part of ['BGE-M3 + Jev: BGE-M3 picks a shortlist of 20 names', 'BGE-M3 + Jev (top 20) 0.76', 'BGE-M3 + Jev (top 50) 0.83', 'Jev alone (all 85) 0.84']) expect(page).toContain(part);
  });

  it('leaves the first arms’ tables as they were', () => {
    expect(page.slice(0, from)).not.toMatch(/d1-2B|SystemOne/);
    expect(page.slice(0, from)).toContain('Jev 0.84');
  });
});
