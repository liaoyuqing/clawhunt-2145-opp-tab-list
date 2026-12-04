import { describe, expect, it } from 'vitest';
import {
  SEARCH_HISTORY_LIMIT,
  pushSearchHistory,
  visibleSortOptions,
  isSearchableKeyword,
  formatRelativeTime,
} from '../../miniprogram/utils/resource-query';
import { countSelectedFilters, emptyFilters } from '../../miniprogram/utils/list-state';
import { ensureVerified, resolvePublishAction } from '../../miniprogram/utils/verification';

/**
 * Negative control.
 *
 * Every case below describes a deliberately broken variant of the rule and asserts
 * that the broken variant violates the acceptance property. If a mutant stopped
 * violating the property, this file would fail: that is the proof that the assertions
 * of the main suite really discriminate between a correct and a broken implementation.
 */

function brokenPushHistory(history: string[], keyword: string): string[] {
  // Broken: no cap, no de-duplication.
  return [keyword, ...history];
}

function brokenVisibleSortOptions(_certified: boolean): { value: string; label: string }[] {
  // Broken: the match score option is offered to everybody.
  return [
    { value: 'latest', label: '最新' },
    { value: 'hot', label: '热门' },
    { value: 'match', label: '匹配度' },
  ];
}

function brokenIsSearchableKeyword(raw: string | null | undefined): boolean {
  // Broken: a single character is enough.
  return (raw === null || raw === undefined ? '' : raw).trim().length >= 1;
}

function brokenFormatRelativeTime(publishedAt: string, _now: Date): string {
  // Broken: the absolute date is shown instead of the relative time.
  const date = new Date(publishedAt);
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function brokenEnsureVerified(_certified: boolean): { ok: boolean; needCertify: boolean; message: string } {
  // Broken: the certification gate is skipped.
  return { ok: true, needCertify: false, message: '' };
}

function brokenResolvePublishAction(certified: boolean): { kind: string; url?: string; message?: string } {
  // Broken: the certification gate is skipped, so the publish page opens directly.
  const result = brokenEnsureVerified(certified);
  if (result.ok) {
    return { kind: 'navigate', url: '/pkg-resource/publish/index' };
  }
  return { kind: 'prompt', message: result.message };
}

function brokenCountSelectedFilters(filters: { category: string[]; industry: string[]; minMatchScore: number | null }): number {
  // Broken: only the first selected condition is counted.
  return filters.category.length + filters.industry.length > 0 ? 1 : 0;
}

describe('negative control: the search history cap', () => {
  it('the broken variant keeps more than 10 entries', () => {
    let history: string[] = [];
    for (let i = 1; i <= 14; i += 1) {
      history = brokenPushHistory(history, 'keyword' + i);
    }
    expect(history.length).toBeGreaterThan(SEARCH_HISTORY_LIMIT);
    expect(history.length).toBe(14);
  });

  it('the correct variant stays at the limit', () => {
    let history: string[] = [];
    for (let i = 1; i <= 14; i += 1) {
      history = pushSearchHistory(history, 'keyword' + i);
    }
    expect(history.length).toBe(SEARCH_HISTORY_LIMIT);
  });
});

describe('negative control: the match score option', () => {
  it('the broken variant offers the match score to a guest', () => {
    const options = brokenVisibleSortOptions(false);
    expect(options.some((option) => option.value === 'match')).toBe(true);
  });

  it('the correct variant hides it from a guest', () => {
    const options = visibleSortOptions(false);
    expect(options.some((option) => option.value === 'match')).toBe(false);
  });
});

describe('negative control: the minimum keyword length', () => {
  it('the broken variant accepts a single character', () => {
    expect(brokenIsSearchableKeyword('加')).toBe(true);
  });

  it('the correct variant rejects it', () => {
    expect(isSearchableKeyword('加')).toBe(false);
    expect(isSearchableKeyword('加工')).toBe(true);
  });
});

describe('negative control: the relative publish time', () => {
  it('the broken variant returns an absolute date', () => {
    const now = new Date('2026-12-04T10:00:00.000Z');
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    expect(brokenFormatRelativeTime(threeDaysAgo, now)).toBe('2026-12-01');
    expect(brokenFormatRelativeTime(threeDaysAgo, now)).not.toContain('天前');
  });

  it('the correct variant returns the relative text', () => {
    const now = new Date('2026-12-04T10:00:00.000Z');
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    expect(formatRelativeTime(threeDaysAgo, now)).toBe('3 天前');
  });
});

describe('negative control: the certification gate', () => {
  it('the broken variant lets an unverified user through', () => {
    expect(brokenEnsureVerified(false).ok).toBe(true);
    expect(brokenResolvePublishAction(false).kind).toBe('navigate');
  });

  it('the correct variant blocks the unverified user', () => {
    expect(ensureVerified(false).ok).toBe(false);
    expect(ensureVerified(false).needCertify).toBe(true);
    expect(resolvePublishAction(false).kind).toBe('prompt');
  });
});

describe('negative control: the filter counter', () => {
  it('the broken variant counts one condition only', () => {
    const filters = { category: ['设备共享'], industry: ['智能制造'], minMatchScore: 60 };
    expect(brokenCountSelectedFilters(filters)).toBe(1);
  });

  it('the correct variant counts every condition', () => {
    expect(countSelectedFilters(emptyFilters())).toBe(0);
    expect(countSelectedFilters({ category: ['设备共享'], industry: ['智能制造'], minMatchScore: 60 })).toBe(3);
  });
});
