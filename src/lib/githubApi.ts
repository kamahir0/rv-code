import type {
  CheckRun,
  CommitDetail,
  CommitItem,
  FileStatus,
  GitHubRepoSummary,
  GitHubUser,
  IssueComment,
  MergeMethod,
  PendingDraftComment,
  PrDetail,
  PrFile,
  PrQueue,
  PrSummary,
  PullRequestViewedSnapshot,
  ReviewComment,
  ReviewEvent,
} from '../types/github';

const API_BASE = 'https://api.github.com';

export type GitHubErrorKind = 'auth' | 'rate-limit' | 'not-found' | 'network' | 'api';

export class GitHubApiError extends Error {
  readonly kind: GitHubErrorKind;
  readonly status?: number;
  readonly resetAt?: string;

  constructor(message: string, kind: GitHubErrorKind, status?: number, resetAt?: string) {
    super(message);
    this.name = 'GitHubApiError';
    this.kind = kind;
    this.status = status;
    this.resetAt = resetAt;
  }
}

export interface ParsedPrRef {
  owner: string;
  repo: string;
  number: number;
}

export function parsePrInput(raw: string): ParsedPrRef | null {
  const input = raw.trim();
  if (!input) return null;

  // https://github.com/owner/repo/pull/123 (with optional trailing paths/query)
  const urlMatch = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)/i.exec(
    input,
  );
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2], number: Number(urlMatch[3]) };
  }

  // owner/repo/pull/123
  const pathMatch = /^([^/\s]+)\/([^/\s]+)\/pull\/(\d+)$/i.exec(input);
  if (pathMatch) {
    return { owner: pathMatch[1], repo: pathMatch[2], number: Number(pathMatch[3]) };
  }

  // owner/repo#123
  const shortMatch = /^([^/\s#]+)\/([^/\s#]+)#(\d+)$/.exec(input);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2], number: Number(shortMatch[3]) };
  }

  return null;
}

function parseNextLink(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    const match = /<([^>]+)>;\s*rel="next"/.exec(part);
    if (match) return match[1];
  }
  return null;
}

function mapUser(u: Record<string, unknown> | null | undefined): GitHubUser {
  const login = String(u?.login ?? 'unknown');
  return {
    login,
    name: typeof u?.name === 'string' ? u.name : null,
    avatarUrl: String(u?.avatar_url ?? ''),
    htmlUrl: String(u?.html_url ?? `https://github.com/${login}`),
  };
}

export async function githubFetch<T>(
  pathOrUrl: string,
  token: string | undefined,
  options: RequestInit = {},
): Promise<{ data: T; headers: Headers }> {
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${API_BASE}${pathOrUrl}`;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (err) {
    throw new GitHubApiError(
      `ネットワークに接続できません。オフラインまたは通信エラーです。（${err instanceof Error ? err.message : String(err)}）`,
      'network',
    );
  }

  if (!res.ok) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const resetEpoch = res.headers.get('x-ratelimit-reset');
    if (res.status === 401) {
      throw new GitHubApiError(
        '認証に失敗しました。トークンの有効期限またはスコープ（repo / read:user）を確認してください。',
        'auth',
        401,
      );
    }
    if (res.status === 429 || (res.status === 403 && remaining === '0')) {
      const resetAt = resetEpoch ? new Date(Number(resetEpoch) * 1000).toISOString() : undefined;
      throw new GitHubApiError(
        resetAt
          ? `GitHub API のレート制限に達しました。${new Date(resetAt).toLocaleTimeString('ja-JP')} 以降に再試行してください。`
          : 'GitHub API のレート制限に達しました。少し待ってから再試行してください。',
        'rate-limit',
        res.status,
        resetAt,
      );
    }
    if (res.status === 404) {
      throw new GitHubApiError(
        '対象の PR またはリポジトリが見つかりません。URL とアクセス権限を確認してください。',
        'not-found',
        404,
      );
    }

    let detail = `GitHub API エラー (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) detail = `${detail}: ${body.message}`;
    } catch {
      // ignore body parse failure
    }
    throw new GitHubApiError(detail, 'api', res.status);
  }

  const data = (await res.json()) as T;
  return { data, headers: res.headers };
}

