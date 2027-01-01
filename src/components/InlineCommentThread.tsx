import type { PendingDraftComment, ReviewComment } from '../types/github';
import { MarkdownView } from './MarkdownView';
import { IconClose } from './Icons';

interface InlineCommentThreadProps {
  existing: ReviewComment[];
  drafts: PendingDraftComment[];
  lineCode: string;
  composerOpen: boolean;
  draftText: string;
  onChangeDraftText: (next: string) => void;
  onSaveDraft: (body: string) => void;
  onDeleteDraft: (id: string) => void;
  onCancelComposer: () => void;
}

export function InlineCommentThread({
  existing,
  drafts,
  lineCode,
  composerOpen,
  draftText,
  onChangeDraftText,
  onSaveDraft,
  onDeleteDraft,
  onCancelComposer,
}: InlineCommentThreadProps) {
  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draftText.trim()) return;
    onSaveDraft(draftText.trim());
  }

  function insertSuggestion() {
    const snippet = `\`\`\`suggestion\n${lineCode}\n\`\`\``;
    onChangeDraftText(draftText ? `${draftText}\n${snippet}` : snippet);
  }

  if (existing.length === 0 && drafts.length === 0 && !composerOpen) return null;

  return (
    <div className="dc-inline-thread">
      {existing.map((c) => (
        <div key={c.id} className="dc-inline-comment">
          <div className="dc-comment-meta">
            <strong>{c.user.login}</strong>
            <span className="tabular-nums" style={{ fontFamily: 'var(--dc-font-mono)' }}>
              L{c.line} ({c.side})
            </span>
            <span>{new Date(c.createdAt).toLocaleString('ja-JP')}</span>
          </div>
          <div className="dc-comment-body">
            <MarkdownView content={c.body} compact />
          </div>
        </div>
      ))}

      {drafts.map((d) => (
        <div key={d.id} className="dc-inline-comment">
          <div className="dc-comment-meta">
            <span className="dc-pending-badge">下書き</span>
            <span className="tabular-nums" style={{ fontFamily: 'var(--dc-font-mono)' }}>
              L{d.line} ({d.side})
            </span>
            <span>ローカル保存</span>
            <button
              type="button"
              className="dc-tab-close"
              style={{ marginLeft: 'auto' }}
              onClick={() => onDeleteDraft(d.id)}
              aria-label="下書きを削除"
            >
              <IconClose size={12} />
            </button>
          </div>
          <div className="dc-comment-body">
            <MarkdownView content={d.body} compact />
          </div>
        </div>
      ))}

      {composerOpen && (
        <form className="dc-composer" onSubmit={handleSave}>
          <textarea
            className="dc-textarea"
            value={draftText}
            onChange={(e) => onChangeDraftText(e.target.value)}
            placeholder="この行へのレビューコメントを下書き..."
            aria-label="インラインコメント入力"
            autoFocus
          />
          <div className="dc-composer-actions">
            <button type="button" className="dc-btn-secondary" onClick={insertSuggestion}>
              Suggestion を挿入
            </button>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="dc-btn-secondary" onClick={onCancelComposer}>
                キャンセル
              </button>
              <button type="submit" className="dc-btn-primary" disabled={!draftText.trim()}>
                下書きに追加
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
