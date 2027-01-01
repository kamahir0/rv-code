import { useState } from 'react';
import type { CommitItem, PrDetail } from '../types/github';
import type { PrStackInfo } from '../lib/prStack';
import { MarkdownView } from './MarkdownView';
import { IconArrowRight, IconBranch, IconCheck, IconCircle, IconExternal, IconWarning } from './Icons';

interface PrOverviewProps {
  pr: PrDetail;
  activeCommitSha?: string | null;
  firstFile?: string | null;
  stackInfo?: PrStackInfo | null;
  onSelectPr?: (owner: string, repo: string, number: number) => void;
  onSelectCommit?: (commit: CommitItem) => void;
  onOpenReviewModal?: () => void;
  onOpenMergeModal?: () => void;
  onUpdatePrState?: (nextState: 'open' | 'closed') => Promise<void>;
  onToggleDraft?: (nextDraft: boolean) => Promise<void>;
  onOpenFile: (filename: string) => void;
  onAddIssueComment: (body: string) => Promise<void>;
}

const COMMIT_COLLAPSE_THRESHOLD = 5;
const HEAD_VISIBLE_COMMITS = 1;
const TAIL_VISIBLE_COMMITS = 3;

function formatCommitDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PrOverview({
  pr,
  activeCommitSha = null,
  firstFile,
  stackInfo = null,
  onSelectPr,
  onSelectCommit,
  onOpenReviewModal,
  onOpenMergeModal,
  onUpdatePrState,
  onToggleDraft,
  onOpenFile,
  onAddIssueComment,
}: PrOverviewProps) {
  const [commentBody, setCommentBody] = useState('');
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [confirmingCloseKey, setConfirmingCloseKey] = useState<string | null>(null);
  const [confirmingDraftKey, setConfirmingDraftKey] = useState<string | null>(null);
  const [updatingPrKey, setUpdatingPrKey] = useState<string | null>(null);
  const [stateErrorEntry, setStateErrorEntry] = useState<{ key: string; message: string } | null>(null);
  const [expandedPrKey, setExpandedPrKey] = useState<string | null>(null);

  const prIdentity = `${pr.owner}/${pr.repo}#${pr.number}`;
  const isCloseConfirming = confirmingCloseKey === prIdentity;
  const isDraftConfirming = confirmingDraftKey === prIdentity;
  const isUpdatingState = updatingPrKey === prIdentity;
  const stateError = stateErrorEntry?.key === prIdentity ? stateErrorEntry.message : null;

  async function handleChangePrState(nextState: 'open' | 'closed') {
    if (!onUpdatePrState || isUpdatingState) return;
    const targetKey = prIdentity;
    setUpdatingPrKey(targetKey);
    setStateErrorEntry(null);
    try {
      await onUpdatePrState(nextState);
      setConfirmingCloseKey((prev) => (prev === targetKey ? null : prev));
      setConfirmingDraftKey((prev) => (prev === targetKey ? null : prev));
    } catch (err) {
      setStateErrorEntry({
        key: targetKey,
        message:
          err instanceof Error
            ? err.message
            : nextState === 'closed'
              ? 'PR のクローズに失敗しました。'
              : 'PR の再オープンに失敗しました。',
      });
    } finally {
      setUpdatingPrKey((prev) => (prev === targetKey ? null : prev));
    }
  }

  async function handleChangeDraft(nextDraft: boolean) {
    if (!onToggleDraft || isUpdatingState) return;
    const targetKey = prIdentity;
    setUpdatingPrKey(targetKey);
    setStateErrorEntry(null);
    try {
      await onToggleDraft(nextDraft);
      setConfirmingDraftKey((prev) => (prev === targetKey ? null : prev));
      setConfirmingCloseKey((prev) => (prev === targetKey ? null : prev));
    } catch (err) {
      setStateErrorEntry({
        key: targetKey,
        message:
          err instanceof Error
            ? err.message
            : nextDraft
              ? 'Draft への変換に失敗しました。'
              : 'レビュー準備完了への切替に失敗しました。',
      });
    } finally {
      setUpdatingPrKey((prev) => (prev === targetKey ? null : prev));
    }
  }

  async function handleSubmitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentBody.trim() || sending) return;
    setSending(true);
    setCommentError(null);
    try {
      await onAddIssueComment(commentBody.trim());
      setCommentBody('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'コメントの投稿に失敗しました。');
    } finally {
      setSending(false);
    }
  }

  const firstSourceFile = firstFile === undefined ? pr.files[0]?.filename : firstFile ?? undefined;
  const totalChecks = pr.checkRuns.length;
  const failedChecks = pr.checkRuns.filter(
    (c) => c.conclusion === 'failure' || c.conclusion === 'timed_out',
  ).length;
  const pendingChecks = pr.checkRuns.filter((c) => c.status !== 'completed').length;
  const hasConflict = pr.mergeableState === 'dirty';
  const mergeDisabled = pr.draft || hasConflict;

  const reviewLabel =
    pr.reviewDecision === 'APPROVED'
      ? { text: 'Approved', tone: 'is-ok' }
      : pr.reviewDecision === 'CHANGES_REQUESTED'
        ? { text: 'Changes requested', tone: 'is-fail' }
        : pr.reviewDecision === 'REVIEW_REQUIRED'
          ? { text: 'Review required', tone: 'is-warn' }
          : { text: 'レビュー未送信', tone: 'is-muted' };

  const checksLabel =
    totalChecks === 0
      ? null
      : failedChecks > 0
        ? { text: `CI 失敗あり (${failedChecks}/${totalChecks})`, tone: 'is-fail' }
        : pendingChecks > 0
          ? { text: `CI 実行中 (${totalChecks - pendingChecks}/${totalChecks})`, tone: 'is-warn' }
          : { text: `CI 全件成功 (${totalChecks})`, tone: 'is-ok' };

  const conflictLabel = pr.draft
    ? { text: 'Draft PR（レビュー準備前）', tone: 'is-muted' }
    : hasConflict
      ? { text: 'コンフリクトあり', tone: 'is-fail' }
      : { text: 'コンフリクトなし・マージ可能', tone: 'is-ok' };

  return (
    <div className="dc-overview">
      <header className="dc-overview-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            className={`dc-risk-pill ${pr.state === 'open' && pr.draft ? 'is-draft' : ''}`}
            style={{ textTransform: 'uppercase' }}
          >
            {pr.state === 'open' && pr.draft ? 'Draft' : pr.state}
          </span>
          <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--vsc-description-fg)' }}>
            {pr.owner}/{pr.repo}#{pr.number}
          </span>
          {stackInfo && (
            <span className="dc-risk-pill is-stack tabular-nums">
              Stack {stackInfo.currentIndex + 1}/{stackInfo.total}
            </span>
          )}
          {pr.isDemo && <span className="dc-risk-pill is-info">Demo PR</span>}
          {pr.cachedAt && <span className="dc-risk-pill is-medium">Offline Cache</span>}
          {!pr.isDemo && (
            <a
              href={pr.htmlUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                marginLeft: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
                color: 'var(--vsc-info-fg)',
                textDecoration: 'none',
              }}
            >
              <span>GitHub で開く</span>
              <IconExternal size={12} />
            </a>
          )}
        </div>

        <h1 className="dc-overview-title">{pr.title}</h1>

        <div className="dc-overview-meta">
          <strong>{pr.author.login}</strong>
          <span className="dc-branch-badge">
            <IconBranch size={11} /> {pr.baseRef} ← {pr.headRef}
          </span>
          <span className="tabular-nums">
            <span className="dc-stat-add">+{pr.additions}</span>{' '}
            <span className="dc-stat-del">-{pr.deletions}</span>
          </span>
          <span className="tabular-nums">{pr.files.length} files</span>
          {firstSourceFile && (
            <button
              type="button"
              className="dc-btn-primary"
              style={{ marginLeft: 'auto' }}
              onClick={() => onOpenFile(firstSourceFile)}
            >
              <span>差分を読み始める</span>
              <IconArrowRight size={14} />
            </button>
          )}
        </div>

      </header>

      {stackInfo && (
        <section className="dc-stack-box" aria-label="Stacked PRs">
          <div className="dc-stack-head">
            <div className="dc-stack-head-left">
              <span className="dc-stack-title tabular-nums">
                Stack {stackInfo.currentIndex + 1}/{stackInfo.total}
              </span>
              <span className="dc-stack-base">
                <IconBranch size={11} />
                <span>base: {stackInfo.baseBranch}</span>
              </span>
            </div>
            {onSelectPr && (
              <div className="dc-stack-nav-actions">
                <button
                  type="button"
                  className="dc-btn-secondary dc-stack-nav-btn"
                  disabled={!stackInfo.prevPr}
                  aria-label="下位の親 PR へ移動"
                  title="下位の親 PR へ移動 (Shift+K)"
                  onClick={() => {
                    if (stackInfo.prevPr) {
                      onSelectPr(stackInfo.prevPr.owner, stackInfo.prevPr.repo, stackInfo.prevPr.number);
                    }
                  }}
                >
                  ↑ 前
                </button>
                <button
                  type="button"
                  className="dc-btn-secondary dc-stack-nav-btn"
                  disabled={!stackInfo.nextPr}
                  aria-label="上位の子 PR へ移動"
                  title="上位の子 PR へ移動 (Shift+J)"
                  onClick={() => {
                    if (stackInfo.nextPr) {
                      onSelectPr(stackInfo.nextPr.owner, stackInfo.nextPr.repo, stackInfo.nextPr.number);
                    }
                  }}
                >
                  ↓ 次
                </button>
              </div>
            )}
          </div>
          <ol className="dc-stack-list" aria-label="スタック内の Pull Request 一覧">
            {stackInfo.items.map((item, idx) => {
              const hasNext = idx < stackInfo.items.length - 1;
              const statusText =
                item.pr.state === 'merged'
                  ? 'Merged'
                  : item.pr.state === 'closed'
                    ? 'Closed'
                    : item.pr.draft
                      ? 'Draft'
                      : 'Open';
              const statusTone =
                item.pr.state === 'merged'
                  ? 'is-ok'
                  : item.pr.state === 'closed'
                    ? 'is-fail'
                    : item.pr.draft
                      ? 'is-draft'
                      : 'is-open';
              const rowBody = (
                <>
                  <span className="dc-stack-item-main">
                    <span className="dc-stack-item-num tabular-nums">#{item.pr.number}</span>
                    <span className="dc-stack-item-title">{item.pr.title}</span>
                  </span>
                  <span className={`dc-stack-status ${statusTone}`}>{statusText}</span>
                </>
              );
              return (
                <li
                  key={`${item.pr.owner}/${item.pr.repo}#${item.pr.number}`}
                  className="dc-stack-item"
                >
                  <div className="dc-stack-rail" aria-hidden="true">
                    <span className={`dc-stack-node ${item.isCurrent ? 'is-current' : ''}`} />
                    {hasNext && <span className="dc-stack-line" />}
                  </div>
                  {item.isCurrent || !onSelectPr ? (
                    <div
                      className={`dc-stack-row ${item.isCurrent ? 'is-current' : ''}`}
                      aria-current={item.isCurrent ? 'page' : undefined}
                    >
                      {rowBody}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="dc-stack-row is-clickable"
                      onClick={() => onSelectPr(item.pr.owner, item.pr.repo, item.pr.number)}
                    >
                      {rowBody}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {pr.state === 'open' && (onOpenReviewModal || onOpenMergeModal || onUpdatePrState || onToggleDraft) && (
        <section className="dc-merge-box" aria-label="マージステータス">
          <div className="dc-merge-row">
            <span className={`dc-merge-status-item ${reviewLabel.tone}`}>
              {reviewLabel.tone === 'is-ok' ? (
                <IconCheck size={13} />
              ) : reviewLabel.tone === 'is-muted' ? (
                <IconCircle size={12} />
              ) : (
                <IconWarning size={13} />
              )}
              <span>{reviewLabel.text}</span>
            </span>
            <div className="dc-merge-row-actions">
              {!pr.draft &&
                onToggleDraft &&
                (isDraftConfirming ? (
                  <>
                    <span className="dc-close-confirm-label">Draft に戻しますか？</span>
                    <button
                      type="button"
                      className="dc-btn-secondary dc-merge-row-btn"
                      disabled={isUpdatingState}
                      onClick={() => void handleChangeDraft(true)}
                    >
                      {isUpdatingState ? '処理中...' : 'Draft に変換'}
                    </button>
                    <button
                      type="button"
                      className="dc-btn-secondary dc-merge-row-btn"
                      disabled={isUpdatingState}
                      onClick={() => setConfirmingDraftKey(null)}
                    >
                      キャンセル
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="dc-btn-subtle dc-merge-row-btn"
                    disabled={isUpdatingState}
                    onClick={() => {
                      setStateErrorEntry(null);
                      setConfirmingCloseKey(null);
                      setConfirmingDraftKey(prIdentity);
                    }}
                  >
                    Convert to draft
                  </button>
                ))}
              {onOpenReviewModal && (
                <button
                  type="button"
                  className="dc-btn-secondary dc-merge-row-btn"
                  disabled={isUpdatingState}
                  onClick={onOpenReviewModal}
                >
                  レビュー / Approve
                </button>
              )}
            </div>
          </div>

          {checksLabel && (
            <div className="dc-merge-row">
              <span className={`dc-merge-status-item ${checksLabel.tone}`}>
                {checksLabel.tone === 'is-ok' ? <IconCheck size={13} /> : <IconWarning size={13} />}
                <span>{checksLabel.text}</span>
              </span>
            </div>
          )}

          <div className="dc-merge-row">
            <span className={`dc-merge-status-item ${conflictLabel.tone}`}>
              {conflictLabel.tone === 'is-ok' ? (
                <IconCheck size={13} />
              ) : conflictLabel.tone === 'is-muted' ? (
                <IconCircle size={12} />
              ) : (
                <IconWarning size={13} />
              )}
              <span>{conflictLabel.text}</span>
            </span>
            <div className="dc-merge-row-actions">
              {onUpdatePrState &&
                (isCloseConfirming ? (
                  <>
                    <span className="dc-close-confirm-label">PR を閉じますか？</span>
                    <button
                      type="button"
                      className="dc-btn-secondary dc-btn-danger dc-merge-row-btn"
                      disabled={isUpdatingState}
                      onClick={() => void handleChangePrState('closed')}
                    >
                      {isUpdatingState ? '処理中...' : 'クローズする'}
                    </button>
                    <button
                      type="button"
                      className="dc-btn-secondary dc-merge-row-btn"
                      disabled={isUpdatingState}
                      onClick={() => setConfirmingCloseKey(null)}
                    >
                      キャンセル
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="dc-btn-secondary dc-btn-close-outline dc-merge-row-btn"
                    disabled={isUpdatingState}
                    onClick={() => {
                      setStateErrorEntry(null);
                      setConfirmingDraftKey(null);
                      setConfirmingCloseKey(prIdentity);
                    }}
                  >
                    Close
                  </button>
                ))}
              {pr.draft && onToggleDraft ? (
                <button
                  type="button"
                  className="dc-btn-primary dc-merge-row-btn"
                  disabled={isUpdatingState}
                  onClick={() => void handleChangeDraft(false)}
                >
                  {isUpdatingState ? '処理中...' : 'Ready for review'}
                </button>
              ) : (
                onOpenMergeModal && (
                  <button
                    type="button"
                    className="dc-btn-secondary dc-btn-merge-outline dc-merge-row-btn"
                    disabled={mergeDisabled || isUpdatingState}
                    title={
                      pr.draft
                        ? 'Draft PR はマージできません'
                        : hasConflict
                          ? 'コンフリクトを解消してからマージしてください'
                          : 'マージ確認ダイアログを開く'
                    }
                    onClick={onOpenMergeModal}
                  >
                    Merge
                  </button>
                )
              )}
            </div>
          </div>

          {stateError && (
            <div className="dc-merge-row">
              <div className="dc-error-banner" role="alert" style={{ width: '100%' }}>
                {stateError}
              </div>
            </div>
          )}
        </section>
      )}

      {pr.state === 'closed' && (
        <section className="dc-merge-box is-closed" aria-label="マージステータス">
          <div className="dc-merge-row">
            <span className="dc-merge-status-item is-fail">
              <IconWarning size={13} />
              <span>Closed</span>
            </span>
            {onUpdatePrState && (
              <button
                type="button"
                className="dc-btn-secondary dc-merge-row-btn"
                disabled={isUpdatingState}
                onClick={() => void handleChangePrState('open')}
              >
                {isUpdatingState ? '処理中...' : 'Reopen'}
              </button>
            )}
          </div>
          {stateError && (
            <div className="dc-merge-row">
              <div className="dc-error-banner" role="alert" style={{ width: '100%' }}>
                {stateError}
              </div>
            </div>
          )}
        </section>
      )}

      {pr.state === 'merged' && (
        <section className="dc-merge-box is-merged" aria-label="マージステータス">
          <span className="dc-merge-status-item is-ok">
            <IconCheck size={13} />
            <span>Merged</span>
          </span>
        </section>
      )}

      <section className="dc-overview-section">
        <h3>説明</h3>
        <div className="dc-body-text">
          {pr.body ? <MarkdownView content={pr.body} /> : '説明はありません。'}
        </div>
      </section>

      {pr.checkRuns.length > 0 && (
        <section className="dc-overview-section">
          <h3>CI チェック</h3>
          <div className="dc-check-list">
            {pr.checkRuns.map((check) => {
              const ok = check.conclusion === 'success';
              const fail = check.conclusion === 'failure' || check.conclusion === 'timed_out';
              return (
                <div key={check.id} className="dc-check-row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        color: ok
                          ? 'var(--vsc-git-added)'
                          : fail
                            ? 'var(--vsc-error-fg)'
                            : 'var(--vsc-warning-fg)',
                        display: 'inline-flex',
                      }}
                    >
                      {ok ? <IconCheck size={14} /> : <IconWarning size={14} />}
                    </span>
                    <span>{check.name}</span>
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--vsc-description-fg)' }}>
                    {check.status === 'completed' ? check.conclusion ?? 'done' : check.status}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {pr.commits.length > 0 && (() => {
        const canCollapse = pr.commits.length > COMMIT_COLLAPSE_THRESHOLD;
        const hiddenStart = HEAD_VISIBLE_COMMITS;
        const hiddenEnd = pr.commits.length - TAIL_VISIBLE_COMMITS;
        const hiddenCommits = canCollapse ? pr.commits.slice(hiddenStart, hiddenEnd) : [];
        const activeInHidden =
          canCollapse &&
          activeCommitSha !== null &&
          hiddenCommits.some((c) => c.sha === activeCommitSha);
        const isExpanded = !canCollapse || expandedPrKey === prIdentity || activeInHidden;

        const renderCommitItem = (c: CommitItem, idx: number, hasNext: boolean) => {
          const selected = activeCommitSha === c.sha;
          const isHead = pr.headSha ? c.sha === pr.headSha : idx === pr.commits.length - 1;
          const dateLabel = formatCommitDate(c.date);
          const fullDateLabel = c.date ? new Date(c.date).toLocaleString('ja-JP') : '';
          const content = (
            <>
              <span className="dc-commit-main">
                <span className="dc-commit-msg">{c.message}</span>
                <span className="dc-commit-submeta">
                  <span>{c.authorName}</span>
                  {dateLabel && (
                    <time className="tabular-nums" dateTime={c.date} title={fullDateLabel}>
                      {dateLabel}
                    </time>
                  )}
                </span>
              </span>
              <span className="dc-commit-meta-right">
                {isHead && (
                  <span className="dc-commit-head-badge">
                    HEAD<span className="dc-sr-only">（最新コミット）</span>
                  </span>
                )}
                <span className="tabular-nums dc-commit-sha">{c.sha.slice(0, 7)}</span>
              </span>
            </>
          );

          return (
            <li key={c.sha} className="dc-commit-timeline-item">
              <div className="dc-commit-rail" aria-hidden="true">
                <span className={`dc-commit-node ${isHead ? 'is-head' : ''} ${selected ? 'is-active' : ''}`} />
                {hasNext && (
                  <span className="dc-commit-connector">
                    <span className="dc-commit-line" />
                    <svg width="10" height="6" viewBox="0 0 10 6" className="dc-commit-arrow">
                      <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
              </div>
              {onSelectCommit ? (
                <button
                  type="button"
                  aria-pressed={selected}
                  className={`dc-commit-row is-clickable ${selected ? 'is-active' : ''}`}
                  onClick={() => onSelectCommit(c)}
                  title="クリックしてこのコミットの差分を表示"
                >
                  {content}
                </button>
              ) : (
                <div className="dc-commit-row">{content}</div>
              )}
            </li>
          );
        };

        return (
          <section className="dc-overview-section">
            <div className="dc-commit-section-head">
              <h3>コミット ({pr.commits.length})</h3>
              {canCollapse && isExpanded && !activeInHidden && (
                <button
                  type="button"
                  className="dc-commit-collapse-link"
                  onClick={() => setExpandedPrKey(null)}
                >
                  折りたたむ
                </button>
              )}
            </div>
            <ol className="dc-commit-timeline" aria-label="コミット履歴">
              {isExpanded ? (
                pr.commits.map((c, idx) => renderCommitItem(c, idx, idx < pr.commits.length - 1))
              ) : (
                <>
                  {pr.commits.slice(0, hiddenStart).map((c, idx) => renderCommitItem(c, idx, true))}
                  <li className="dc-commit-timeline-item is-collapsed">
                    <div className="dc-commit-rail is-ellipsis" aria-hidden="true">
                      <span className="dc-commit-dashed-line" />
                    </div>
                    <button
                      type="button"
                      className="dc-commit-expand-btn"
                      onClick={() => setExpandedPrKey(prIdentity)}
                    >
                      他 {hiddenCommits.length} 件のコミットを表示
                    </button>
                  </li>
                  {pr.commits
                    .slice(hiddenEnd)
                    .map((c, offset) =>
                      renderCommitItem(c, hiddenEnd + offset, hiddenEnd + offset < pr.commits.length - 1),
                    )}
                </>
              )}
            </ol>
          </section>
        );
      })()}

      <section className="dc-overview-section">
        <h3>会話 ({pr.issueComments.length})</h3>
        {pr.issueComments.length > 0 && (
          <div className="dc-comment-list">
            {pr.issueComments.map((c) => (
              <div key={c.id} className="dc-comment-card">
                <div className="dc-comment-meta">
                  <strong>{c.user.login}</strong>
                  <span>{new Date(c.createdAt).toLocaleString('ja-JP')}</span>
                </div>
                <div className="dc-comment-body">
                  <MarkdownView content={c.body} compact />
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmitComment} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {commentError && (
            <div className="dc-error-banner" role="alert">
              {commentError}
            </div>
          )}
          <textarea
            className="dc-textarea"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="PR 全体にコメントを追加..."
            aria-label="PR 全体コメント"
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="dc-btn-secondary"
              disabled={!commentBody.trim() || sending}
            >
              {sending ? '送信中...' : 'コメントを投稿'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
