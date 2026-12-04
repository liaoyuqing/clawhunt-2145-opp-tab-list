/**
 * Controller of the resource list page.
 *
 * It owns the whole page state: the query (keyword / direction / sort / filters), the
 * pagination cursor, the cached search history and the visible region. The page file
 * only forwards the user events and renders the state the controller hands back.
 *
 * The controller has no wx dependency, so every rule below is unit tested directly.
 */
import {
  DIRECTION_OPTIONS,
  PAGE_SIZE,
  SEARCH_DEBOUNCE_MS,
  SEARCH_MIN_LENGTH,
  buildResourceCardVM,
  isSearchableKeyword,
  normalizeKeyword,
  visibleSortOptions,
} from '../utils/resource-query';
import {
  countSelectedFilters,
  deriveListState,
  emptyFilters,
  emptyHint,
  type FilterState,
} from '../utils/list-state';
import { createDebounce, type Debounced } from '../utils/debounce';
import { resolvePublishAction } from '../utils/verification';
import {
  appendSearchHistory,
  clearStoredSearchHistory,
  loadSearchHistory,
  type StorageAdapter,
} from '../store/search-history';
import {
  DEFAULT_PAGE_SIZE,
  EMPTY_SCENARIO_KEYWORD,
  scenarioCertified,
  type ListParams,
  type ResourceScenario,
  type ResourceTransport,
} from '../services/resource';
import type {
  ResourceDirectionFilter,
  ResourceItem,
  ResourceSort,
} from '../types/resource';

export interface ResourcePageState {
  /** True while the first page is being fetched. */
  loading: boolean;
  /** True while a follow-up page is being fetched. */
  loadingMore: boolean;
  /** True when the first load finished and nothing matched. */
  empty: boolean;
  /** The cards to render. */
  cards: ReturnType<typeof buildResourceCardVM>[];
  /** The sort options visible for the current user. */
  sortOptions: ReturnType<typeof visibleSortOptions>;
  /** The type switch options. */
  directionOptions: typeof DIRECTION_OPTIONS;
  /** The current keyword of the search box. */
  keyword: string;
  /** The keyword that the current result set belongs to. */
  appliedKeyword: string;
  /** The current type filter. */
  direction: ResourceDirectionFilter;
  /** The current sort. */
  sort: ResourceSort;
  /** The current filter conditions. */
  filters: FilterState;
  /** The number of selected filter conditions. */
  filterCount: number;
  /** The cached search history. */
  history: string[];
  /** Whether a further page exists. */
  hasMore: boolean;
  /** The number of records the current query matched. */
  total: number;
  /** Whether the current user is certified. */
  certified: boolean;
  /** Whether the map view is selected; this ticket only implements the list. */
  viewMode: 'list' | 'map';
  /** The hint shown on the empty state. */
  emptyHint: string;
}

export interface ControllerHost {
  /** Write the new state into the page. */
  apply(state: ResourcePageState): void;
  /** Open a page by route. */
  navigate(url: string): void;
  /** Show a toast prompt. */
  toast(title: string): void;
}

export interface ControllerOptions {
  transport: ResourceTransport;
  storage: StorageAdapter;
  host: ControllerHost;
  scenario?: ResourceScenario;
  /** Injectable clock, so the relative time labels are stable in the tests. */
  now?: () => Date;
}

export class ResourceListController {
  private readonly transport: ResourceTransport;
  private readonly storage: StorageAdapter;
  private readonly host: ControllerHost;
  private readonly now: () => Date;
  private readonly scenario: ResourceScenario;

  private items: ResourceItem[] = [];
  private cursor: string | null = null;
  private state: ResourcePageState;
  private requestToken = 0;
  private searchDebounced: Debounced<(keyword: string) => void>;

  constructor(options: ControllerOptions) {
    this.transport = options.transport;
    this.storage = options.storage;
    this.host = options.host;
    this.now = options.now || (() => new Date());
    this.scenario = options.scenario || 'list';

    this.state = {
      loading: true,
      loadingMore: false,
      empty: false,
      cards: [],
      sortOptions: visibleSortOptions(scenarioCertified(this.scenario)),
      directionOptions: DIRECTION_OPTIONS,
      keyword: '',
      appliedKeyword: '',
      direction: 'all',
      sort: this.scenario === 'match' ? 'match' : 'latest',
      filters: emptyFilters(),
      filterCount: 0,
      history: loadSearchHistory(this.storage),
      hasMore: false,
      total: 0,
      certified: scenarioCertified(this.scenario),
      viewMode: 'list',
      emptyHint: emptyHint(false, false),
    };

    this.searchDebounced = createDebounce<(keyword: string) => void>(
      (keyword: string) => {
        void this.runSearch(keyword);
      },
      SEARCH_DEBOUNCE_MS,
    );
  }

  /** Load the first page. */
  async load(): Promise<void> {
    this.applyState({ loading: true });
    await this.fetchFirstPage();
  }

  /** The keyword of the search box changed: wait for the debounce window. */
  onSearchInput(raw: string): void {
    const keyword = normalizeKeyword(raw);
    this.applyState({ keyword });
    if (!isSearchableKeyword(keyword)) {
      // Under the minimum length the result set is reset to the unfiltered list.
      this.searchDebounced.cancel();
      void this.resetToAll();
      return;
    }
    this.searchDebounced(keyword);
  }

  /** The user pressed the search key in the search box. */
  onSearchConfirm(raw: string): void {
    const keyword = normalizeKeyword(raw);
    if (!isSearchableKeyword(keyword)) {
      return;
    }
    this.searchDebounced.cancel();
    void this.runSearch(keyword);
  }

