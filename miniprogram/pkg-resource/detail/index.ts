/**
 * Resource detail page (pkg-resource/detail/index).
 *
 * Only a stub is delivered here: the detail content is another ticket. The page reads the
 * id from the query so the route contract of the list page is observable.
 */
Page({
  data: {
    resourceId: '',
  },

  onLoad(query: Record<string, string | undefined>) {
    this.setData({ resourceId: query && query.id ? query.id : '' });
  },
});
