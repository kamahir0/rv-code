export interface GitHubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
  htmlUrl: string;
}

export interface GitHubRepoSummary {
  fullName: string;
  owner: string;
  name: string;
  description: string | null;
  private: boolean;
  openIssuesCount: number;
  updatedAt: string;
  language: string | null;
}

export type PrQueue = 'review-requested' | 'authored' | 'involves' | 'repo';

export type PrState = 'open' | 'closed' | 'merged';

export interface PrSummary {
  id: number;
  owner: string;
  repo: string;
  number: number;
  title: string;
  state: PrState;
  draft: boolean;
  author: GitHubUser;
  createdAt: string;
  updatedAt: string;
  htmlUrl: string;
  labels: Array<{ name: string; color: string }>;
  headRef: string;
  baseRef: string;
  headSha: string;
  baseSha: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  commentsCount: number;
  isDemo?: boolean;
  cachedAt?: string;
}

export interface PrDetail extends PrSummary {
  body: string;
  mergeableState: string | null;
  reviewDecision: string | null;
  files: PrFile[];
  reviewComments: ReviewComment[];
  issueComments: IssueComment[];
  commits: CommitItem[];
  checkRuns: CheckRun[];
}

export type FileStatus = 'added' | 'modified' | 'removed' | 'renamed' | 'copied' | 'changed';

export interface PrFile {
  sha: string;
  filename: string;
  previousFilename?: string;
  status: FileStatus;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
  blobUrl?: string;
  isBinary?: boolean;
}

export interface ReviewComment {
  id: number;
  inReplyToId?: number;
  path: string;
  line: number;
  side: 'LEFT' | 'RIGHT';
  body: string;
  user: GitHubUser;
  createdAt: string;
  updatedAt: string;
  htmlUrl: string;
}

export interface IssueComment {
  id: number;
  body: string;
  user: GitHubUser;
  createdAt: string;
  htmlUrl: string;
}

export interface CommitItem {
  sha: string;
  message: string;
  authorName: string;
  authorAvatarUrl?: string;
  date: string;
  htmlUrl: string;
}

export interface CheckRun {
  id: number;
  name: string;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion: 'success' | 'failure' | 'neutral' | 'cancelled' | 'skipped' | 'timed_out' | null;
  detailsUrl?: string;
}

export interface PendingDraftComment {
  id: string;
  prKey: string;
  path: string;
  line: number;
  side: 'LEFT' | 'RIGHT';
  body: string;
  createdAt: string;
}

export type ReviewEvent = 'COMMENT' | 'APPROVE' | 'REQUEST_CHANGES';

export type FileCategory = 'source' | 'test' | 'config' | 'generated';

export type RiskKind =
  | 'large-diff'
  | 'test-deletion'
  | 'type-or-lint-bypass'
  | 'dependency-change'
  | 'sensitive-config'
  | 'todo-marker';

export interface RiskFlag {
  kind: RiskKind;
  severity: 'high' | 'medium' | 'info';
  label: string;
  detail: string;
  count?: number;
}

export interface FileAnalysis {
  filename: string;
  category: FileCategory;
  risks: RiskFlag[];
  isNoise: boolean;
}

export interface AiDiffDigest {
  totalFiles: number;
  sourceCount: number;
  testCount: number;
  configCount: number;
  generatedCount: number;
  flaggedFileCount: number;
  riskTotals: Record<RiskKind, number>;
  topFlags: Array<{ filename: string; flag: RiskFlag }>;
}

export type MergeMethod = 'merge' | 'squash' | 'rebase';

export interface CommitDetail {
  sha: string;
  parentSha: string;
  message: string;
  authorName: string;
  date: string;
  htmlUrl: string;
  files: PrFile[];
}

export interface PullRequestViewedSnapshot {
  pullRequestNodeId: string;
  viewedPaths: string[];
  reviewDecision?: string | null;
}

export type AuthMode = 'oauth' | 'device' | 'pat' | 'demo';

export interface AuthSession {
  mode: AuthMode;
  token?: string;
  user: GitHubUser;
  createdAt: string;
}

export interface AuthServerConfig {
  oauthWebEnabled: boolean;
  deviceFlowEnabled: boolean;
  demoEnabled: boolean;
  oauthClientId?: string | null;
}

export type DiffMode = 'split' | 'unified';

export type LayoutMode = 'desktop' | 'tablet-portrait' | 'phone';

export interface EditorPreferences {
  fontSize: number;
  lineHeight: number;
  wordWrap: boolean;
  wordWrapCustomized?: boolean;
  fullFileDiff?: boolean;
  ignoreWhitespace: boolean;
  tabSize: number;
  diffModeOverride: DiffMode | null;
  fileTreeView: 'tree' | 'flat';
  hideGenerated: boolean;
  sidebarWidth?: number;
  wrapTabs?: boolean;
}

export type DiffLineKind = 'context' | 'add' | 'del';

export interface InlineWordSegment {
  text: string;
  changed: boolean;
}

export interface DiffLine {
  kind: DiffLineKind;
  content: string;
  oldLine: number | null;
  newLine: number | null;
  noNewline?: boolean;
  oldIndex?: number;
  newIndex?: number;
  hunkAnchorIndex?: number;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  contextLabel: string;
  lines: DiffLine[];
}

export interface SplitDiffCell {
  kind: 'context' | 'add' | 'del' | 'spacer';
  content: string;
  lineNumber: number | null;
  sourceIndex: number | null;
  segments?: InlineWordSegment[];
  noNewline?: boolean;
}

export interface SplitDiffRow {
  key: string;
  left: SplitDiffCell;
  right: SplitDiffCell;
  isModifiedPair: boolean;
  hunkAnchorIndex?: number;
}

export interface UnifiedDiffRow {
  key: string;
  kind: DiffLineKind;
  content: string;
  oldLine: number | null;
  newLine: number | null;
  sourceIndex: number | null;
  segments?: InlineWordSegment[];
  noNewline?: boolean;
  hunkAnchorIndex?: number;
}

export interface OverviewMarker {
  topPct: number;
  heightPct: number;
  kind: 'add' | 'del' | 'mod' | 'comment';
}
