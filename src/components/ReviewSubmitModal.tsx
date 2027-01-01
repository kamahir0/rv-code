import { useState } from 'react';
import type { PendingDraftComment, ReviewEvent } from '../types/github';
import { IconClose } from './Icons';

interface ReviewSubmitModalProps {
  open: boolean;
  prLabel: string;
  drafts: PendingDraftComment[];
  isDemo: boolean;
  onClose: () => void;
  onDeleteDraft: (id: string) => void;
  onSubmit: (event: ReviewEvent, body: string) => Promise<void>;
}

export function ReviewSubmitModal({
  open,
  prLabel,
  drafts,
  isDemo,
  onClose,
  onDeleteDraft,
  onSubmit,
}: ReviewSubmitModalProps) {
  const [event, setEvent] = useState<ReviewEvent>('COMMENT');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  // GitHub API は APPROVE 以外で本文・下書きともに空の送信を 422 で拒否するため事前に防ぐ。
  // 経緯: polish-ux-and-interactions / テスト: prevents empty comment or request changes review submission
  const requiresComment = event !== 'APPROVE' && !body.trim() && drafts.length === 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (requiresComment) return;
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(event, body.trim());
      setBody('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'レビュー送信に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="dc-modal-backdrop is-centered"
      role="dialog"
      aria-modal="true"
      aria-label="レビューを送信"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="dc-modal" onSubmit={handleSubmit}>
        <div className="dc-modal-header">
          <h2>レビューを送信 — {prLabel}</h2>
          <button
            type="button"
            className="dc-icon-btn"
            onClick={onClose}
            aria-label="閉じる"
            style={{ color: 'var(--vsc-quick-fg)' }}
          >
            <IconClose size={16} />
          </button>
        </div>

        <div className="dc-modal-body">
          {error && (
            <div className="dc-error-banner" role="alert">
              <span>{error}</span>
              <span style={{ fontSize: 11.5 }}>下書きはそのまま保持されています。修正または再試行できます。</span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>総評コメント</span>
            <textarea
              className="dc-textarea"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="気になった点や承認理由を記入..."
              aria-label="総評コメント"
            />
          </div>

          <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <legend style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>レビュー判定</legend>
            {[
              { id: 'COMMENT' as const, label: 'Comment', desc: '一般的なフィードバックのみ送信' },
              { id: 'APPROVE' as const, label: 'Approve', desc: '変更を承認' },
              { id: 'REQUEST_CHANGES' as const, label: 'Request changes', desc: 'マージ前に修正を依頼' },
            ].map((opt) => (
              <label
                key={opt.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 4,
                  border: `1px solid ${event === opt.id ? 'var(--vsc-focus-border)' : 'var(--vsc-widget-border)'}`,
                  background: event === opt.id ? 'var(--vsc-list-active-bg)' : 'var(--vsc-editor-bg)',
                  color: event === opt.id ? 'var(--vsc-list-active-fg)' : 'var(--vsc-editor-fg)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="radio"
                  name="review-event"
                  checked={event === opt.id}
                  onChange={() => setEvent(opt.id)}
                />
                <span style={{ display: 'flex', flexDirection: 'column' }}>
                  <strong style={{ fontSize: 12.5 }}>{opt.label}</strong>
                  <span style={{ fontSize: 11, opacity: 0.8 }}>{opt.desc}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              添付されるインライン下書き ({drafts.length})
            </span>
            {drafts.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--vsc-description-fg)' }}>
                インライン下書きはありません。
              </span>
            ) : (
              drafts.map((d) => (
                <div
                  key={d.id}
                  style={{
                    padding: 8,
                    borderRadius: 4,
                    border: '1px solid var(--vsc-sidebar-border)',
                    background: 'var(--vsc-editor-bg)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--dc-font-mono)', fontSize: 11.5, color: 'var(--vsc-info-fg)' }}>
                      {d.path}:{d.line} ({d.side})
                    </span>
                    <button
                      type="button"
                      className="dc-tab-close"
                      onClick={() => onDeleteDraft(d.id)}
                      aria-label="下書きを削除"
                    >
                      <IconClose size={12} />
                    </button>
                  </div>
                  <div style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>{d.body}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="dc-modal-footer">
          {requiresComment ? (
            <span style={{ fontSize: 11.5, color: 'var(--vsc-warning-fg)', marginRight: 'auto' }}>
              {event === 'COMMENT' ? 'Comment' : 'Request changes'} には総評または下書きが 1 件以上必要です
            </span>
          ) : (
            isDemo && (
              <span style={{ fontSize: 11.5, color: 'var(--vsc-description-fg)', marginRight: 'auto' }}>
                デモモードのためローカルに確定します
              </span>
            )
          )}
          <button type="button" className="dc-btn-secondary" onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" className="dc-btn-primary" disabled={submitting || requiresComment}>
            {submitting
              ? '送信中...'
              : isDemo
                ? 'デモレビューを確定'
                : 'レビューを送信'}
          </button>
        </div>
      </form>
    </div>
  );
}
