import { describe, expect, it } from 'vitest';
import {
  DIRECTION_OPTIONS,
  PAGE_SIZE,
  SEARCH_DEBOUNCE_MS,
  SEARCH_HISTORY_LIMIT,
  SEARCH_MIN_LENGTH,
  SORT_OPTIONS,
  buildResourceCardVM,
  clearSearchHistory,
  decodeCursor,
  directionBadge,
  encodeCursor,
  filterByDirection,
  filterResources,
  formatRelativeTime,
  isMatchSortVisible,
  isSearchableKeyword,
  matchesKeyword,
  normalizeKeyword,
  pushSearchHistory,
  slicePage,
  sortResources,
  viewCountText,
  visibleSortOptions,
} from '../miniprogram/utils/resource-query';
import { countSelectedFilters, emptyFilters } from '../miniprogram/utils/list-state';
import type { ResourceItem } from '../miniprogram/types/resource';

const NOW = new Date('2026-12-04T10:00:00.000Z');

function item(patch: Partial<ResourceItem> = {}): ResourceItem {
  return {
    id: 'res-x',
    title: '共享精密加工中心',
    summary: '小批量试制',
    category: '设备共享',
    industry: '智能制造',
    direction: 'offer',
    publisherShortName: '云启精工',
    publisherStreet: '科创大道 18 号',
    viewCount: 100,
    matchScore: 80,
    publishedAt: '2026-12-01T10:00:00.000Z',
    ...patch,
  };
}

describe('search keyword rules', () => {
  it('requires at least 2 characters', () => {
    expect(SEARCH_MIN_LENGTH).toBe(2);
    expect(isSearchableKeyword('')).toBe(false);
    expect(isSearchableKeyword('a')).toBe(false);
    expect(isSearchableKeyword('  ')).toBe(false);
    expect(isSearchableKeyword('加工')).toBe(true);
    expect(isSearchableKeyword(' ab ')).toBe(true);
  });

  it('normalises the keyword', () => {
    expect(normalizeKeyword('  加工  ')).toBe('加工');
    expect(normalizeKeyword(null)).toBe('');
    expect(normalizeKeyword(undefined)).toBe('');
  });

  it('debounces with a 500ms window', () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(500);
  });
});

describe('AC3: search history keeps at most 10 entries and can be cleared', () => {
  it('caps the history at 10 entries', () => {
    expect(SEARCH_HISTORY_LIMIT).toBe(10);
    let history: string[] = [];
    for (let i = 1; i <= 14; i += 1) {
      history = pushSearchHistory(history, 'keyword' + i);
      expect(history.length).toBeLessThanOrEqual(10);
    }
    expect(history.length).toBe(10);
    expect(history[0]).toBe('keyword14');
    expect(history[9]).toBe('keyword5');
    expect(history).not.toContain('keyword4');
  });

  it('puts the newest keyword first and de-duplicates', () => {
    let history = pushSearchHistory([], '加工');
    history = pushSearchHistory(history, '设备');
    history = pushSearchHistory(history, '加工');
    expect(history).toEqual(['加工', '设备']);
  });

  it('ignores a blank keyword', () => {
    const history = pushSearchHistory(['加工'], '   ');
    expect(history).toEqual(['加工']);
  });

  it('clears the history in one action', () => {
    const history = pushSearchHistory([], '加工');
    expect(history.length).toBe(1);
    expect(clearSearchHistory()).toEqual([]);
  });
});

describe('AC2: the match score sort is only offered to certified users', () => {
  it('hides the match score option for a guest', () => {
    const options = visibleSortOptions(false);
    expect(options.map((option) => option.value)).toEqual(['latest', 'hot']);
    expect(options.some((option) => option.value === 'match')).toBe(false);
    expect(isMatchSortVisible(false)).toBe(false);
  });

  it('shows all three options for a certified user', () => {
    const options = visibleSortOptions(true);
    expect(options.map((option) => option.value)).toEqual(['latest', 'hot', 'match']);
    expect(options.map((option) => option.label)).toEqual(['最新', '热门', '匹配度']);
    expect(isMatchSortVisible(true)).toBe(true);
  });

  it('keeps the declared order of the sort options', () => {
    expect(SORT_OPTIONS.map((option) => option.label)).toEqual(['最新', '热门', '匹配度']);
  });

  it('offers the three type switch options', () => {
    expect(DIRECTION_OPTIONS.map((option) => option.label)).toEqual(['全部', '我有资源', '我要找资源']);
  });
});

