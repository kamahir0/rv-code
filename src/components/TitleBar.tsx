import type { DiffMode, PrDetail } from '../types/github';
import {
  IconDiffLogo,
  IconSidebar,
  IconSplit,
  IconTheme,
  IconUnified,
} from './Icons';

interface TitleBarProps {
  isSignedIn: boolean;
  activePr: PrDetail | null;
  isViewingDiff: boolean;
  isSingleSideFile?: boolean;
  diffMode: DiffMode;
  activeThemeName: string;
  draftCount: number;
  sidebarOpen: boolean;
  isPhone: boolean;
  onToggleSidebar: () => void;
  onOpenPrSwitcher: () => void;
  onChangeDiffMode: (mode: DiffMode) => void;
  onOpenThemePicker: () => void;
  onOpenReviewModal: () => void;
}

export function TitleBar({
  isSignedIn,
  activePr,
  isViewingDiff,
  isSingleSideFile = false,
  diffMode,
  activeThemeName,
  draftCount,
  sidebarOpen,
  isPhone,
  onToggleSidebar,
  onOpenPrSwitcher,
  onChangeDiffMode,
  onOpenThemePicker,
  onOpenReviewModal,
}: TitleBarProps) {
  return (
    <header className="dc-titlebar">
      <div className="dc-titlebar-left">
        {isSignedIn && (
          <button
            type="button"
            className="dc-icon-btn"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'サイドバーを閉じる' : 'サイドバーを開く'}
            aria-expanded={sidebarOpen}
            title="サイドバー開閉 (Ctrl+B)"
          >
            <IconSidebar size={16} />
          </button>
        )}
        <span className="dc-brand">
          <IconDiffLogo size={18} />
          <span className={isPhone && activePr ? 'dc-sr-only' : ''}>RVCode</span>
        </span>
      </div>

      <div className="dc-titlebar-center">
        {activePr && (
          <button
            type="button"
            className="dc-pr-breadcrumb"
            onClick={onOpenPrSwitcher}
            title={`${activePr.owner}/${activePr.repo}#${activePr.number} ${activePr.title}`}
          >
            <span className="dc-pr-breadcrumb-ref tabular-nums">
              {isPhone
                ? `#${activePr.number}`
                : `${activePr.owner}/${activePr.repo}#${activePr.number}`}
            </span>
            <span className="dc-pr-breadcrumb-title">{activePr.title}</span>
          </button>
        )}
      </div>

      <div className="dc-titlebar-right">
        {activePr && isViewingDiff && !isSingleSideFile && (
          <div className="dc-segmented dc-hide-phone" role="group" aria-label="差分表示モード">
            <button
              type="button"
              className={`dc-segmented-btn ${diffMode === 'split' ? 'is-active' : ''}`}
              onClick={() => onChangeDiffMode('split')}
              aria-pressed={diffMode === 'split'}
              title="左右比較 (s)"
            >
              <IconSplit size={13} />
              <span>Split</span>
            </button>
            <button
              type="button"
              className={`dc-segmented-btn ${diffMode === 'unified' ? 'is-active' : ''}`}
              onClick={() => onChangeDiffMode('unified')}
              aria-pressed={diffMode === 'unified'}
              title="統合表示 (s)"
            >
              <IconUnified size={13} />
              <span>Unified</span>
            </button>
          </div>
        )}

        <button
          type="button"
          className="dc-icon-btn dc-hide-phone"
          onClick={onOpenThemePicker}
          aria-label={`テーマ変更: ${activeThemeName}`}
          title="テーマ切替 (t)"
        >
          <IconTheme size={15} />
          <span>{activeThemeName}</span>
        </button>

        {activePr && (
          <button
            type="button"
            className={draftCount > 0 || isViewingDiff ? 'dc-btn-primary' : 'dc-btn-secondary'}
            onClick={onOpenReviewModal}
            aria-label={`レビューを送信（下書き ${draftCount} 件）`}
          >
            <span>{isPhone ? '送信' : 'レビュー送信'}</span>
            {draftCount > 0 && <span className="dc-draft-pill tabular-nums">{draftCount}</span>}
          </button>
        )}
      </div>
    </header>
  );
}
