/**
 * Opportunity tab page (pages/resource/index).
 *
 * The page renders the list view of the resource flow:
 *   - a search box at the top (a search runs after 2 characters and a 500ms debounce, the
 *     last 10 keywords are cached locally and can be cleared in one action);
 *   - the type switch (all / my resources / resources I look for);
 *   - the sorting (latest / hot / match score; the match score is only offered to
 *     certified users);
 *   - the filter button, which shows the number of selected conditions; the panel itself
 *     is delivered by the filter panel ticket, this page only keeps the slot;
 *   - the list / map switch (this ticket only implements the list);
 *   - the resource cards;
 *   - the cursor pagination with a load-more indicator, pull-down refresh, the first
 *     screen skeleton and the no-result empty state;
 *   - the floating publish button, which calls ensureVerified first.
 *
 * The demo scenario is selected with the page query parameter, e.g.
 *   pages/resource/index?scenario=list
 *   pages/resource/index?scenario=skeleton
 *   pages/resource/index?scenario=empty
 *   pages/resource/index?scenario=loading
 *   pages/resource/index?scenario=match
 *   pages/resource/index?scenario=guest
 */
import { ResourceListController, type ResourcePageState } from '../../controller/resource-controller';
import { MockResourceTransport } from '../../services/resource';
import { createMemoryStorage } from '../../store/search-history';
import { sessionStore } from '../../store/session';

interface ResourceIndexData extends ResourcePageState {
  /** The keyword that is currently in the search box. */
  searchValue: string;
  /** Whether the search history panel is open. */
  historyOpen: boolean;
}

const EMPTY_STATE: ResourcePageState = {
  loading: true,
  loadingMore: false,
  empty: false,
  cards: [],
  sortOptions: [],
  directionOptions: [],
  keyword: '',
  appliedKeyword: '',
  direction: 'all',
  sort: 'latest',
  filters: { category: [], industry: [], minMatchScore: null },
  filterCount: 0,
  history: [],
  hasMore: false,
  total: 0,
  certified: false,
  viewMode: 'list',
  emptyHint: '',
};

Page<ResourceIndexData, WechatMiniprogram.Page.CustomOption>({
  data: {
    ...EMPTY_STATE,
    searchValue: '',
    historyOpen: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const scenario = sessionStore.setScenario(query && query.scenario);
    const transport = new MockResourceTransport();
    if (scenario === 'skeleton') {
      // The first page never resolves, so the first screen skeleton stays visible.
      transport.setHoldCall(1);
    }
    if (scenario === 'loading') {
      // The first page resolves, the second one never does, so the load-more
      // indicator stays visible while the follow-up page is pending.
      transport.setHoldCall(2);
    }
    const controller = new ResourceListController({
      transport,
      storage: createMemoryStorage(),
      scenario,
      host: {
        apply: (state) => {
          this.setData(state as unknown as ResourceIndexData);
        },
        navigate: (url) => {
          wx.navigateTo({ url });
        },
        toast: (title) => {
          wx.showToast({ title, icon: 'none' });
        },
      },
    });
    (this as unknown as { controller: ResourceListController }).controller = controller;
    void controller.load();
  },

  onPullDownRefresh() {
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    void controller.onPullDownRefresh().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  onReachBottom() {
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    void controller.onReachBottom();
  },

  onSearchInput(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    const value = event.detail.value;
    this.setData({ searchValue: value });
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onSearchInput(value);
  },

  onSearchConfirm(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    const value = event.detail.value;
    this.setData({ searchValue: value });
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onSearchConfirm(value);
    this.setData({ historyOpen: false });
  },

  onClearSearch() {
    this.setData({ searchValue: '' });
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onSearchInput('');
  },

  onToggleHistory() {
    this.setData({ historyOpen: !this.data.historyOpen });
  },

  onHistoryTap(event: WechatMiniprogram.BaseEvent) {
    const keyword = String(event.currentTarget.dataset.keyword || '');
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    this.setData({ historyOpen: false });
    void controller.onHistoryTap(keyword);
  },

  onClearHistory() {
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onClearHistory();
    this.setData({ historyOpen: false });
  },

  onDirectionTap(event: WechatMiniprogram.BaseEvent) {
    const value = String(event.currentTarget.dataset.value || 'all');
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    void controller.onDirectionChange(value as ResourcePageState['direction']);
  },

  onSortTap(event: WechatMiniprogram.BaseEvent) {
    const value = String(event.currentTarget.dataset.value || 'latest');
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    void controller.onSortChange(value as ResourcePageState['sort']);
  },

  onFilterTap() {
    // The filter panel is delivered by the filter panel ticket; this page keeps the slot.
    wx.showToast({ title: '筛选面板由筛选面板工单接入', icon: 'none' });
  },

  onViewModeTap(event: WechatMiniprogram.BaseEvent) {
    const value = String(event.currentTarget.dataset.value || 'list');
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onViewModeChange(value as ResourcePageState['viewMode']);
  },

  onCardTap(event: WechatMiniprogram.BaseEvent) {
    const id = String(event.currentTarget.dataset.id || '');
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onCardTap(id);
  },

  onClearFilters() {
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    void controller.onClearFilters();
  },

  onPublishTap() {
    const controller = (this as unknown as { controller: ResourceListController }).controller;
    controller.onPublishTap();
  },
});
