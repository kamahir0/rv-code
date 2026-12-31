import { beforeEach, describe, expect, test } from 'vitest';
import {
  listCachedPrKeys,
  loadAuthSession,
  loadViewedFiles,
  performLogoutCleanup,
  saveAuthSession,
  saveCachedPr,
  saveViewedFiles,
  viewedScopeKey,
} from '../src/lib/storage';
import { computeLayoutMode } from '../src/hooks/useViewport';
import type { PrDetail } from '../src/types/github';

describe('storage and viewport layout', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test('scopes viewed state strictly by head sha', () => {
    const sha1 = viewedScopeKey('kamahir0', 'repo', 1, 'aaa111');
    const sha2 = viewedScopeKey('kamahir0', 'repo', 1, 'bbb222');
    saveViewedFiles(sha1, ['src/a.ts']);
    expect(loadViewedFiles(sha1)).toEqual(['src/a.ts']);
    expect(loadViewedFiles(sha2)).toEqual([]);
  });

  test('clears session and cached prs on logout', () => {
    saveAuthSession({
      mode: 'pat',
      token: 'ghp_test',
      user: { login: 'u', name: null, avatarUrl: '', htmlUrl: '' },
      createdAt: '2027-01-01T00:00:00Z',
    });
    const fakePr: PrDetail = {
      id: 1,
      owner: 'o',
      repo: 'r',
      number: 9,
      title: 'Private PR',
      state: 'open',
      draft: false,
      author: { login: 'u', name: null, avatarUrl: '', htmlUrl: '' },
      createdAt: '',
      updatedAt: '',
      htmlUrl: '',
      labels: [],
      headRef: 'feat',
      baseRef: 'main',
      headSha: 'abc',
      baseSha: 'def',
      additions: 1,
      deletions: 0,
      changedFiles: 1,
      commentsCount: 0,
      body: '',
      mergeableState: null,
      reviewDecision: null,
      files: [],
      reviewComments: [],
      issueComments: [],
      commits: [],
      checkRuns: [],
    };
    saveCachedPr(fakePr);
    expect(loadAuthSession()).not.toBeNull();
    expect(listCachedPrKeys()).toEqual(['o/r#9']);

    performLogoutCleanup();
    expect(loadAuthSession()).toBeNull();
    expect(listCachedPrKeys()).toEqual([]);
  });

  test('selects layout mode for pad landscape portrait and phone', () => {
    expect(computeLayoutMode(1280)).toBe('desktop');
    expect(computeLayoutMode(854)).toBe('tablet-portrait');
    expect(computeLayoutMode(393)).toBe('phone');
  });
});
