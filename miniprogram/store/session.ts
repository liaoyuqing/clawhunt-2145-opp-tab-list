/**
 * Session level demo state: which scenario the page was opened with.
 *
 * Kept in a tiny store so the page and the controller share one source of truth.
 */
import { normalizeScenario, type ResourceScenario } from '../services/resource';

export const sessionStore = {
  scenario: 'list' as ResourceScenario,

  setScenario(raw: string | null | undefined): ResourceScenario {
    this.scenario = normalizeScenario(raw);
    return this.scenario;
  },

  reset(): void {
    this.scenario = 'list';
  },
};
