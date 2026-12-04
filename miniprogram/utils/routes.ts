/**
 * 路由表。卡片点击进入资源详情，发布按钮进入发布页。
 */

export const ROUTES = {
  resourceDetail: '/pkg-resource/detail/index',
  resourcePublish: '/pkg-resource/publish/index',
} as const;

/** 资源详情页地址，带资源 id。 */
export function detailUrl(id: string): string {
  return ROUTES.resourceDetail + '?id=' + encodeURIComponent(id);
}

/** 发布页地址。 */
export function publishUrl(): string {
  return ROUTES.resourcePublish;
}
