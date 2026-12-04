/**
 * Home tab page. This ticket only delivers the opportunity tab, so the home page is a
 * simplified entry that jumps to the resource list.
 */
Page({
  onLoad() {
    wx.switchTab({ url: '/pages/resource/index' });
  },
});
