import { Fragment, useState } from 'react';
import type { AiDiffDigest, PrDetail } from '../types/github';
import { IconArrowRight, IconBranch, IconCheck, IconExternal, IconWarning } from './Icons';

interface PrOverviewProps {
  pr: PrDetail;
  digest: AiDiffDigest;
  onOpenFile: (filename: string) => void;
  onAddIssueComment: (body: string) => Promise<void>;
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={i} className="dc-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function renderSafeMarkdown(markdown: string) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const nodes: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (key: string) => {
    if (bullets.length === 0) return;
    nodes.push(
      <ul key={key} className="dc-md-list">
        {bullets.map((item, idx) => (
          <li key={idx}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (/^[-*]\s+/.test(trimmed)) {
      bullets.push(trimmed.replace(/^[-*]\s+/, ''));
      return;
    }
    flushBullets(`ul-${idx}`);
    if (!trimmed) return;
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      nodes.push(
        <h4 key={`h-${idx}`} className="dc-md-heading">
          {renderInlineMarkdown(hMatch[2])}
        </h4>,
      );
      return;
    }
    nodes.push(
      <p key={`p-${idx}`} className="dc-md-p">
        {renderInlineMarkdown(trimmed)}
      </p>,
    );
  });
  flushBullets('ul-end');
  return nodes;
}

export function PrOverview({ pr, digest, onOpenFile, onAddIssueComment }: PrOverviewProps) {
  const [commentBody, setCommentBody] = useState('');
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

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

  const firstSourceFile = pr.files[0]?.filename;

  return (
    <div className="dc-overview">
      <header className="dc-overview-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="dc-risk-pill" style={{ textTransform: 'uppercase' }}>
            {pr.draft ? 'Draft' : pr.state}
          </span>
          <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--vsc-description-fg)' }}>
            {pr.owner}/{pr.repo}#{pr.number}
          </span>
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

      <section className="dc-overview-section">
        <h3>AI レビュー要約（ローカル差分解析）</h3>
        <div className="dc-digest-bar">
          <div className="dc-digest-cell">
            <strong>{digest.sourceCount}</strong>
            <span>ソースコード</span>
          </div>
          <div className="dc-digest-cell">
            <strong>{digest.testCount}</strong>
            <span>テスト</span>
          </div>
          <div className="dc-digest-cell">
            <strong>{digest.configCount}</strong>
            <span>設定・依存</span>
          </div>
          <div className="dc-digest-cell">
            <strong>{digest.generatedCount}</strong>
            <span>生成物/ロック</span>
          </div>
          <div className="dc-digest-cell">
            <strong style={{ color: digest.flaggedFileCount > 0 ? 'var(--vsc-warning-fg)' : undefined }}>
              {digest.flaggedFileCount}
            </strong>
            <span>要注意ファイル</span>
          </div>
        </div>

        {digest.topFlags.length > 0 && (
          <div className="dc-flag-list">
            {digest.topFlags.slice(0, 8).map((entry, idx) => (
              <button
                key={`${entry.filename}-${entry.flag.kind}-${idx}`}
                type="button"
                className="dc-flag-btn"
                onClick={() => onOpenFile(entry.filename)}
              >
                <span className="dc-flag-main">
                  <span className={`dc-risk-pill is-${entry.flag.severity}`}>
                    <IconWarning size={12} />
                    <span>{entry.flag.label}</span>
                  </span>
                  <span className="dc-flag-file">{entry.filename}</span>
                  <span className="dc-flag-detail">{entry.flag.detail}</span>
                </span>
                <IconArrowRight size={14} />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="dc-overview-section">
        <h3>説明</h3>
        <div className="dc-body-text">
          {pr.body ? renderSafeMarkdown(pr.body) : '説明はありません。'}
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

      {pr.commits.length > 0 && (
        <section className="dc-overview-section">
          <h3>コミット ({pr.commits.length})</h3>
          <div className="dc-commit-list">
            {pr.commits.map((c) => (
              <div key={c.sha} className="dc-commit-row">
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {c.message}
                </span>
                <span
                  className="tabular-nums"
                  style={{ fontFamily: 'var(--dc-font-mono)', fontSize: 11.5, color: 'var(--vsc-description-fg)', flexShrink: 0 }}
                >
                  {c.sha.slice(0, 7)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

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
                <div className="dc-comment-body">{c.body}</div>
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
