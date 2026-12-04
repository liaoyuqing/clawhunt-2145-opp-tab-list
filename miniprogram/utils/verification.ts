/**
 * The certification gate in front of publishing.
 *
 * The floating publish button first calls ensureVerified: a certified user goes straight
 * to the publish page, an unverified user gets the certification prompt and the jump is
 * blocked (AC4).
 */
import { publishUrl } from './routes';

export interface VerifyResult {
  /** Whether the user may continue. */
  ok: boolean;
  /** Whether the user has to complete the certification first. */
  needCertify: boolean;
  /** The prompt text. */
  message: string;
}

/**
 * @param certified whether the current user is certified
 */
export function ensureVerified(certified: boolean): VerifyResult {
  if (certified) {
    return { ok: true, needCertify: false, message: '' };
  }
  return { ok: false, needCertify: true, message: '完成企业认证后即可发布资源' };
}

/** What the publish button does after ensureVerified. */
export type PublishAction =
  | { kind: 'navigate'; url: string }
  | { kind: 'prompt'; message: string };

/**
 * Resolve the action of the publish button.
 *
 * Keeping this a pure function makes the behaviour of the button unit testable: the page
 * only has to execute the returned action.
 */
export function resolvePublishAction(certified: boolean): PublishAction {
  const result = ensureVerified(certified);
  if (result.ok) {
    return { kind: 'navigate', url: publishUrl() };
  }
  return { kind: 'prompt', message: result.message };
}
