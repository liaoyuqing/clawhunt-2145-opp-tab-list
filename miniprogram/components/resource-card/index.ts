/**
 * Resource card component.
 *
 * Contract:
 *   - card:     the view model built by utils/resource-query.ts (buildResourceCardVM)
 *   - showScore: whether the match score is shown; the match score is only offered to
 *                certified users, so the guest state leaves it out
 *   - event:    bind:tap, detail = { id }
 */
interface ResourceCardDetail {
  id: string;
}

Component({
  options: {
    multipleSlots: false,
    styleIsolation: 'isolated',
  },

  properties: {
    /** The card view model. */
    card: {
      type: Object,
      value: null,
    },
    /** Whether the match score is rendered. */
    showScore: {
      type: Boolean,
      value: false,
    },
  },

  methods: {
    onTap() {
      const card = this.data.card as { id?: string } | null;
      const detail: ResourceCardDetail = { id: card && card.id ? card.id : '' };
      this.triggerEvent('tap', detail);
    },
  },
});
