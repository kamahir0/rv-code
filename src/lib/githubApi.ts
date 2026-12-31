import type {
  CheckRun,
  CommitItem,
  FileStatus,
  GitHubRepoSummary,
  GitHubUser,
  IssueComment,
  PendingDraftComment,
  PrDetail,
  PrFile,
  PrQueue,
  PrSummary,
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
