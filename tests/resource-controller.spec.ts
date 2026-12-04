import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResourceListController } from '../miniprogram/controller/resource-controller';
import { MockResourceTransport } from '../miniprogram/services/resource';
import { createMemoryStorage, SEARCH_HISTORY_KEY } from '../miniprogram/store/search-history';
import { SEARCH_DEBOUNCE_MS } from '../miniprogram/utils/resource-query';
import type { ResourcePageState } from '../miniprogram/controller/resource-controller';

interface Harness {
  controller: ResourceListController;
  navigations: string[];
  toasts: string[];
  states: ResourcePageState[];
  storage: ReturnType<typeof createMemoryStorage>;
}

function makeHarness(scenario: 'list' | 'guest' | 'empty' | 'match' = 'list'): Harness {
  const navigations: string[] = [];
  const toasts: string[] = [];
  const states: ResourcePageState[] = [];
  const storage = createMemoryStorage();
  const transport = new MockResourceTransport();
  transport.setLatency(0);
  const controller = new ResourceListController({
    transport,
    storage,
    scenario,
    now: () => new Date('2026-12-04T10:00:00.000Z'),
    host: {
      apply: (state) => {
        states.push(state);
      },
      navigate: (url) => {
        navigations.push(url);
      },
      toast: (title) => {
        toasts.push(title);
      },
    },
  });
  return { controller, navigations, toasts, states, storage };
}

describe('first load', () => {
  it('shows the skeleton while loading and the list afterwards', async () => {
    const h = makeHarness();
    const pending = h.controller.load();
    expect(h.controller.getState().loading).toBe(true);
    expect(h.controller.getState().cards.length).toBe(0);
    await pending;
    const state = h.controller.getState();
    expect(state.loading).toBe(false);
    expect(state.cards.length).toBeGreaterThan(0);
    expect(state.cards.length).toBe(8);
    expect(state.empty).toBe(false);
    expect(state.hasMore).toBe(true);
    expect(state.total).toBe(20);
  });

  it('appends the next page when the bottom is reached', async () => {
    const h = makeHarness();
    await h.controller.load();
    const first = h.controller.getState().cards.length;
    await h.controller.onReachBottom();
    const state = h.controller.getState();
    expect(state.cards.length).toBe(first + 8);
    expect(state.loadingMore).toBe(false);
  });

  it('does not load another page when there is none left', async () => {
    const h = makeHarness();
    await h.controller.load();
    await h.controller.onReachBottom();
    await h.controller.onReachBottom();
    await h.controller.onReachBottom();
    expect(h.controller.getState().cards.length).toBe(20);
    expect(h.controller.getState().hasMore).toBe(false);
  });
});

describe('AC2: the guest state has no match score sort option', () => {
  it('offers only latest and hot', async () => {
    const h = makeHarness('guest');
    await h.controller.load();
    const state = h.controller.getState();
    expect(state.certified).toBe(false);
    expect(state.sortOptions.map((option) => option.value)).toEqual(['latest', 'hot']);
    expect(state.sortOptions.some((option) => option.value === 'match')).toBe(false);
  });

  it('refuses to switch to the match score sort for a guest', async () => {
    const h = makeHarness('guest');
    await h.controller.load();
    await h.controller.onSortChange('match');
    expect(h.controller.getState().sort).toBe('latest');
  });

  it('offers the match score sort for a certified user', async () => {
    const h = makeHarness('match');
    await h.controller.load();
    const state = h.controller.getState();
    expect(state.certified).toBe(true);
    expect(state.sortOptions.map((option) => option.value)).toEqual(['latest', 'hot', 'match']);
    expect(state.sort).toBe('match');
  });
});

describe('AC3: the search history is cached, capped at 10 and cleared in one action', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it('stores the keyword in the local cache', async () => {
    const h = makeHarness();
    await h.controller.load();
    h.controller.onSearchConfirm('加工');
    await Promise.resolve();
    await Promise.resolve();
    const raw = h.storage.get(SEARCH_HISTORY_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string)).toEqual(['加工']);
    expect(h.controller.getState().history).toEqual(['加工']);
  });

  it('caps the cached history at 10 entries', async () => {
    const h = makeHarness();
    await h.controller.load();
    for (let i = 1; i <= 14; i += 1) {
      h.controller.onSearchConfirm('keyword' + i);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    }
    const cached = JSON.parse(h.storage.get(SEARCH_HISTORY_KEY) as string);
    expect(cached.length).toBe(10);
    expect(cached[0]).toBe('keyword14');
    expect(h.controller.getState().history.length).toBe(10);
  });

  it('clears the cached history in one action', async () => {
    const h = makeHarness();
    await h.controller.load();
    h.controller.onSearchConfirm('加工');
    await Promise.resolve();
    await Promise.resolve();
    expect(h.controller.getState().history.length).toBe(1);
    h.controller.onClearHistory();
    expect(h.controller.getState().history).toEqual([]);
    expect(h.storage.get(SEARCH_HISTORY_KEY)).toBeUndefined();
  });
});

