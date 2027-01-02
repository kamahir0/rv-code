import { useEffect, useMemo, useState } from 'react';
import type { GitHubRepoSummary, PrQueue, PrSummary } from '../types/github';
import { parsePrInput } from '../lib/githubApi';
import { computeStackPositions } from '../lib/prStack';
import { IconArrowLeft, IconClose, IconRefresh, IconSearch } from './Icons';

interface PrListSidebarProps {
  prs: PrSummary[];
  repos: GitHubRepoSummary[];
  activePrKey: string | null;
  queue: PrQueue;
  selectedRepo: { owner: string; repo: string } | null;
  loading: boolean;
  error: string | null;
  isDemo: boolean;
  isDrawer: boolean;
  onChangeQueue: (q: PrQueue) => void;
  onSelectRepo: (owner: string, repo: string) => void;
  onClearSelectedRepo: () => void;
  onSelectPr: (owner: string, repo: string, number: number) => void;
  onRefresh: () => void;
  onRelogin?: () => void;
  onCloseDrawer: () => void;
}

const QUEUE_OPTIONS: Array<{ id: PrQueue; label: string }> = [
  { id: 'review-requested', label: '依頼' },
  { id: 'authored', label: '自分' },
  { id: 'involves', label: '関与' },
  { id: 'repo', label: 'リポジトリ' },
];

