/**
 * Pure derivation of the list view states.
 *
 * The page renders four mutually exclusive regions: the first screen skeleton, the card
 * list, the no-result empty state and the load-more indicator. Which one is visible is
 * decided here so the rule can be unit tested without a simulator.
 */

/** The filter conditions the panel of the filter ticket will fill in. */
export interface FilterState {
  category: string[];
  industry: string[];
  /** Minimum match score, null means no match score condition. */
  minMatchScore: number | null;
}

/** An empty filter state. */
export function emptyFilters(): FilterState {
  return { category: [], industry: [], minMatchScore: null };
}

/** Number of selected filter conditions, shown on the filter button. */
export function countSelectedFilters(filters: FilterState): number {
  let count = filters.category.length + filters.industry.length;
  if (filters.minMatchScore !== null) {
    count += 1;
  }
  return count;
}

export interface ListStateInput {
  /** True while the first page is being fetched. */
  loading: boolean;
  /** True while a follow-up page is being fetched. */
  loadingMore: boolean;
  /** Number of cards currently held. */
  cardCount: number;
  /** Whether a further page exists. */
  hasMore: boolean;
  /** Number of records the filter matched. */
  total: number;
  /** Whether a filter condition is active. */
  hasFilter: boolean;
  /** Whether the search box holds a keyword. */
  hasKeyword: boolean;
}

/** The four regions of the list view. */
export interface ListState {
  showSkeleton: boolean;
  showList: boolean;
  showEmpty: boolean;
  showLoadingMore: boolean;
}

/**
 * Derive which region is visible.
 *
 * - the skeleton only shows for the very first load, while no card is held yet;
 * - the empty state shows when the first load finished and nothing matched;
 * - the load-more indicator shows while a follow-up page is being fetched.
 */
export function deriveListState(input: ListStateInput): ListState {
  const showSkeleton = input.loading && input.cardCount === 0;
  const showList = !showSkeleton && input.cardCount > 0;
  const showEmpty = !showSkeleton && !showList && !input.loading && input.total === 0;
  const showLoadingMore = input.loadingMore && input.hasMore;
  return { showSkeleton, showList, showEmpty, showLoadingMore };
}

/** The hint shown on the empty state. */
export function emptyHint(hasKeyword: boolean, hasFilter: boolean): string {
  if (hasKeyword && hasFilter) {
    return '没有符合条件的资源，换个关键字或清空筛选试试';
  }
  if (hasKeyword) {
    return '没有找到相关资源，换个关键字试试';
  }
  if (hasFilter) {
    return '当前筛选条件下没有资源';
  }
  return '暂时还没有资源';
}