describe('filtering and sorting', () => {
  const items = [
    item({ id: 'a', direction: 'offer', title: '共享加工中心', viewCount: 10, matchScore: 50, publishedAt: '2026-12-03T10:00:00.000Z' }),
    item({ id: 'b', direction: 'demand', title: '寻找回收产线', viewCount: 90, matchScore: 90, publishedAt: '2026-12-04T10:00:00.000Z' }),
    item({ id: 'c', direction: 'offer', title: '检测实验室共享', viewCount: 50, matchScore: 70, publishedAt: '2026-12-01T10:00:00.000Z' }),
  ];

  it('filters by direction', () => {
    expect(filterByDirection(items, 'all').length).toBe(3);
    expect(filterByDirection(items, 'offer').map((i) => i.id)).toEqual(['a', 'c']);
    expect(filterByDirection(items, 'demand').map((i) => i.id)).toEqual(['b']);
  });

  it('matches the keyword in the title, summary, category, industry and publisher', () => {
    expect(matchesKeyword(items[0], '加工')).toBe(true);
    expect(matchesKeyword(items[1], '回收')).toBe(true);
    expect(matchesKeyword(items[2], '检测')).toBe(true);
    expect(matchesKeyword(items[2], '智能制造')).toBe(true);
    expect(matchesKeyword(items[0], '云启精工')).toBe(true);
    expect(matchesKeyword(items[0], '不存在')).toBe(false);
    expect(matchesKeyword(items[0], '')).toBe(true);
  });

  it('combines the keyword and the direction filter', () => {
    // '共享' hits the category of a and c, the title of b and the summary of none.
    expect(filterResources(items, '共享', 'offer').map((i) => i.id)).toEqual(['a', 'c']);
    expect(filterResources(items, '共享', 'demand').map((i) => i.id)).toEqual(['b']);
    // '检测' only hits c, which is an offer, so the demand branch stays empty.
    expect(filterResources(items, '检测', 'offer').map((i) => i.id)).toEqual(['c']);
    expect(filterResources(items, '检测', 'demand')).toEqual([]);
  });

  it('sorts by latest, hot and match score', () => {
    expect(sortResources(items, 'latest').map((i) => i.id)).toEqual(['b', 'a', 'c']);
    expect(sortResources(items, 'hot').map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(sortResources(items, 'match').map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });

  it('does not mutate the input array', () => {
    const copy = items.slice();
    sortResources(items, 'hot');
    expect(items).toEqual(copy);
  });
});

describe('relative publish time', () => {
  it('renders minutes, hours and days', () => {
    const base = NOW.getTime();
    expect(formatRelativeTime(new Date(base - 30 * 1000).toISOString(), NOW)).toBe('刚刚');
    expect(formatRelativeTime(new Date(base - 5 * 60 * 1000).toISOString(), NOW)).toBe('5 分钟前');
    expect(formatRelativeTime(new Date(base - 3 * 60 * 60 * 1000).toISOString(), NOW)).toBe('3 小时前');
    expect(formatRelativeTime(new Date(base - 3 * 24 * 60 * 60 * 1000).toISOString(), NOW)).toBe('3 天前');
  });

  it('falls back to a date after a month', () => {
    const base = NOW.getTime();
    expect(formatRelativeTime(new Date(base - 40 * 24 * 60 * 60 * 1000).toISOString(), NOW)).toBe('2026-10-25');
  });

  it('returns an empty string for a broken date', () => {
    expect(formatRelativeTime('not-a-date', NOW)).toBe('');
  });
});

describe('resource card view model', () => {
  it('carries the type badge, the category, the publisher and the relative time', () => {
    const vm = buildResourceCardVM(
      item({ publishedAt: new Date(NOW.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString() }),
      NOW,
    );
    expect(vm.typeLabel).toBe('我有资源');
    expect(vm.typeTheme).toBe('success');
    expect(vm.category).toBe('设备共享');
    expect(vm.industry).toBe('智能制造');
    expect(vm.title).toBe('共享精密加工中心');
    expect(vm.summary).toBe('小批量试制');
    expect(vm.publisherShortName).toBe('云启精工');
    expect(vm.publisherStreet).toBe('科创大道 18 号');
    expect(vm.viewCountText).toBe('100 次浏览');
    expect(vm.relativeTime).toBe('3 天前');
    expect(vm.matchScore).toBe(80);
  });

  it('labels the demand direction', () => {
    expect(directionBadge('demand')).toEqual({ label: '我要找资源', theme: 'warning' });
    expect(directionBadge('offer')).toEqual({ label: '我有资源', theme: 'success' });
    expect(viewCountText(7)).toBe('7 次浏览');
  });
});

describe('cursor pagination', () => {
  const items = Array.from({ length: 20 }, (_, index) => item({ id: 'res-' + index }));

  it('slices a page and hands out the next cursor', () => {
    const first = slicePage(items, null, PAGE_SIZE);
    expect(first.items.length).toBe(PAGE_SIZE);
    expect(first.nextCursor).toBe('8');
    expect(first.total).toBe(20);
  });

  it('continues from the cursor', () => {
    const second = slicePage(items, '8', PAGE_SIZE);
    expect(second.items[0].id).toBe('res-8');
    expect(second.nextCursor).toBe('16');
  });

  it('ends with a null cursor', () => {
    const last = slicePage(items, '16', PAGE_SIZE);
    expect(last.items.length).toBe(4);
    expect(last.nextCursor).toBe(null);
  });

  it('decodes a broken cursor to the first page', () => {
    expect(decodeCursor(null)).toBe(0);
    expect(decodeCursor('')).toBe(0);
    expect(decodeCursor('abc')).toBe(0);
    expect(decodeCursor('-4')).toBe(0);
    expect(decodeCursor('12')).toBe(12);
    expect(encodeCursor(12)).toBe('12');
  });
});

describe('filter counter', () => {
  it('counts the selected conditions', () => {
    expect(countSelectedFilters(emptyFilters())).toBe(0);
    expect(countSelectedFilters({ category: ['a'], industry: [], minMatchScore: null })).toBe(1);
    expect(countSelectedFilters({ category: ['a'], industry: ['b', 'c'], minMatchScore: 60 })).toBe(4);
  });
});