describe('search behaviour', () => {
  it('does not search below the minimum length', async () => {
    const h = makeHarness();
    await h.controller.load();
    const before = h.controller.getState().cards.length;
    h.controller.onSearchInput('加');
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 60));
    expect(h.controller.getState().appliedKeyword).toBe('');
    expect(h.controller.getState().cards.length).toBe(before);
  });

  it('searches after the debounce window', async () => {
    const h = makeHarness();
    await h.controller.load();
    h.controller.onSearchInput('共享');
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 80));
    const state = h.controller.getState();
    expect(state.appliedKeyword).toBe('共享');
    expect(state.cards.length).toBeGreaterThan(0);
    expect(state.cards.length).toBeLessThan(20);
  });

  it('collapses repeated input into a single search', async () => {
    const h = makeHarness();
    await h.controller.load();
    let calls = 0;
    const transport = new MockResourceTransport();
    transport.setLatency(0);
    const original = transport.fetchPage.bind(transport);
    transport.fetchPage = (params) => {
      calls += 1;
      return original(params);
    };
    const controller = new ResourceListController({
      transport,
      storage: createMemoryStorage(),
      now: () => new Date('2026-12-04T10:00:00.000Z'),
      host: { apply: () => undefined, navigate: () => undefined, toast: () => undefined },
    });
    await controller.load();
    const callsBefore = calls;
    controller.onSearchInput('共享');
    controller.onSearchInput('共享加');
    controller.onSearchInput('共享加工');
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 80));
    expect(calls - callsBefore).toBe(1);
    expect(controller.getState().appliedKeyword).toBe('共享加工');
  });
});

describe('AC4: the publish button asks an unverified user to certify', () => {
  it('shows the certification prompt and does not navigate', async () => {
    const h = makeHarness('guest');
    await h.controller.load();
    h.controller.onPublishTap();
    expect(h.toasts.length).toBe(1);
    expect(h.toasts[0]).toContain('认证');
    expect(h.navigations).toEqual([]);
  });

  it('navigates to the publish page for a certified user', async () => {
    const h = makeHarness('list');
    await h.controller.load();
    h.controller.onPublishTap();
    expect(h.navigations).toEqual(['/pkg-resource/publish/index']);
    expect(h.toasts).toEqual([]);
  });
});

describe('card navigation and empty state', () => {
  it('opens the detail page with the resource id', async () => {
    const h = makeHarness();
    await h.controller.load();
    h.controller.onCardTap('res-001');
    expect(h.navigations).toEqual(['/pkg-resource/detail/index?id=res-001']);
  });

  it('shows the empty state for a query that matches nothing', async () => {
    const h = makeHarness('empty');
    await h.controller.load();
    const state = h.controller.getState();
    expect(state.cards.length).toBe(0);
    expect(state.empty).toBe(true);
    expect(state.total).toBe(0);
    expect(state.emptyHint.length).toBeGreaterThan(0);
  });

  it('clears the filters from the empty state', async () => {
    const h = makeHarness('empty');
    await h.controller.load();
    await h.controller.onFiltersChange({ category: ['设备共享'], industry: [], minMatchScore: null });
    expect(h.controller.getState().filterCount).toBe(1);
    await h.controller.onClearFilters();
    expect(h.controller.getState().filterCount).toBe(0);
  });
});

describe('filter counter and the list / map switch', () => {
  it('shows the number of selected filter conditions', async () => {
    const h = makeHarness();
    await h.controller.load();
    await h.controller.onFiltersChange({ category: ['设备共享'], industry: ['智能制造'], minMatchScore: null });
    expect(h.controller.getState().filterCount).toBe(2);
  });

  it('keeps the map view out of scope but reports it', async () => {
    const h = makeHarness();
    await h.controller.load();
    h.controller.onViewModeChange('map');
    expect(h.controller.getState().viewMode).toBe('map');
    expect(h.toasts.length).toBe(1);
  });
});