export function PrListSidebar({
  prs,
  repos,
  activePrKey,
  queue,
  selectedRepo,
  loading,
  error,
  isDemo,
  isDrawer,
  onChangeQueue,
  onSelectRepo,
  onClearSelectedRepo,
  onSelectPr,
  onRefresh,
  onRelogin,
  onCloseDrawer,
}: PrListSidebarProps) {
  const [quickInput, setQuickInput] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    setFilter('');
  }, [queue, selectedRepo?.owner, selectedRepo?.repo]);

  function handleQuickOpen(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parsePrInput(quickInput);
    if (!parsed) {
      setQuickError('例: owner/repo#42 または GitHub PR URL');
      return;
    }
    setQuickError(null);
    setQuickInput('');
    onSelectPr(parsed.owner, parsed.repo, parsed.number);
  }

  const normalizedFilter = filter.trim().toLowerCase();
  const showingRepoList = queue === 'repo' && !selectedRepo && !isDemo;

  // リポジトリタブ表示中でも検索欄でリポジトリ名・説明を絞り込めるようにする。
  // 経緯: polish-ux-and-interactions / テスト: filters repositories and preserves repo tab breadcrumb on selection
  const repoFilter = normalizedFilter;
  const visibleRepos = repoFilter
    ? repos.filter(
        (r) =>
          r.fullName.toLowerCase().includes(repoFilter) ||
          (r.description ?? '').toLowerCase().includes(repoFilter),
      )
    : repos;

  const stackPositions = useMemo(() => computeStackPositions(prs), [prs]);

  const visiblePrs = normalizedFilter
    ? prs.filter(
        (pr) =>
          pr.title.toLowerCase().includes(normalizedFilter) ||
          `${pr.owner}/${pr.repo}#${pr.number}`.toLowerCase().includes(normalizedFilter),
      )
    : prs;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="dc-sidebar-header">
        <span className="dc-sidebar-title">Pull Requests</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {!isDemo && (
            <button
              type="button"
              className="dc-icon-btn dc-sidebar-icon-btn"
              onClick={onRefresh}
              aria-label="PR 一覧を更新"
              title="更新"
            >
              <IconRefresh size={14} />
            </button>
          )}
          {isDrawer && (
            <button
              type="button"
              className="dc-icon-btn dc-sidebar-icon-btn"
              onClick={onCloseDrawer}
              aria-label="サイドバーを閉じる"
            >
              <IconClose size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="dc-sidebar-controls">
        {!isDemo && (
          <form onSubmit={handleQuickOpen} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className="dc-input-row">
              <input
                type="text"
                className="dc-input"
                value={quickInput}
                onChange={(e) => {
                  setQuickInput(e.target.value);
                  setQuickError(null);
                }}
                placeholder="owner/repo#42 または PR URL"
                aria-label="PR URL または番号で開く"
              />
              <button type="submit" className="dc-btn-secondary" style={{ minHeight: 36 }}>
                開く
              </button>
            </div>
            {quickError && (
              <span style={{ fontSize: 11, color: 'var(--vsc-error-fg)' }}>{quickError}</span>
            )}
          </form>
        )}

        {!isDemo && (
          <div className="dc-chip-row" role="tablist" aria-label="PR キュー">
            {QUEUE_OPTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={queue === q.id}
                className={`dc-chip ${queue === q.id ? 'is-active' : ''}`}
                onClick={() => onChangeQueue(q.id)}
              >
                {q.label}
              </button>
            ))}
          </div>
        )}

        {selectedRepo && !isDemo && (
          <div className="dc-repo-breadcrumb">
            <button
              type="button"
              className="dc-repo-back-btn"
              onClick={onClearSelectedRepo}
            >
              <IconArrowLeft size={13} />
              <span>リポジトリ一覧</span>
            </button>
            <span className="dc-repo-current" title={`${selectedRepo.owner}/${selectedRepo.repo}`}>
              {selectedRepo.owner}/{selectedRepo.repo}
            </span>
          </div>
        )}

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <span
            style={{
              position: 'absolute',
              left: 9,
              display: 'inline-flex',
              color: 'var(--vsc-input-placeholder)',
              pointerEvents: 'none',
            }}
          >
            <IconSearch size={13} />
          </span>
          <input
            type="search"
            className="dc-input"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={showingRepoList ? 'リポジトリを絞り込む...' : 'PR を絞り込む...'}
            aria-label={showingRepoList ? 'リポジトリを絞り込む' : 'PR を絞り込む'}
            style={{ paddingLeft: 28 }}
          />
        </div>
      </div>

      <div className="dc-sidebar-scroll">
        {error && (
          <div style={{ padding: 10 }}>
            <div className="dc-error-banner" role="alert">
              <span>{error}</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {onRelogin && (
                  <button type="button" className="dc-btn-primary" onClick={onRelogin}>
                    再ログイン
                  </button>
                )}
                <button type="button" className="dc-btn-secondary" onClick={onRefresh}>
                  再試行
                </button>
              </div>
            </div>
          </div>
        )}

        {loading && (
          <div aria-label="読み込み中">
            <div className="dc-skeleton" />
            <div className="dc-skeleton" />
            <div className="dc-skeleton" />
          </div>
        )}

        {!loading && showingRepoList && (
          <div>
            {visibleRepos.length === 0 ? (
              <div className="dc-empty-state">
                <span>
                  {filter ? '条件に一致するリポジトリがありません。' : '表示できるリポジトリがありません。'}
                </span>
                {filter && (
                  <button
                    type="button"
                    className="dc-btn-secondary"
                    onClick={() => setFilter('')}
                  >
                    フィルタを解除
                  </button>
                )}
              </div>
            ) : (
              visibleRepos.map((r) => (
                <button
                  key={r.fullName}
                  type="button"
                  className="dc-pr-item"
                  onClick={() => onSelectRepo(r.owner, r.name)}
                >
                  <div className="dc-pr-item-top">
                    <span>{r.fullName}</span>
                    {r.private && <span>Private</span>}
                  </div>
                  {r.description && <div className="dc-pr-item-meta">{r.description}</div>}
                </button>
              ))
            )}
          </div>
        )}

        {!loading && !showingRepoList && (
          <>
            {visiblePrs.length === 0 ? (
              <div className="dc-empty-state">
                <span>該当する Pull Request がありません。</span>
                {filter && (
                  <button
                    type="button"
                    className="dc-btn-secondary"
                    onClick={() => setFilter('')}
                  >
                    フィルタを解除
                  </button>
                )}
              </div>
            ) : (
              visiblePrs.map((pr) => {
                const key = `${pr.owner}/${pr.repo}#${pr.number}`;
                const active = activePrKey === key;
                const stackPos = stackPositions.get(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`dc-pr-item ${active ? 'is-active' : ''}`}
                    onClick={() => onSelectPr(pr.owner, pr.repo, pr.number)}
                  >
                    <div className="dc-pr-item-top">
                      <span className="tabular-nums">
                        {pr.owner}/{pr.repo}#{pr.number}
                      </span>
                      <span className="dc-pr-item-badges">
                        {stackPos && (
                          <span className="dc-pr-stack-badge tabular-nums">
                            Stack {stackPos.index}/{stackPos.total}
                          </span>
                        )}
                        <span>
                          {pr.cachedAt ? 'オフライン' : pr.draft ? 'Draft' : pr.isDemo ? 'デモ' : 'Open'}
                        </span>
                      </span>
                    </div>
                    <div className="dc-pr-item-title">{pr.title}</div>
                    <div className="dc-pr-item-meta tabular-nums">
                      <span>{pr.author.login}</span>
                      {(pr.additions > 0 || pr.deletions > 0) && (
                        <span>
                          <span className="dc-stat-add">+{pr.additions}</span>{' '}
                          <span className="dc-stat-del">-{pr.deletions}</span>
                        </span>
                      )}
                      {pr.changedFiles > 0 && <span>{pr.changedFiles} files</span>}
                    </div>
                  </button>
                );
              })
            )}
          </>
        )}
      </div>
    </div>
  );
}
