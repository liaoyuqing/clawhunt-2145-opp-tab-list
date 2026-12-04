import { describe, expect, it } from 'vitest';
import {
  countSelectedFilters,
  deriveListState,
  emptyFilters,
  emptyHint,
} from '../miniprogram/utils/list-state';

describe('list regions', () => {
  it('shows the skeleton only for the very first load', () => {
    const state = deriveListState({
      loading: true,
      loadingMore: false,
      cardCount: 0,
      hasMore: false,
      total: 0,
      hasFilter: false,
      hasKeyword: false,
    });
    expect(state.showSkeleton).toBe(true);
    expect(state.showList).toBe(false);
    expect(state.showEmpty).toBe(false);
  });

  it('shows the list once a card is held', () => {
    const state = deriveListState({
      loading: true,
      loadingMore: false,
      cardCount: 3,
      hasMore: true,
      total: 20,
      hasFilter: false,
      hasKeyword: false,
    });
    expect(state.showSkeleton).toBe(false);
    expect(state.showList).toBe(true);
  });

  it('shows the empty state when the first load found nothing', () => {
    const state = deriveListState({
      loading: false,
      loadingMore: false,
      cardCount: 0,
      hasMore: false,
      total: 0,
      hasFilter: false,
      hasKeyword: false,
    });
    expect(state.showEmpty).toBe(true);
    expect(state.showList).toBe(false);
  });

  it('shows the load-more indicator while a follow-up page is fetched', () => {
    const state = deriveListState({
      loading: false,
      loadingMore: true,
      cardCount: 8,
      hasMore: true,
      total: 20,
      hasFilter: false,
      hasKeyword: false,
    });
    expect(state.showLoadingMore).toBe(true);
  });

  it('hides the load-more indicator when there is no further page', () => {
    const state = deriveListState({
      loading: false,
      loadingMore: true,
      cardCount: 8,
      hasMore: false,
      total: 8,
      hasFilter: false,
      hasKeyword: false,
    });
    expect(state.showLoadingMore).toBe(false);
  });
});

describe('empty hint', () => {
  it('mentions the keyword, the filter or both', () => {
    expect(emptyHint(false, false)).toBe('暂时还没有资源');
    expect(emptyHint(true, false)).toContain('关键字');
    expect(emptyHint(false, true)).toContain('筛选');
    expect(emptyHint(true, true)).toContain('清空筛选');
  });
});

describe('filter counter', () => {
  it('counts categories, industries and the match score condition', () => {
    expect(countSelectedFilters(emptyFilters())).toBe(0);
    expect(countSelectedFilters({ category: ['a', 'b'], industry: ['c'], minMatchScore: 50 })).toBe(4);
  });
});