export async function getCurrentUser(token: string): Promise<GitHubUser> {
  const { data } = await githubFetch<Record<string, unknown>>('/user', token);
  return mapUser(data);
}

export async function listUserRepos(token: string): Promise<GitHubRepoSummary[]> {
  const { data } = await githubFetch<Array<Record<string, unknown>>>(
    '/user/repos?sort=updated&per_page=30',
    token,
  );
  return data.map((r) => {
    const owner = String((r.owner as Record<string, unknown> | undefined)?.login ?? '');
    const name = String(r.name ?? '');
    return {
      fullName: String(r.full_name ?? `${owner}/${name}`),
      owner,
      name,
      description: typeof r.description === 'string' ? r.description : null,
      private: Boolean(r.private),
      openIssuesCount: Number(r.open_issues_count ?? 0),
      updatedAt: String(r.updated_at ?? ''),
      language: typeof r.language === 'string' ? r.language : null,
    };
  });
}

function mapPullSummary(
  pr: Record<string, unknown>,
  owner: string,
  repo: string,
): PrSummary {
  const head = (pr.head ?? {}) as Record<string, unknown>;
  const base = (pr.base ?? {}) as Record<string, unknown>;
  const labels = Array.isArray(pr.labels)
    ? pr.labels.map((l) => {
        const obj = l as Record<string, unknown>;
        return { name: String(obj.name ?? ''), color: String(obj.color ?? '6e7681') };
      })
    : [];
  const merged = Boolean(pr.merged || pr.merged_at);
  return {
    id: Number(pr.id ?? 0),
    owner,
    repo,
    number: Number(pr.number ?? 0),
    title: String(pr.title ?? ''),
    state: merged ? 'merged' : pr.state === 'closed' ? 'closed' : 'open',
    draft: Boolean(pr.draft),
    author: mapUser(pr.user as Record<string, unknown> | undefined),
    createdAt: String(pr.created_at ?? ''),
    updatedAt: String(pr.updated_at ?? ''),
    htmlUrl: String(pr.html_url ?? ''),
    labels,
    headRef: String(head.ref ?? ''),
    baseRef: String(base.ref ?? ''),
    headSha: String(head.sha ?? ''),
    baseSha: String(base.sha ?? ''),
    additions: Number(pr.additions ?? 0),
    deletions: Number(pr.deletions ?? 0),
    changedFiles: Number(pr.changed_files ?? 0),
    commentsCount: Number(pr.comments ?? 0) + Number(pr.review_comments ?? 0),
  };
}

export async function searchPullRequests(
  token: string,
  login: string,
  queue: PrQueue,
): Promise<PrSummary[]> {
  let qualifier = `is:pr is:open involves:${login}`;
  if (queue === 'review-requested') qualifier = `is:pr is:open review-requested:${login}`;
  else if (queue === 'authored') qualifier = `is:pr is:open author:${login}`;

  const q = encodeURIComponent(qualifier);
  const { data } = await githubFetch<{ items: Array<Record<string, unknown>> }>(
    `/search/issues?q=${q}&sort=updated&order=desc&per_page=25`,
    token,
  );

  return data.items.map((item) => {
    const repoUrl = String(item.repository_url ?? '');
    const parts = repoUrl.split('/');
    const repo = parts.pop() ?? '';
    const owner = parts.pop() ?? '';
    const labels = Array.isArray(item.labels)
      ? item.labels.map((l) => {
          const obj = l as Record<string, unknown>;
          return { name: String(obj.name ?? ''), color: String(obj.color ?? '6e7681') };
        })
      : [];
    return {
      id: Number(item.id ?? 0),
      owner,
      repo,
      number: Number(item.number ?? 0),
      title: String(item.title ?? ''),
      state: item.state === 'closed' ? 'closed' : 'open',
      draft: Boolean(item.draft),
      author: mapUser(item.user as Record<string, unknown> | undefined),
      createdAt: String(item.created_at ?? ''),
      updatedAt: String(item.updated_at ?? ''),
      htmlUrl: String(item.html_url ?? ''),
      labels,
      headRef: '',
      baseRef: '',
      headSha: '',
      baseSha: '',
      additions: 0,
      deletions: 0,
      changedFiles: 0,
      commentsCount: Number(item.comments ?? 0),
    };
  });
}

