import { useEffect, useState } from 'react';
import type { MergeMethod, PrDetail } from '../types/github';
import { IconClose, IconWarning } from './Icons';

interface MergePrModalProps {
  open: boolean;
  pr: PrDetail;
  isDemo: boolean;
  onClose: () => void;
  onMerge: (params: {
    mergeMethod: MergeMethod;
    commitTitle?: string;
  }) => Promise<void>;
}

const MERGE_OPTIONS: Array<{ id: MergeMethod; label: string; desc: string }> = [
  { id: 'squash', label: 'Squash and merge', desc: '全コミットを 1 つにまとめてマージ' },
  { id: 'merge', label: 'Create a merge commit', desc: 'コミット履歴をそのまま保持してマージ' },
  { id: 'rebase', label: 'Rebase and merge', desc: '各コミットをベースへ線形に追加' },
];

export function MergePrModal({
  open,
  pr,
  isDemo,
  onClose,
  onMerge,
}: MergePrModalProps) {
  const [mergeMethod, setMergeMethod] = useState<MergeMethod>('squash');
  const [commitTitle, setCommitTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCommitTitle(`${pr.title} (#${pr.number})`);
  }, [open, pr.number, pr.title]);

  if (!open) return null;

  const hasFailingChecks = pr.checkRuns.some(
    (c) => c.conclusion === 'failure' || c.conclusion === 'timed_out',
  );
  const hasConflict = pr.mergeableState === 'dirty';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || pr.draft || hasConflict || pr.state !== 'open') return;
    setSubmitting(true);
    setError(null);
    try {
      await onMerge({
        mergeMethod,
        commitTitle: mergeMethod === 'rebase' ? undefined : commitTitle.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'マージに失敗しました。');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="dc-modal-backdrop is-centered"
      role="dialog"
      aria-modal="true"
      aria-label="Pull Request をマージ"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="dc-modal" onSubmit={handleSubmit}>
        <div className="dc-modal-header">
          <h2>マージの確認 — {pr.owner}/{pr.repo}#{pr.number}</h2>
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
              {error}
            </div>
          )}

          <div className="dc-merge-target">
            <span>
              <strong>{pr.baseRef}</strong> ← <strong>{pr.headRef}</strong>
            </span>
            <span className="tabular-nums dc-merge-sha" title={pr.headSha}>
              HEAD: {pr.headSha ? pr.headSha.slice(0, 7) : 'unknown'}
            </span>
          </div>

          {hasConflict && (
            <div className="dc-merge-warning" role="note">
              <IconWarning size={14} />
              <span>コンフリクトが検出されています。GitHub 上で解消してからマージしてください。</span>
            </div>
          )}
          {hasFailingChecks && (
            <div className="dc-merge-warning" role="note">
              <IconWarning size={14} />
              <span>失敗している CI チェックがあります。内容を確認のうえ続行してください。</span>
            </div>
          )}

          <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <legend style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>マージ方式</legend>
            {MERGE_OPTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`dc-merge-option ${mergeMethod === opt.id ? 'is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="merge-method"
                  checked={mergeMethod === opt.id}
                  onChange={() => setMergeMethod(opt.id)}
                />
                <span style={{ display: 'flex', flexDirection: 'column' }}>
                  <strong style={{ fontSize: 12.5 }}>{opt.label}</strong>
                  <span style={{ fontSize: 11, opacity: 0.8 }}>{opt.desc}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {mergeMethod !== 'rebase' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>コミットタイトル</span>
              <input
                type="text"
                className="dc-input"
                value={commitTitle}
                onChange={(e) => setCommitTitle(e.target.value)}
                aria-label="コミットタイトル"
              />
            </label>
          )}
        </div>

        <div className="dc-modal-footer">
          {isDemo && (
            <span style={{ fontSize: 11.5, color: 'var(--vsc-description-fg)', marginRight: 'auto' }}>
              デモモードのためローカル状態をマージ済みに更新します
            </span>
          )}
          <button type="button" className="dc-btn-secondary" onClick={onClose}>
            キャンセル
          </button>
          <button
            type="submit"
            className="dc-btn-primary dc-btn-merge"
            disabled={submitting || pr.draft || hasConflict || pr.state !== 'open'}
          >
            {submitting ? 'マージ中...' : 'マージを確定'}
          </button>
        </div>
      </form>
    </div>
  );
}
