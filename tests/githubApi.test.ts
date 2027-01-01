import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  fetchPullRequestViewedStates,
  getCommitDetail,
  getCurrentUser,
  GitHubApiError,
  listPullRequestFiles,
  mergePullRequest,
  parsePrInput,
  setPullRequestDraftState,
  setPullRequestFilesViewedOnGitHub,
  setPullRequestFileViewedOnGitHub,
  updatePullRequestState,
} from '../src/lib/githubApi';

describe('githubApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('parses pr urls and shorthand references', () => {
    expect(parsePrInput('https://github.com/kamahir0/diffcode/pull/42')).toEqual({
      owner: 'kamahir0',
      repo: 'diffcode',
      number: 42,
    });
    expect(parsePrInput('kamahir0/diffcode#42')).toEqual({
      owner: 'kamahir0',
      repo: 'diffcode',
      number: 42,
    });
    expect(parsePrInput('kamahir0/diffcode/pull/42')).toEqual({
      owner: 'kamahir0',
      repo: 'diffcode',
      number: 42,
    });
    expect(parsePrInput('not-a-valid-pr')).toBeNull();
  });

  test('authenticates with bearer token and loads current user', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          login: 'octocat',
          name: 'The Octocat',
          avatar_url: 'https://avatars.githubusercontent.com/u/1',
          html_url: 'https://github.com/octocat',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const user = await getCurrentUser('ghp_secret_token');
    expect(user.login).toBe('octocat');
    const [, init] = fetchSpy.mock.calls[0];
    const headers = init?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer ghp_secret_token');
  });

  test('classifies 401 and rate limit responses clearly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Bad credentials' }), { status: 401 }),
    );
    await expect(getCurrentUser('bad-token')).rejects.toMatchObject({
      name: 'GitHubApiError',
      kind: 'auth',
      status: 401,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'API rate limit exceeded' }), {
        status: 403,
        headers: {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600),
        },
      }),
    );
    try {
      await getCurrentUser('ok-token');
      expect.fail('Expected rate limit error');
    } catch (err) {
      expect(err).toBeInstanceOf(GitHubApiError);
      expect((err as GitHubApiError).kind).toBe('rate-limit');
      expect((err as GitHubApiError).resetAt).toBeTruthy();
    }
  });

  test('fetches all paginated pull request files', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ sha: '1', filename: 'a.ts', status: 'modified', additions: 1, deletions: 0, changes: 1 }]),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              link: '<https://api.github.com/repos/o/r/pulls/1/files?page=2>; rel="next"',
            },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ sha: '2', filename: 'b.ts', status: 'added', additions: 5, deletions: 0, changes: 5 }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const files = await listPullRequestFiles('token', 'o', 'r', 1);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(files.map((f) => f.filename)).toEqual(['a.ts', 'b.ts']);
  });

  test('syncs viewed states via github graphql api', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              repository: {
                pullRequest: {
                  id: 'PR_kwDO123',
                  reviewDecision: 'APPROVED',
                  files: {
                    pageInfo: { hasNextPage: true, endCursor: 'cursor-1' },
                    nodes: [
                      { path: 'src/a.ts', viewerViewedState: 'VIEWED' },
                      { path: 'src/b.ts', viewerViewedState: 'UNVIEWED' },
                    ],
                  },
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              repository: {
                pullRequest: {
                  id: 'PR_kwDO123',
                  reviewDecision: 'APPROVED',
                  files: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [{ path: 'src/c.ts', viewerViewedState: 'VIEWED' }],
                  },
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { markFileAsViewed: { pullRequest: { id: 'PR_kwDO123' } } } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { unmarkFileAsViewed: { pullRequest: { id: 'PR_kwDO123' } } } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const snapshot = await fetchPullRequestViewedStates('tok', 'kamahir0', 'rv-code', 42);
    expect(snapshot.pullRequestNodeId).toBe('PR_kwDO123');
    expect(snapshot.reviewDecision).toBe('APPROVED');
    expect(snapshot.viewedPaths).toEqual(['src/a.ts', 'src/c.ts']);

    await setPullRequestFileViewedOnGitHub('tok', 'PR_kwDO123', 'src/b.ts', true);
    await setPullRequestFileViewedOnGitHub('tok', 'PR_kwDO123', 'src/a.ts', false);

    const markBody = JSON.parse(String(fetchSpy.mock.calls[2][1]?.body));
    const unmarkBody = JSON.parse(String(fetchSpy.mock.calls[3][1]?.body));
    expect(markBody.query).toContain('markFileAsViewed');
    expect(unmarkBody.query).toContain('unmarkFileAsViewed');
  });

  test('fetches commit detail and files from github api', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          sha: 'abc1234',
          parents: [{ sha: 'parent000' }],
          html_url: 'https://github.com/o/r/commit/abc1234',
          commit: {
            message: 'feat: add commit viewer\n\ndetails',
            author: { name: 'Dev', date: '2026-12-31T10:00:00Z' },
          },
          files: [
            {
              sha: 'f1',
              filename: 'src/App.tsx',
              status: 'modified',
              additions: 3,
              deletions: 1,
              changes: 4,
              patch: '@@ -1,1 +1,3 @@\n+line',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const detail = await getCommitDetail('tok', 'o', 'r', 'abc1234');
    expect(detail.sha).toBe('abc1234');
    expect(detail.parentSha).toBe('parent000');
    expect(detail.message).toBe('feat: add commit viewer');
    expect(detail.files[0].filename).toBe('src/App.tsx');
  });

  test('merges pull request with head sha and handles 409 conflict', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ merged: true, message: 'Pull Request successfully merged', sha: 'm1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Head branch was modified.' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const res = await mergePullRequest('tok', 'o', 'r', 12, {
      mergeMethod: 'squash',
      sha: 'headsha123',
      commitTitle: 'feat: ship it (#12)',
    });
    expect(res.merged).toBe(true);
    const body = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(body).toEqual({
      merge_method: 'squash',
      sha: 'headsha123',
      commit_title: 'feat: ship it (#12)',
    });

    await expect(
      mergePullRequest('tok', 'o', 'r', 12, { mergeMethod: 'merge', sha: 'stale' }),
    ).rejects.toThrow(/HEAD コミットが更新されている/);
  });

  test('updates pull request state (close / reopen) and handles 403', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ state: 'closed' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const closed = await updatePullRequestState('tok', 'o', 'r', 12, 'closed');
    expect(closed).toEqual({ state: 'closed' });
    expect(fetchSpy.mock.calls[0][1]?.method).toBe('PATCH');
    expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body))).toEqual({ state: 'closed' });

    await expect(updatePullRequestState('tok', 'o', 'r', 12, 'open')).rejects.toThrow(
      /権限がありません/,
    );
  });

  test('toggles pull request draft state via graphql mutations', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { repository: { pullRequest: { id: 'PR_node_99' } } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { markPullRequestReadyForReview: { pullRequest: { id: 'PR_node_99', isDraft: false } } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { convertPullRequestToDraft: { pullRequest: { id: 'PR_node_99', isDraft: true } } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const ready = await setPullRequestDraftState('tok', {
      owner: 'o',
      repo: 'r',
      number: 99,
      draft: false,
    });
    expect(ready).toEqual({ draft: false, pullRequestNodeId: 'PR_node_99' });
    expect(String(fetchSpy.mock.calls[1][1]?.body)).toContain('markPullRequestReadyForReview');

    const backToDraft = await setPullRequestDraftState('tok', {
      owner: 'o',
      repo: 'r',
      number: 99,
      pullRequestNodeId: 'PR_node_99',
      draft: true,
    });
    expect(backToDraft).toEqual({ draft: true, pullRequestNodeId: 'PR_node_99' });
    expect(String(fetchSpy.mock.calls[2][1]?.body)).toContain('convertPullRequestToDraft');
  });

  test('batches multiple viewed file updates into a single aliased graphql mutation', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { f0: { pullRequest: { id: 'PR_1' } }, f1: { pullRequest: { id: 'PR_1' } } } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await setPullRequestFilesViewedOnGitHub('tok', 'PR_1', ['src/a.ts', 'src/b.ts', 'src/a.ts'], true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(body.query).toContain('f0: markFileAsViewed');
    expect(body.query).toContain('f1: markFileAsViewed');
    expect(body.variables).toEqual({ pullRequestId: 'PR_1', p0: 'src/a.ts', p1: 'src/b.ts' });
  });
});