export async function listRepoPullRequests(
  token: string,
  owner: string,
  repo: string,
): Promise<PrSummary[]> {
  const { data } = await githubFetch<Array<Record<string, unknown>>>(
    `/repos/${owner}/${repo}/pulls?state=open&sort=updated&direction=desc&per_page=25`,
    token,
  );
  return data.map((pr) => mapPullSummary(pr, owner, repo));
}

export async function listPullRequestFiles(
  token: string,
  owner: string,
  repo: string,
  number: number,
): Promise<PrFile[]> {
  const files: PrFile[] = [];
  let nextUrl: string | null = `/repos/${owner}/${repo}/pulls/${number}/files?per_page=100`;
  let guard = 0;

  while (nextUrl && guard < 10) {
    guard++;
    const { data, headers } = await githubFetch<Array<Record<string, unknown>>>(nextUrl, token);
    for (const f of data) {
      const patch = typeof f.patch === 'string' ? f.patch : undefined;
      files.push({
        sha: String(f.sha ?? ''),
        filename: String(f.filename ?? ''),
        previousFilename: typeof f.previous_filename === 'string' ? f.previous_filename : undefined,
        status: String(f.status ?? 'modified') as FileStatus,
        additions: Number(f.additions ?? 0),
        deletions: Number(f.deletions ?? 0),
        changes: Number(f.changes ?? 0),
        patch,
        blobUrl: typeof f.blob_url === 'string' ? f.blob_url : undefined,
        isBinary: !patch && Number(f.changes ?? 0) === 0 && f.status !== 'renamed',
      });
    }
    nextUrl = parseNextLink(headers.get('link'));
  }

  return files;
}

export async function getPullRequestDetail(
  token: string,
  owner: string,
  repo: string,
  number: number,
): Promise<PrDetail> {
  const [{ data: pr }, files, reviewCommentsRes, issueCommentsRes, commitsRes] = await Promise.all([
    githubFetch<Record<string, unknown>>(`/repos/${owner}/${repo}/pulls/${number}`, token),
    listPullRequestFiles(token, owner, repo, number),
    githubFetch<Array<Record<string, unknown>>>(
      `/repos/${owner}/${repo}/pulls/${number}/comments?per_page=100`,
      token,
    ),
    githubFetch<Array<Record<string, unknown>>>(
      `/repos/${owner}/${repo}/issues/${number}/comments?per_page=100`,
      token,
    ),
    githubFetch<Array<Record<string, unknown>>>(
      `/repos/${owner}/${repo}/pulls/${number}/commits?per_page=50`,
      token,
    ),
  ]);

  const summary = mapPullSummary(pr, owner, repo);

  let checkRuns: CheckRun[] = [];
  if (summary.headSha) {
    try {
      const checksRes = await githubFetch<{ check_runs?: Array<Record<string, unknown>> }>(
        `/repos/${owner}/${repo}/commits/${summary.headSha}/check-runs?per_page=50`,
        token,
      );
      checkRuns = (checksRes.data.check_runs ?? []).map((c) => ({
        id: Number(c.id ?? 0),
        name: String(c.name ?? ''),
        status: String(c.status ?? 'completed') as CheckRun['status'],
        conclusion: (c.conclusion as CheckRun['conclusion']) ?? null,
        detailsUrl: typeof c.details_url === 'string' ? c.details_url : undefined,
      }));
    } catch {
      // Check runs may require checks:read permission; ignore gracefully.
    }
  }

  const reviewComments: ReviewComment[] = reviewCommentsRes.data.map((c) => ({
    id: Number(c.id ?? 0),
    inReplyToId: typeof c.in_reply_to_id === 'number' ? c.in_reply_to_id : undefined,
    path: String(c.path ?? ''),
    line: Number(c.line ?? c.original_line ?? 1),
    side: c.side === 'LEFT' ? 'LEFT' : 'RIGHT',
    body: String(c.body ?? ''),
    user: mapUser(c.user as Record<string, unknown> | undefined),
    createdAt: String(c.created_at ?? ''),
    updatedAt: String(c.updated_at ?? ''),
    htmlUrl: String(c.html_url ?? ''),
  }));

  const issueComments: IssueComment[] = issueCommentsRes.data.map((c) => ({
    id: Number(c.id ?? 0),
    body: String(c.body ?? ''),
    user: mapUser(c.user as Record<string, unknown> | undefined),
    createdAt: String(c.created_at ?? ''),
    htmlUrl: String(c.html_url ?? ''),
  }));

  const commits: CommitItem[] = commitsRes.data.map((c) => {
    const commitObj = (c.commit ?? {}) as Record<string, unknown>;
    const authorObj = (commitObj.author ?? {}) as Record<string, unknown>;
    const ghAuthor = c.author as Record<string, unknown> | undefined;
    return {
      sha: String(c.sha ?? ''),
      message: String(commitObj.message ?? '').split('\n')[0],
      authorName: String(authorObj.name ?? ghAuthor?.login ?? 'unknown'),
      authorAvatarUrl: typeof ghAuthor?.avatar_url === 'string' ? ghAuthor.avatar_url : undefined,
      date: String(authorObj.date ?? ''),
      htmlUrl: String(c.html_url ?? ''),
    };
  });

  return {
    ...summary,
    body: typeof pr.body === 'string' ? pr.body : '',
    mergeableState: typeof pr.mergeable_state === 'string' ? pr.mergeable_state : null,
    reviewDecision: null,
    files,
    reviewComments,
    issueComments,
    commits,
    checkRuns,
  };
}

