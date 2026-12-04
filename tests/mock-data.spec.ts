import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAGE_SIZE,
  EMPTY_SCENARIO_KEYWORD,
  MockResourceTransport,
  allDemoItems,
  normalizeScenario,
  scenarioCertified,
} from '../miniprogram/services/resource';
import { RESOURCE_ITEMS } from '../miniprogram/mock/resource-data';

describe('the mock dataset is fictional and complete', () => {
  it('holds 20 records with both directions', () => {
    expect(RESOURCE_ITEMS.length).toBe(20);
    expect(allDemoItems().length).toBe(20);
    const directions = new Set(RESOURCE_ITEMS.map((item) => item.direction));
    expect(directions).toEqual(new Set(['offer', 'demand']));
  });

  it('gives every record the fields the card needs', () => {
    for (const item of RESOURCE_ITEMS) {
      expect(item.id.length).toBeGreaterThan(0);
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.summary.length).toBeGreaterThan(0);
      expect(item.category.length).toBeGreaterThan(0);
      expect(item.industry.length).toBeGreaterThan(0);
      expect(item.publisherShortName.length).toBeGreaterThan(0);
      expect(item.publisherStreet.length).toBeGreaterThan(0);
      expect(item.viewCount).toBeGreaterThan(0);
      expect(item.matchScore).toBeGreaterThanOrEqual(0);
      expect(item.matchScore).toBeLessThanOrEqual(100);
      expect(Number.isNaN(new Date(item.publishedAt).getTime())).toBe(false);
    }
  });

  it('uses unique ids', () => {
    const ids = new Set(RESOURCE_ITEMS.map((item) => item.id));
    expect(ids.size).toBe(RESOURCE_ITEMS.length);
  });
});

describe('the mock transport', () => {
  it('paginates with a cursor', async () => {
    const transport = new MockResourceTransport();
    transport.setLatency(0);
    const first = await transport.fetchPage({
      keyword: '',
      direction: 'all',
      sort: 'latest',
      cursor: null,
      limit: DEFAULT_PAGE_SIZE,
    });
    expect(first.items.length).toBe(DEFAULT_PAGE_SIZE);
    expect(first.nextCursor).toBe(String(DEFAULT_PAGE_SIZE));
    expect(first.total).toBe(20);
  });

  it('filters by keyword', async () => {
    const transport = new MockResourceTransport();
    transport.setLatency(0);
    const page = await transport.fetchPage({
      keyword: '共享',
      direction: 'all',
      sort: 'latest',
      cursor: null,
      limit: DEFAULT_PAGE_SIZE,
    });
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.length).toBeLessThan(20);
  });

  it('returns nothing for the empty scenario keyword', async () => {
    const transport = new MockResourceTransport();
    transport.setLatency(0);
    const page = await transport.fetchPage({
      keyword: EMPTY_SCENARIO_KEYWORD,
      direction: 'all',
      sort: 'latest',
      cursor: null,
      limit: DEFAULT_PAGE_SIZE,
    });
    expect(page.items.length).toBe(0);
    expect(page.total).toBe(0);
    expect(page.nextCursor).toBe(null);
  });
});

describe('the demo scenarios', () => {
  it('normalises an unknown scenario to the list', () => {
    expect(normalizeScenario('unknown')).toBe('list');
    expect(normalizeScenario(undefined)).toBe('list');
    expect(normalizeScenario('guest')).toBe('guest');
    expect(normalizeScenario('skeleton')).toBe('skeleton');
  });

  it('marks only the guest scenario as unverified', () => {
    expect(scenarioCertified('guest')).toBe(false);
    expect(scenarioCertified('list')).toBe(true);
    expect(scenarioCertified('match')).toBe(true);
  });
});
