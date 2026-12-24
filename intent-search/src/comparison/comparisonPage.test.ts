import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ComparisonPage } from './comparisonPage.tsx';

describe('BGE-M3 vs Jev page, from the saved files', () => {
  const page = renderToStaticMarkup(createElement(ComparisonPage)).replace(/<[^>]+>/g, ' ').replaceAll('&#x27;', "'").replace(/\s+/g, ' ');
  const from = page.indexOf('Another typed-decision model');
  const section = page.slice(from, page.indexOf('As the menu grows', from));

  it('gives d1-2B, alone and after BGE-M3, a verdict against Jev and against Combined', () => {
    const difference = '[+−]\\d\\.\\d\\d \\([+−]\\d\\.\\d\\d to [+−]\\d\\.\\d\\d\\): (clearly better|clearly worse|no clear difference)';
    expect(section).toMatch(new RegExp(`d1-2B 0\\.53 [^A-Z]*?${difference} –`));
    expect(section).toMatch(new RegExp(`BGE-M3, then d1-2B 0\\.\\d\\d [^A-Z]*?${difference} ${difference}`));
  });

  it('says that it was added later, where it ran, that no run differed, and what its cost leaves out', () => {
    for (const part of ['added after the first results were seen', 'company server with an NVIDIA T4', "none of d1-2B's 15,750 relatedness values changed", '$0 per call, server cost not included', 'Jev was measured on another day', 'not model speed']) {
      expect(section).toContain(part);
    }
    expect(section).toMatch(/d1-2B 20 of 20 [\d.]+ (ms|s)/);
  });

  it('says that the scores depend on the other names in the request', () => {
    expect(section).toMatch(/depends on the other names in the request.*3,000 of 3,000 names another relatedness.*reversing those 20 names/);
  });

  it('leaves the first arms’ tables as they were', () => {
    expect(page.slice(0, from)).not.toContain('d1-2B');
    expect(page.slice(0, from)).toContain('Jev 0.84');
  });
});
