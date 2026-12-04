import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const PAGE = join(ROOT, 'miniprogram', 'pages', 'resource');
const CARD = join(ROOT, 'miniprogram', 'components', 'resource-card');

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

describe('page registration', () => {
  it('registers the resource list page in the app entry', () => {
    const appJson = JSON.parse(read(join(ROOT, 'miniprogram', 'app.json')));
    expect(appJson.pages).toContain('pages/resource/index');
    const pkg = appJson.subPackages.find((entry: { root: string }) => entry.root === 'pkg-resource');
    expect(pkg).toBeTruthy();
    expect(pkg.pages).toContain('detail/index');
    expect(pkg.pages).toContain('publish/index');
  });

  it('registers the TDesign components and the resource card', () => {
    const pageJson = JSON.parse(read(join(PAGE, 'index.json')));
    expect(pageJson.usingComponents['t-tag']).toBe('tdesign-miniprogram/tag/tag');
    expect(pageJson.usingComponents['t-icon']).toBe('tdesign-miniprogram/icon/icon');
    expect(pageJson.usingComponents['t-button']).toBe('tdesign-miniprogram/button/button');
    expect(pageJson.usingComponents['resource-card']).toBe('../../components/resource-card/index');
    expect(pageJson.enablePullDownRefresh).toBe(true);
  });
});

describe('the page template renders the four regions', () => {
  const wxml = read(join(PAGE, 'index.wxml'));

  it('renders the skeleton region', () => {
    expect(wxml).toContain('id="skeleton-list"');
    expect(wxml).toContain('skeleton-card');
  });

  it('renders the card list region', () => {
    expect(wxml).toContain('id="card-list"');
    expect(wxml).toContain('<resource-card');
    expect(wxml).toContain('show-score="{{certified}}"');
  });

  it('renders the no-result region with the clear-filters action', () => {
    expect(wxml).toContain('id="no-result"');
    expect(wxml).toContain('清空筛选');
    expect(wxml).toContain('bind:tap="onClearFilters"');
  });

  it('renders the load-more region', () => {
    expect(wxml).toContain('id="loading-more"');
    expect(wxml).toContain('loadingMore && hasMore');
  });

  it('renders the search box, the filter button and the view switch', () => {
    expect(wxml).toContain('id="resource-search"');
    expect(wxml).toContain('bindinput="onSearchInput"');
    expect(wxml).toContain('bindconfirm="onSearchConfirm"');
    expect(wxml).toContain('id="filter-button"');
    expect(wxml).toContain('id="filter-count"');
    expect(wxml).toContain('data-value="list"');
    expect(wxml).toContain('data-value="map"');
  });

  it('renders the search history with a single clear action', () => {
    expect(wxml).toContain('id="search-history"');
    expect(wxml).toContain('id="clear-history"');
    expect(wxml).toContain('bind:tap="onClearHistory"');
  });

  it('renders the floating publish button', () => {
    expect(wxml).toContain('id="publish-button"');
    expect(wxml).toContain('bind:tap="onPublishTap"');
  });
});

describe('the resource card component', () => {
  const wxml = read(join(CARD, 'index.wxml'));

  it('renders every field of the card', () => {
    expect(wxml).toContain('id="card-type-badge"');
    expect(wxml).toContain('id="card-category-tag"');
    expect(wxml).toContain('id="card-title"');
    expect(wxml).toContain('id="card-summary"');
    expect(wxml).toContain('id="card-industry-tag"');
    expect(wxml).toContain('id="card-publisher"');
    expect(wxml).toContain('id="card-street"');
    expect(wxml).toContain('id="card-views"');
    expect(wxml).toContain('id="card-time"');
    expect(wxml).toContain('id="card-match-score"');
  });

  it('clamps the title to two lines', () => {
    const wxss = read(join(CARD, 'index.wxss'));
    expect(wxss).toContain('-webkit-line-clamp: 2');
  });

  it('only shows the match score when the page asks for it', () => {
    expect(wxml).toContain('wx:if="{{showScore}}"');
  });
});

describe('the page script wires the events', () => {
  const ts = read(join(PAGE, 'index.ts'));

  it('handles the pull-down refresh and the reach-bottom event', () => {
    expect(ts).toContain('onPullDownRefresh()');
    expect(ts).toContain('onReachBottom()');
    expect(ts).toContain('wx.stopPullDownRefresh()');
  });

  it('handles the search input and the search confirm', () => {
    expect(ts).toContain('onSearchInput(');
    expect(ts).toContain('onSearchConfirm(');
  });

  it('handles the publish button through the controller', () => {
    expect(ts).toContain('onPublishTap()');
  });
});
