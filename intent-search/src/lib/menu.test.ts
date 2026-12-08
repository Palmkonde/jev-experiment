import { afterEach, describe, expect, it, vi } from 'vitest';
import { rebuildDb } from '../server/db.ts';
import { menu } from './menu.ts';

const db = rebuildDb(':memory:');

describe('menu request', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the restaurant\'s menu items in seed order, not id order, without calling Jev', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(menu(db, 'near-fried-chicken')).toEqual({
      menuItems: [
        { id: 'fried-chicken-65', name: 'ไก่ทอดหาดใหญ่ (เล็ก)', price: 65 },
        { id: 'fried-chicken-95', name: 'ไก่ทอดหาดใหญ่ (ใหญ่)', price: 95 },
        { id: 'fried-chicken-139', name: 'ไก่ทอดหาดใหญ่ (ครอบครัว)', price: 139 },
        { id: 'garlic-fried-chicken-rice-70', name: 'ข้าวไก่ทอดกระเทียม', price: 70 },
        { id: 'fried-chicken-with-rice-60', name: 'ไก่ทอดกับข้าวสวย', price: 60 },
        { id: 'near-fried-chicken-6', name: 'ส้มตำไทย', price: 45 },
      ],
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(['no-such-restaurant', ''])('rejects the unknown restaurant "%s"', (id) => {
    expect(() => menu(db, id)).toThrow(`Unknown restaurant "${id}"`);
  });
});
