/**
 * Pure view / query logic of the resource list page.
 *
 * Everything here is free of wx APIs so it can be unit tested directly: search history
 * capping, sort-option visibility, keyword filtering, ordering, relative publish time,
 * the resource card view model and cursor pagination.
 */
import type {
  ResourceDirection,
  ResourceDirectionFilter,
  ResourceItem,
  ResourceSort,
} from '../types/resource';

/** 搜索历史最多保留的条数（AC3）。 */
export const SEARCH_HISTORY_LIMIT = 10;

/** 触发搜索的最短关键字长度（输入 2 字以上才搜索）。 */
export const SEARCH_MIN_LENGTH = 2;

/** 搜索防抖窗口（毫秒）。 */
export const SEARCH_DEBOUNCE_MS = 500;

/** 每页条数。 */
export const PAGE_SIZE = 8;

/** 匹配度排序的取值，仅已认证用户可见。 */
export const MATCH_SORT: ResourceSort = 'match';

export interface SortOption {
  value: ResourceSort;
  label: string;
}

/** 全部排序选项，声明顺序即界面顺序。 */
export const SORT_OPTIONS: SortOption[] = [
  { value: 'latest', label: '最新' },
  { value: 'hot', label: '热门' },
  { value: 'match', label: '匹配度' },
];

export interface DirectionOption {
  value: ResourceDirectionFilter;
  label: string;
}

/** 类型切换选项：全部 / 我有资源 / 我要找资源。 */
export const DIRECTION_OPTIONS: DirectionOption[] = [
  { value: 'all', label: '全部' },
  { value: 'offer', label: '我有资源' },
  { value: 'demand', label: '我要找资源' },
];

/**
 * 排序选项按认证状态裁剪：匹配度仅已认证用户可见（AC2）。
 */
export function visibleSortOptions(certified: boolean): SortOption[] {
  if (certified) {
    return SORT_OPTIONS.slice();
  }
  return SORT_OPTIONS.filter((option) => option.value !== MATCH_SORT);
}

/** 匹配度排序在当前认证状态下是否可见。 */
export function isMatchSortVisible(certified: boolean): boolean {
  return certified;
}

/** 归一化关键字：去首尾空白。 */
export function normalizeKeyword(raw: string | null | undefined): string {
  return (raw === null || raw === undefined ? '' : raw).trim();
}

/** 关键字是否达到触发搜索的最短长度。 */
export function isSearchableKeyword(raw: string | null | undefined): boolean {
  return normalizeKeyword(raw).length >= SEARCH_MIN_LENGTH;
}

/** 搜索历史条目的键，与归一化后的关键字一致。 */
export function searchHistoryKey(raw: string | null | undefined): string {
  return normalizeKeyword(raw);
}

/**
 * 追加一条搜索历史：去重、置顶、最多保留 SEARCH_HISTORY_LIMIT 条（AC3）。
 */
export function pushSearchHistory(history: string[], keyword: string | null | undefined): string[] {
  const key = searchHistoryKey(keyword);
  if (key === '') {
    return history.slice();
  }
  const deduped = [key, ...history.filter((item) => item !== key)];
  return deduped.slice(0, SEARCH_HISTORY_LIMIT);
}

/** 一键清空搜索历史（AC3）。 */
export function clearSearchHistory(): string[] {
  return [];
}

/** 资源卡片上的类型角标文案与配色。 */
export function directionBadge(direction: ResourceDirection): { label: string; theme: string } {
  if (direction === 'offer') {
    return { label: '我有资源', theme: 'success' };
  }
  return { label: '我要找资源', theme: 'warning' };
}

/** 浏览量文案。 */
export function viewCountText(viewCount: number): string {
  return viewCount + ' 次浏览';
}

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const MONTH_MS = 30 * DAY_MS;

function pad2(value: number): string {
  return value < 10 ? '0' + value : String(value);
}

/**
 * 相对发布时间，例如「3 天前」。超过一个月回落到 YYYY-MM-DD。
 */
