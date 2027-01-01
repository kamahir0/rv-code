import { describe, expect, test } from 'vitest';
import { computeStackPositions, resolvePrStack } from '../src/lib/prStack';
import type { PrSummary } from '../src/types/github';

function makePr(number: number, baseRef: string, headRef: string, repo = 'demo'): PrSummary {
  return {
    id: number,
    owner: 'kamahir0',
    repo,
    number,
    title: `PR #${number}`,
    state: 'open',
    draft: false,
    author: { login: 'dev', name: 'Dev', avatarUrl: '', htmlUrl: '' },
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    htmlUrl: `https://github.com/kamahir0/${repo}/pull/${number}`,
    labels: [],
    headRef,
    baseRef,
    headSha: `head-${number}`,
    baseSha: `base-${number}`,
    additions: 10,
    deletions: 2,
    changedFiles: 1,
    commentsCount: 0,
  };
}

describe('prStack', () => {
  test('resolves a 3-PR stack chain and prev/next navigation links', () => {
    const pr1 = makePr(1, 'main', 'feat/auth');
    const pr2 = makePr(2, 'feat/auth', 'feat/api');
    const pr3 = makePr(3, 'feat/api', 'feat/ui');
    const unrelated = makePr(9, 'main', 'fix/typo');

    const stack = resolvePrStack(pr2, [pr3, unrelated, pr1, pr2]);
    expect(stack).not.toBeNull();
    expect(stack?.baseBranch).toBe('main');
    expect(stack?.total).toBe(3);
    expect(stack?.currentIndex).toBe(1);
    expect(stack?.items.map((i) => i.pr.number)).toEqual([1, 2, 3]);
    expect(stack?.prevPr?.number).toBe(1);
    expect(stack?.nextPr?.number).toBe(3);

    expect(resolvePrStack(unrelated, [pr1, pr2, pr3, unrelated])).toBeNull();
  });

  test('handles cyclic branch references safely and computes sidebar positions', () => {
    const a = makePr(10, 'b', 'a');
    const b = makePr(11, 'a', 'b');
    const solo = makePr(12, 'main', 'solo');

    const stack = resolvePrStack(a, [a, b, solo]);
    expect(stack?.total).toBe(2);

    const positions = computeStackPositions([a, b, solo]);
    expect(positions.get('kamahir0/demo#10')).toEqual({ index: 2, total: 2 });
    expect(positions.get('kamahir0/demo#11')).toEqual({ index: 1, total: 2 });
    expect(positions.has('kamahir0/demo#12')).toBe(false);
  });

  test('ignores fork PRs with headRef === baseRef so unrelated PRs do not form a bogus stack', () => {
    const forkMain = makePr(20, 'main', 'main');
    const unrelatedA = makePr(21, 'main', 'feat/a');
    const unrelatedB = makePr(22, 'main', 'feat/b');

    expect(resolvePrStack(forkMain, [forkMain, unrelatedA, unrelatedB])).toBeNull();
    expect(resolvePrStack(unrelatedA, [forkMain, unrelatedA, unrelatedB])).toBeNull();
  });
});
