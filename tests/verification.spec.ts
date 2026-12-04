import { describe, expect, it } from 'vitest';
import { ensureVerified, resolvePublishAction } from '../miniprogram/utils/verification';
import { ROUTES } from '../miniprogram/utils/routes';

describe('AC4: the certification gate in front of publishing', () => {
  it('lets a certified user through', () => {
    const result = ensureVerified(true);
    expect(result.ok).toBe(true);
    expect(result.needCertify).toBe(false);
    expect(result.message).toBe('');
  });

  it('asks an unverified user to certify', () => {
    const result = ensureVerified(false);
    expect(result.ok).toBe(false);
    expect(result.needCertify).toBe(true);
    expect(result.message).toContain('认证');
  });

  it('navigates to the publish page for a certified user', () => {
    expect(resolvePublishAction(true)).toEqual({ kind: 'navigate', url: '/pkg-resource/publish/index' });
    expect(ROUTES.resourcePublish).toBe('/pkg-resource/publish/index');
  });

  it('prompts instead of navigating for an unverified user', () => {
    const action = resolvePublishAction(false);
    expect(action.kind).toBe('prompt');
    if (action.kind === 'prompt') {
      expect(action.message).toContain('认证');
    }
  });
});
