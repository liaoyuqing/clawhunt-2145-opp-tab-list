/**
 * Resource list transport.
 *
 * The upstream contract is one endpoint:
 *
 *   GET /api/mini/resource/list?keyword=&direction=&sort=&cursor=&limit=
 *
 * This ticket ships a mock transport so the page is fully runnable and testable without
 * the backend. Replacing MockResourceTransport with a wx.request based implementation is
 * the only change needed to go live; the page and the controller keep consuming the
 * ResourceTransport interface.
 */
import {
  PAGE_SIZE,
  filterResources,
  normalizeKeyword,
  sortResources,
  slicePage,
} from '../utils/resource-query';
import type { ResourceItem, ResourcePage } from '../types/resource';
import { RESOURCE_ITEMS } from '../mock/resource-data';

export const RESOURCE_ENDPOINTS = {
  list: '/api/mini/resource/list',
} as const;

export interface ListParams {
  keyword: string;
  direction: 'all' | 'offer' | 'demand';
  sort: 'latest' | 'hot' | 'match';
  cursor: string | null;
  limit: number;
}

export interface ResourceTransport {
  fetchPage(params: ListParams): Promise<ResourcePage>;
}

/**
 * Demo scenarios selectable through the page query parameter, so each acceptance state can
 * be opened directly in the simulator:
 *   list     normal list (default)
 *   skeleton first screen skeleton
 *   empty    no result
 *   loading  load more in progress
 *   match    match score sorting
 *   guest    guest state (sorting has no match score option)
 */
export type ResourceScenario = 'list' | 'skeleton' | 'empty' | 'loading' | 'match' | 'guest';

const SCENARIOS: ResourceScenario[] = ['list', 'skeleton', 'empty', 'loading', 'match', 'guest'];

/** Normalise the scenario parameter; unknown values fall back to list. */
export function normalizeScenario(raw: string | null | undefined): ResourceScenario {
  const value = (raw === null || raw === undefined ? '' : raw).trim();
  return (SCENARIOS as string[]).indexOf(value) >= 0 ? (value as ResourceScenario) : 'list';
}

/** The certified state of a scenario: only guest is unverified. */
export function scenarioCertified(scenario: ResourceScenario): boolean {
  return scenario !== 'guest';
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Mock transport over the fictional demo dataset.
 *
 * holdNext makes the next fetchPage call never resolve, which is how the load-more
 * screenshot keeps the loading-more indicator on screen.
 */
export class MockResourceTransport implements ResourceTransport {
  private latencyMs = 160;
  private holdCallIndex: number | null = null;
  private callCount = 0;

  setLatency(ms: number): void {
    this.latencyMs = ms;
  }

  /**
   * Make the n-th call (1-based) never resolve.
   *
   * n = 1 keeps the first screen skeleton on the page, n = 2 lets the first page render
   * and keeps the load-more indicator on the screen while the second page is pending.
   */
  setHoldCall(index: number): void {
    this.holdCallIndex = index;
  }

  async fetchPage(params: ListParams): Promise<ResourcePage> {
    this.callCount += 1;
    await delay(this.latencyMs);
    if (this.holdCallIndex !== null && this.callCount === this.holdCallIndex) {
      return new Promise<ResourcePage>(() => {});
    }
    const keyword = normalizeKeyword(params.keyword);
    const matched = sortResources(
      filterResources(RESOURCE_ITEMS, keyword, params.direction),
      params.sort,
    );
    const page = slicePage(matched, params.cursor, params.limit);
    return { items: page.items, nextCursor: page.nextCursor, total: page.total };
  }
}

/** The keyword used by the no-result scenario; it matches no record. */
export const EMPTY_SCENARIO_KEYWORD = 'zzz-no-such-keyword';

/** All demo records, used by the tests and by the first page load. */
export function allDemoItems(): ResourceItem[] {
  return RESOURCE_ITEMS.slice();
}

export const DEFAULT_PAGE_SIZE = PAGE_SIZE;
