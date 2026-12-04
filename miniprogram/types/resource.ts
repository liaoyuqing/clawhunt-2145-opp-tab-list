/**
 * Resource list domain types (the contract of the mock transport and of the page).
 *
 * When the real backend lands, only miniprogram/services/resource.ts needs to change:
 * the page and the view models keep consuming these shapes.
 */

/** 我有资源 (offer) / 我要找资源 (demand). */
export type ResourceDirection = 'offer' | 'demand';

/** 排序：最新 / 热门 / 匹配度。匹配度仅已认证用户可见。 */
export type ResourceSort = 'latest' | 'hot' | 'match';

/** 类型切换：全部 / 我有资源 / 我要找资源。 */
export type ResourceDirectionFilter = 'all' | 'offer' | 'demand';

/** 一条资源记录。金额一律以「分」存整数，本单不涉及金额字段。 */
export interface ResourceItem {
  id: string;
  title: string;
  summary: string;
  /** 分类标签。 */
  category: string;
  /** 行业标签。 */
  industry: string;
  direction: ResourceDirection;
  /** 发布企业简称。 */
  publisherShortName: string;
  /** 发布企业所在街道。 */
  publisherStreet: string;
  /** 浏览量。 */
  viewCount: number;
  /** 匹配度，0-100，仅已认证用户可见。 */
  matchScore: number;
  /** 发布时间，ISO 8601 字符串。 */
  publishedAt: string;
}

/** 游标分页的一页。 */
export interface ResourcePage {
  items: ResourceItem[];
  /** 下一页游标；null 表示没有更多。 */
  nextCursor: string | null;
  total: number;
}
