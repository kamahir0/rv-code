import type { PendingDraftComment, ReviewComment } from '../types/github';
import { IconClose } from './Icons';

interface CommentsSidebarProps {
  hasActivePr: boolean;
  reviewComments: ReviewComment[];
  drafts: PendingDraftComment[];
  isDrawer: boolean;
  onJumpToLocation: (path: string, line: number, side: 'LEFT' | 'RIGHT') => void;
  onDeleteDraft: (id: string) => void;
  onOpenReviewModal: () => void;
  onOpenPrList: () => void;
  onCloseDrawer: () => void;
}

export function CommentsSidebar({
  hasActivePr,
  reviewComments,
  drafts,
  isDrawer,
  onJumpToLocation,
  onDeleteDraft,
  onOpenReviewModal,
  onOpenPrList,
  onCloseDrawer,
}: CommentsSidebarProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="dc-sidebar-header">
        <span className="dc-sidebar-title">Review Comments</span>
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

      {!hasActivePr ? (
        <div className="dc-empty-state" style={{ paddingTop: 40 }}>
          <span>PR を選択するとレビューコメントが表示されます。</span>
          <button type="button" className="dc-btn-secondary" onClick={onOpenPrList}>
            PR 一覧を開く
          </button>
        </div>
      ) : (
        <div className="dc-sidebar-scroll">
        <section className="dc-settings-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="dc-sidebar-title">下書き ({drafts.length})</span>
            {drafts.length > 0 && (
              <button
                type="button"
                className="dc-btn-primary"
                style={{ minHeight: 26, padding: '0 8px', fontSize: 11 }}
                onClick={onOpenReviewModal}
              >
                送信へ
              </button>
            )}
          </div>

          {drafts.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: 'var(--vsc-description-fg)' }}>
              差分行の行番号（または + ボタン）をタップしてコメントを下書きできます。
            </p>
          ) : (
            drafts.map((d) => (
              <div
                key={d.id}
                style={{
                  padding: 9,
                  borderRadius: 4,
                  border: '1px solid var(--vsc-widget-border)',
                  background: 'var(--vsc-editor-bg)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    style={{
                      fontFamily: 'var(--dc-font-mono)',
                      fontSize: 11,
                      color: 'var(--vsc-info-fg)',
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    onClick={() => onJumpToLocation(d.path, d.line, d.side)}
                  >
                    {d.path}:{d.line} ({d.side})
                  </button>
                  <button
                    type="button"
                    className="dc-tab-close"
                    onClick={() => onDeleteDraft(d.id)}
                    aria-label="下書きを削除"
                  >
                    <IconClose size={12} />
                  </button>
                </div>
                <div style={{ fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {d.body}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="dc-settings-section">
          <span className="dc-sidebar-title">既存スレッド ({reviewComments.length})</span>
          {reviewComments.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: 'var(--vsc-description-fg)' }}>
              既存のインラインコメントはありません。
            </p>
          ) : (
            reviewComments.map((c) => (
              <button
                key={c.id}
                type="button"
                className="dc-pr-item"
                style={{ borderRadius: 4, border: '1px solid var(--vsc-sidebar-border)' }}
                onClick={() => onJumpToLocation(c.path, c.line, c.side)}
              >
                <div className="dc-pr-item-top">
                  <strong>{c.user.login}</strong>
                  <span style={{ fontFamily: 'var(--dc-font-mono)' }}>
                    L{c.line} ({c.side})
                  </span>
                </div>
                <div style={{ fontFamily: 'var(--dc-font-mono)', fontSize: 11, color: 'var(--vsc-description-fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {c.path}
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--vsc-editor-fg)' }}>
                  {c.body}
                </div>
              </button>
            ))
          )}
        </section>
        </div>
      )}
    </div>
  );
}