export async function getFileContentAtRef(
  token: string,
  owner: string,
  repo: string,
  path: string,
  ref: string,
): Promise<string> {
  const encodedPath = path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const { data } = await githubFetch<{ content?: string; encoding?: string }>(
    `/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
    token,
  );
  if (!data.content || data.encoding !== 'base64') return '';
  const binary = atob(data.content.replace(/\n/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export async function submitPullRequestReview(
  token: string,
  owner: string,
  repo: string,
  number: number,
  params: {
    event: ReviewEvent;
    body: string;
    comments: PendingDraftComment[];
  },
): Promise<void> {
  await githubFetch(`/repos/${owner}/${repo}/pulls/${number}/reviews`, token, {
    method: 'POST',
    body: JSON.stringify({
      event: params.event,
      body: params.body,
      comments: params.comments.map((c) => ({
        path: c.path,
        line: c.line,
        side: c.side,
        body: c.body,
      })),
    }),
  });
}

export async function createIssueComment(
  token: string,
  owner: string,
  repo: string,
  number: number,
  body: string,
): Promise<IssueComment> {
  const { data } = await githubFetch<Record<string, unknown>>(
    `/repos/${owner}/${repo}/issues/${number}/comments`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ body }),
    },
  );
  return {
    id: Number(data.id ?? Date.now()),
    body: String(data.body ?? body),
    user: mapUser(data.user as Record<string, unknown> | undefined),
    createdAt: String(data.created_at ?? new Date().toISOString()),
    htmlUrl: String(data.html_url ?? ''),
  };
}

export async function githubGraphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/graphql`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch (err) {
    throw new GitHubApiError(
      `ネットワークに接続できません。（${err instanceof Error ? err.message : String(err)}）`,
      'network',
    );
  }

  if (!res.ok) {
    let apiMessage = '';
    try {
      const errBody = (await res.json()) as { message?: string };
      if (typeof errBody?.message === 'string') apiMessage = errBody.message;
    } catch {
      // Ignore non-JSON error body
    }
    const suffix = apiMessage ? `: ${apiMessage}` : '';
    if (res.status === 401) {
      throw new GitHubApiError(`GraphQL 認証に失敗しました (401)${suffix}`, 'auth', 401);
    }
    if (res.status === 403 || res.status === 429) {
      throw new GitHubApiError(`GraphQL 権限またはレート制限エラー (${res.status})${suffix}`, 'rate-limit', res.status);
    }
    throw new GitHubApiError(`GitHub GraphQL エラー (${res.status})${suffix}`, 'api', res.status);
  }

  const payload = (await res.json()) as {
    data?: T;
    errors?: Array<{ message?: string }>;
  };
  if (payload.errors && payload.errors.length > 0) {
    const msg = payload.errors.map((e) => e.message).filter(Boolean).join(' / ') || 'GraphQL エラー';
    throw new GitHubApiError(msg, 'api');
  }
  if (!payload.data) {
    throw new GitHubApiError('GitHub GraphQL の応答が空です。', 'api');
  }
  return payload.data;
}

const PR_VIEWED_STATES_QUERY = `
  query RvCodePrViewedStates($owner: String!, $repo: String!, $number: Int!, $after: String) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $number) {
        id
        reviewDecision
        files(first: 100, after: $after) {
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            path
            viewerViewedState
          }
        }
      }
    }
  }
`;

export async function fetchPullRequestViewedStates(
  token: string,
  owner: string,
  repo: string,
  number: number,
): Promise<PullRequestViewedSnapshot> {
  let after: string | null = null;
  let pullRequestNodeId = '';
  let reviewDecision: string | null = null;
  const viewedPaths: string[] = [];

  for (let page = 0; page < 10; page++) {
    type ViewedQueryResult = {
      repository?: {
        pullRequest?: {
          id?: string;
          reviewDecision?: string | null;
          files?: {
            pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
            nodes?: Array<{ path?: string; viewerViewedState?: string } | null>;
          };
        } | null;
      } | null;
    };
    const data: ViewedQueryResult = await githubGraphql<ViewedQueryResult>(
      token,
      PR_VIEWED_STATES_QUERY,
      { owner, repo, number, after },
    );
    const prNode = data.repository?.pullRequest;
    if (!prNode?.id) {
      throw new GitHubApiError('PR の GraphQL ID を取得できませんでした。', 'not-found', 404);
    }
    pullRequestNodeId = prNode.id;
    if (page === 0) {
      reviewDecision = prNode.reviewDecision ?? null;
    }
    for (const node of prNode.files?.nodes ?? []) {
      if (node?.path && node.viewerViewedState === 'VIEWED') {
        viewedPaths.push(node.path);
      }
    }
    if (!prNode.files?.pageInfo?.hasNextPage || !prNode.files.pageInfo.endCursor) {
      break;
    }
    after = prNode.files.pageInfo.endCursor;
  }

  return { pullRequestNodeId, viewedPaths, reviewDecision };
}

const MARK_FILE_VIEWED_MUTATION = `
  mutation RvCodeMarkFileAsViewed($pullRequestId: ID!, $path: String!) {
    markFileAsViewed(input: { pullRequestId: $pullRequestId, path: $path }) {
      pullRequest { id }
    }
  }
`;

const UNMARK_FILE_VIEWED_MUTATION = `
  mutation RvCodeUnmarkFileAsViewed($pullRequestId: ID!, $path: String!) {
    unmarkFileAsViewed(input: { pullRequestId: $pullRequestId, path: $path }) {
      pullRequest { id }
    }
  }
`;

export async function setPullRequestFileViewedOnGitHub(
  token: string,
  pullRequestNodeId: string,
  path: string,
  isViewed: boolean,
): Promise<void> {
  await githubGraphql(
    token,
    isViewed ? MARK_FILE_VIEWED_MUTATION : UNMARK_FILE_VIEWED_MUTATION,
    { pullRequestId: pullRequestNodeId, path },
  );
}

const VIEWED_BATCH_CHUNK_SIZE = 20;

export async function setPullRequestFilesViewedOnGitHub(
  token: string,
  pullRequestNodeId: string,
  paths: string[],
  isViewed: boolean,
): Promise<void> {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  if (uniquePaths.length === 0) return;
  if (uniquePaths.length === 1) {
    await setPullRequestFileViewedOnGitHub(token, pullRequestNodeId, uniquePaths[0], isViewed);
    return;
  }

  const field = isViewed ? 'markFileAsViewed' : 'unmarkFileAsViewed';
  const opName = isViewed ? 'RvCodeBatchMarkFilesAsViewed' : 'RvCodeBatchUnmarkFilesAsViewed';

  for (let offset = 0; offset < uniquePaths.length; offset += VIEWED_BATCH_CHUNK_SIZE) {
    const chunk = uniquePaths.slice(offset, offset + VIEWED_BATCH_CHUNK_SIZE);
    const varDefs = ['$pullRequestId: ID!', ...chunk.map((_, idx) => `$p${idx}: String!`)].join(', ');
    const selections = chunk
      .map(
        (_, idx) =>
          `f${idx}: ${field}(input: { pullRequestId: $pullRequestId, path: $p${idx} }) { pullRequest { id } }`,
      )
      .join('\n  ');
    const mutation = `mutation ${opName}(${varDefs}) {\n  ${selections}\n}`;
    const variables: Record<string, unknown> = { pullRequestId: pullRequestNodeId };
    chunk.forEach((p, idx) => {
      variables[`p${idx}`] = p;
    });
    await githubGraphql(token, mutation, variables);
  }
}

export async function getCommitDetail(
  token: string,
  owner: string,
  repo: string,
  sha: string,
): Promise<CommitDetail> {
  const { data } = await githubFetch<Record<string, unknown>>(
    `/repos/${owner}/${repo}/commits/${encodeURIComponent(sha)}`,
    token,
  );
  const commitObj = (data.commit ?? {}) as Record<string, unknown>;
  const authorObj = (commitObj.author ?? {}) as Record<string, unknown>;
  const ghAuthor = data.author as Record<string, unknown> | undefined;
  const parents = Array.isArray(data.parents) ? data.parents : [];
  const parentSha = String((parents[0] as Record<string, unknown> | undefined)?.sha ?? '');
  const rawFiles = Array.isArray(data.files) ? data.files : [];
  const files: PrFile[] = rawFiles.map((item) => {
    const f = item as Record<string, unknown>;
    const patch = typeof f.patch === 'string' ? f.patch : undefined;
    return {
      sha: String(f.sha ?? ''),
      filename: String(f.filename ?? ''),
      previousFilename: typeof f.previous_filename === 'string' ? f.previous_filename : undefined,
      status: String(f.status ?? 'modified') as FileStatus,
      additions: Number(f.additions ?? 0),
      deletions: Number(f.deletions ?? 0),
      changes: Number(f.changes ?? 0),
      patch,
      blobUrl: typeof f.blob_url === 'string' ? f.blob_url : undefined,
      isBinary: !patch && Number(f.changes ?? 0) === 0 && f.status !== 'renamed',
    };
  });

  return {
    sha: String(data.sha ?? sha),
    parentSha,
    message: String(commitObj.message ?? '').split('\n')[0],
    authorName: String(authorObj.name ?? ghAuthor?.login ?? 'unknown'),
    date: String(authorObj.date ?? ''),
    htmlUrl: String(data.html_url ?? ''),
    files,
  };
}

export async function mergePullRequest(
  token: string,
  owner: string,
  repo: string,
  number: number,
  params: {
    mergeMethod: MergeMethod;
    sha: string;
    commitTitle?: string;
  },
): Promise<{ merged: boolean; message: string; sha?: string }> {
  try {
    const { data } = await githubFetch<{ merged?: boolean; message?: string; sha?: string }>(
      `/repos/${owner}/${repo}/pulls/${number}/merge`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({
          merge_method: params.mergeMethod,
          sha: params.sha,
          ...(params.commitTitle ? { commit_title: params.commitTitle } : {}),
        }),
      },
    );
    return {
      merged: Boolean(data.merged),
      message: data.message ?? 'Pull Request をマージしました。',
      sha: data.sha,
    };
  } catch (err) {
    // 409 は headSha 不一致（最新コミット追加等）で起きるため、再読込を促す文言に変換する。
    // 経緯: github-pr-sync-commits-actions / テスト: merges pull request with head sha and handles 409 conflict
    if (err instanceof GitHubApiError && err.status === 409) {
      throw new GitHubApiError(
        'HEAD コミットが更新されているためマージできません。最新状態を再読込してからもう一度お試しください。',
        'api',
        409,
      );
    }
    if (err instanceof GitHubApiError && err.status === 405) {
      throw new GitHubApiError(
        'この PR は現在マージできません（コンフリクト・Draft・ブランチ保護設定などを確認してください）。',
        'api',
        405,
      );
    }
    throw err;
  }
}