  /** The type switch changed. */
  async onDirectionChange(direction: ResourceDirectionFilter): Promise<void> {
    if (this.state.direction === direction) {
      return;
    }
    this.applyState({ direction });
    await this.reload();
  }

  /** The sort changed; the match score sort is only offered to certified users. */
  async onSortChange(sort: ResourceSort): Promise<void> {
    if (sort === 'match' && !this.state.certified) {
      return;
    }
    if (this.state.sort === sort) {
      return;
    }
    this.applyState({ sort });
    await this.reload();
  }

  /** The filter panel filled in its conditions. */
  async onFiltersChange(filters: FilterState): Promise<void> {
    this.applyState({ filters, filterCount: countSelectedFilters(filters) });
    await this.reload();
  }

  /** The list / map switch changed; this ticket only implements the list view. */
  onViewModeChange(mode: 'list' | 'map'): void {
    this.applyState({ viewMode: mode });
    if (mode === 'map') {
      this.host.toast('地图视图由地图工单接入');
    }
  }

  /** The user pulled the list down: refresh from the first page. */
  async onPullDownRefresh(): Promise<void> {
    await this.reload();
  }

  /** The user reached the bottom of the list: load the next page. */
  async onReachBottom(): Promise<void> {
    if (this.state.loading || this.state.loadingMore || !this.state.hasMore) {
      return;
    }
    await this.fetchNextPage();
  }

  /** A keyword from the search history was tapped. */
  async onHistoryTap(keyword: string): Promise<void> {
    this.applyState({ keyword });
    this.searchDebounced.cancel();
    await this.runSearch(keyword);
  }

  /** The search history was cleared with the single clear action (AC3). */
  onClearHistory(): void {
    const history = clearStoredSearchHistory(this.storage);
    this.applyState({ history });
    this.host.toast('已清空搜索历史');
  }

  /** The no-result empty state offers a clear-filters action. */
  async onClearFilters(): Promise<void> {
    this.applyState({ filters: emptyFilters(), filterCount: 0 });
    await this.reload();
  }

  /** A card was tapped: open the detail page. */
  onCardTap(id: string): void {
    this.host.navigate('/pkg-resource/detail/index?id=' + encodeURIComponent(id));
  }

  /** The floating publish button was tapped: ensureVerified comes first (AC4). */
  onPublishTap(): void {
    const action = resolvePublishAction(this.state.certified);
    if (action.kind === 'navigate') {
      this.host.navigate(action.url);
      return;
    }
    this.host.toast(action.message);
  }

  /** The current state, for the tests. */
  getState(): ResourcePageState {
    return this.state;
  }

  private async runSearch(keyword: string): Promise<void> {
    const applied = normalizeKeyword(keyword);
    const history = appendSearchHistory(this.storage, this.state.history, applied);
    this.applyState({ appliedKeyword: applied, keyword: applied, history });
    await this.reload();
  }

  private async resetToAll(): Promise<void> {
    this.applyState({ appliedKeyword: '' });
    await this.reload();
  }

  private async reload(): Promise<void> {
    this.applyState({ loading: true });
    await this.fetchFirstPage();
  }

  private currentKeyword(): string {
    if (this.scenario === 'empty') {
      return EMPTY_SCENARIO_KEYWORD;
    }
    return this.state.appliedKeyword;
  }

  private currentSort(): ResourceSort {
    return this.state.sort;
  }

  private async fetchFirstPage(): Promise<void> {
    const token = ++this.requestToken;
    const params: ListParams = {
      keyword: this.currentKeyword(),
      direction: this.state.direction,
      sort: this.currentSort(),
      cursor: null,
      limit: DEFAULT_PAGE_SIZE,
    };
    const page = await this.transport.fetchPage(params);
    if (token !== this.requestToken) {
      return;
    }
    this.items = page.items;
    this.cursor = page.nextCursor;
    this.applyState({
      loading: false,
      loadingMore: false,
      cards: this.items.map((item) => buildResourceCardVM(item, this.now())),
      hasMore: page.nextCursor !== null,
      total: page.total,
    });
  }

  private async fetchNextPage(): Promise<void> {
    const token = this.requestToken;
    this.applyState({ loadingMore: true });
    const params: ListParams = {
      keyword: this.currentKeyword(),
      direction: this.state.direction,
      sort: this.currentSort(),
      cursor: this.cursor,
      limit: DEFAULT_PAGE_SIZE,
    };
    const page = await this.transport.fetchPage(params);
    if (token !== this.requestToken) {
      return;
    }
    this.items = this.items.concat(page.items);
    this.cursor = page.nextCursor;
    this.applyState({
      loadingMore: false,
      cards: this.items.map((item) => buildResourceCardVM(item, this.now())),
      hasMore: page.nextCursor !== null,
      total: page.total,
    });
  }

  private applyState(patch: Partial<ResourcePageState>): void {
    const next: ResourcePageState = Object.assign({}, this.state, patch);
    const derived = deriveListState({
      loading: next.loading,
      loadingMore: next.loadingMore,
      cardCount: next.cards.length,
      hasMore: next.hasMore,
      total: next.total,
      hasFilter: next.filterCount > 0,
      hasKeyword: next.appliedKeyword.length > 0,
    });
    next.empty = derived.showEmpty;
    next.emptyHint = emptyHint(
      next.appliedKeyword.length > 0,
      next.filterCount > 0,
    );
    this.state = next;
    this.host.apply(next);
  }
}

export const RESOURCE_PAGE_SIZE = PAGE_SIZE;
export const RESOURCE_SEARCH_MIN_LENGTH = SEARCH_MIN_LENGTH;
export const RESOURCE_SEARCH_HISTORY_LIMIT = 10;
