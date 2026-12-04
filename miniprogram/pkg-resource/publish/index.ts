/**
 * Publish page (pkg-resource/publish/index).
 *
 * Only a stub is delivered here: the publishing form is another ticket. The list page
 * reaches this page only after ensureVerified passed.
 */
Page({
  data: {
    published: false,
  },

  onLoad() {
    this.setData({ published: true });
  },
});