const MARK_PR_READY_FOR_REVIEW_MUTATION = `
  mutation RvCodeMarkPrReadyForReview($pullRequestId: ID!) {
    markPullRequestReadyForReview(input: { pullRequestId: $pullRequestId }) {
      pullRequest { id isDraft }
    }
  }
`;

const CONVERT_PR_TO_DRAFT_MUTATION = `
  mutation RvCodeConvertPrToDraft($pullRequestId: ID!) {
    convertPullRequestToDraft(input: { pullRequestId: $pullRequestId }) {
      pullRequest { id isDraft }
    }
  }
`;

const PR_NODE_ID_QUERY = `
  query RvCodePrNodeId($owner: String!, $repo: String!, $number: Int!) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $number) {
        id
      }
    }
  }
`;

export async function setPullRequestDraftState(
  token: string,
  params: {
    owner: string;
    repo: string;
    number: number;
    pullRequestNodeId?: string;
    draft: boolean;
  },
): Promise<{ draft: boolean; pullRequestNodeId: string }> {
  let nodeId = params.pullRequestNodeId ?? '';
  if (!nodeId) {
    const idData = await githubGraphql<{
      repository?: { pullRequest?: { id?: string } | null } | null;
    }>(token, PR_NODE_ID_QUERY, {
      owner: params.owner,
      repo: params.repo,
      number: params.number,
    });
    nodeId = idData.repository?.pullRequest?.id ?? '';
    if (!nodeId) {
      throw new GitHubApiError('PR の GraphQL ID を取得できませんでした。', 'not-found', 404);
    }
  }

  try {
    if (params.draft) {
      const data = await githubGraphql<{
        convertPullRequestToDraft?: { pullRequest?: { isDraft?: boolean } | null } | null;
      }>(token, CONVERT_PR_TO_DRAFT_MUTATION, { pullRequestId: nodeId });
      return {
        draft: data.convertPullRequestToDraft?.pullRequest?.isDraft ?? true,
        pullRequestNodeId: nodeId,
      };
    }
    const data = await githubGraphql<{
      markPullRequestReadyForReview?: { pullRequest?: { isDraft?: boolean } | null } | null;
    }>(token, MARK_PR_READY_FOR_REVIEW_MUTATION, { pullRequestId: nodeId });
    return {
      draft: data.markPullRequestReadyForReview?.pullRequest?.isDraft ?? false,
      pullRequestNodeId: nodeId,
    };
  } catch (err) {
    if (err instanceof GitHubApiError && err.status === 403) {
      throw new GitHubApiError(
        'Draft 状態を変更する権限がありません。トークンの権限やリポジトリ権限を確認してください。',
        'api',
        403,
      );
    }
    throw err;
  }
}

export async function updatePullRequestState(
  token: string,
  owner: string,
  repo: string,
  number: number,
  state: 'open' | 'closed',
): Promise<{ state: 'open' | 'closed' }> {
  try {
    const { data } = await githubFetch<{ state?: string }>(
      `/repos/${owner}/${repo}/pulls/${number}`,
      token,
      {
        method: 'PATCH',
        body: JSON.stringify({ state }),
      },
    );
    return {
      state: data.state === 'closed' ? 'closed' : 'open',
    };
  } catch (err) {
    if (err instanceof GitHubApiError && err.status === 403) {
      throw new GitHubApiError(
        'この PR の状態を変更する権限がありません。トークンの権限やリポジトリ権限を確認してください。',
        'api',
        403,
      );
    }
    throw err;
  }
}
