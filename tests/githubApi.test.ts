import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  getCurrentUser,
  GitHubApiError,
  listPullRequestFiles,
  parsePrInput,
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
});