export function formatRelativeTime(publishedAt: string, now: Date): string {
  const then = new Date(publishedAt).getTime();
  if (Number.isNaN(then)) {
    return '';
  }
  const diff = now.getTime() - then;
  if (diff < MINUTE_MS) {
    return '刚刚';
  }
  if (diff < HOUR_MS) {
    return Math.floor(diff / MINUTE_MS) + ' 分钟前';
  }
  if (diff < DAY_MS) {
    return Math.floor(diff / HOUR_MS) + ' 小时前';
  }
  if (diff < MONTH_MS) {
    return Math.floor(diff / DAY_MS) + ' 天前';
  }
  const date = new Date(then);
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

/** 关键字命中判定：标题、摘要、分类、行业、发布企业简称。 */
export function matchesKeyword(item: ResourceItem, keyword: string): boolean {
  const needle = keyword.trim().toLowerCase();
  if (needle === '') {
    return true;
  }
  const haystack = [item.title, item.summary, item.category, item.industry, item.publisherShortName]
    .join(' ')
    .toLowerCase();
  return haystack.indexOf(needle) >= 0;
}

/** 按类型切换过滤。 */
export function filterByDirection(items: ResourceItem[], direction: ResourceDirectionFilter): ResourceItem[] {
  if (direction === 'all') {
    return items.slice();
  }
  return items.filter((item) => item.direction === direction);
}

/** 搜索 + 类型过滤。 */
export function filterResources(items: ResourceItem[], keyword: string, direction: ResourceDirectionFilter): ResourceItem[] {
  return filterByDirection(items, direction).filter((item) => matchesKeyword(item, keyword));
}

/** 排序：最新按发布时间倒序，热门按浏览量倒序，匹配度按匹配分倒序。 */
export function sortResources(items: ResourceItem[], sort: ResourceSort): ResourceItem[] {
  const sorted = items.slice();
  if (sort === 'hot') {
    sorted.sort((a, b) => b.viewCount - a.viewCount);
    return sorted;
  }
  if (sort === 'match') {
    sorted.sort((a, b) => b.matchScore - a.matchScore);
    return sorted;
  }
  sorted.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  return sorted;
}

/** 资源卡片视图模型，页面与组件只消费这一份派生结果。 */
export interface ResourceCardVM {
  id: string;
  typeLabel: string;
  typeTheme: string;
  category: string;
  title: string;
  summary: string;
  industry: string;
  publisherShortName: string;
  publisherStreet: string;
  viewCountText: string;
  relativeTime: string;
  matchScore: number;
}

/** 把一条资源记录派生成卡片视图模型。 */
export function buildResourceCardVM(item: ResourceItem, now: Date): ResourceCardVM {
  const badge = directionBadge(item.direction);
  return {
    id: item.id,
    typeLabel: badge.label,
    typeTheme: badge.theme,
    category: item.category,
    title: item.title,
    summary: item.summary,
    industry: item.industry,
    publisherShortName: item.publisherShortName,
    publisherStreet: item.publisherStreet,
    viewCountText: viewCountText(item.viewCount),
    relativeTime: formatRelativeTime(item.publishedAt, now),
    matchScore: item.matchScore,
  };
}

/** 游标分页的一页。 */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  total: number;
}

/**
 * 解码游标。本单的接口是 mock，游标为不透明字符串，mock 传输层用它编码偏移量；
 * 接真实后端时只需替换 services/resource.ts，页面与本函数不需要改动。
 */
export function decodeCursor(cursor: string | null): number {
  if (cursor === null || cursor === '') {
    return 0;
  }
  const offset = Number.parseInt(cursor, 10);
  return Number.isNaN(offset) || offset < 0 ? 0 : offset;
}

/** 编码游标。 */
export function encodeCursor(offset: number): string {
  return String(offset);
}

/** 按游标切出一页。 */
export function slicePage<T>(items: T[], cursor: string | null, limit: number): CursorPage<T> {
  const start = decodeCursor(cursor);
  const slice = items.slice(start, start + limit);
  const next = start + slice.length;
  return {
    items: slice,
    nextCursor: next < items.length ? encodeCursor(next) : null,
    total: items.length,
  };
}
