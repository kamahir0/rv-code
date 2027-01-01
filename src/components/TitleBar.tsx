import type { PrDetail } from '../types/github';
import { IconDiffLogo, IconSidebar, IconTheme } from './Icons';

interface TitleBarProps {
  isSignedIn: boolean;
  activePr: PrDetail | null;
  allViewed?: boolean;
  isOffline: boolean;
  activeThemeName: string;
  draftCount: number;
  sidebarOpen: boolean;
  isPhone: boolean;
  onToggleSidebar: () => void;
  onOpenPrSwitcher: () => void;
  onOpenThemePicker: () => void;
  onOpenReviewModal: () => void;
}

export function TitleBar({
  isSignedIn,
  activePr,
  allViewed = false,
  isOffline,
  activeThemeName,
  draftCount,
  sidebarOpen,
  isPhone,
  onToggleSidebar,
  onOpenPrSwitcher,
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
            <IconSidebar size={15} />
          </button>
        )}
        <span className="dc-brand">
          <IconDiffLogo size={16} />
          <span className={activePr ? 'dc-sr-only' : ''}>RVCode</span>
        </span>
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
        {isOffline && (
          <span className="dc-offline-badge" role="status">
            オフライン
          </span>
        )}

        <button
          type="button"
          className="dc-icon-btn dc-hide-phone"
          onClick={onOpenThemePicker}
          aria-label={`テーマ変更: ${activeThemeName}`}
          title="テーマ切替 (t)"
        >
          <IconTheme size={14} />
          <span>{activeThemeName}</span>
        </button>

        {activePr && (
          <button
            type="button"
            className={draftCount > 0 || allViewed ? 'dc-btn-primary dc-titlebar-cta' : 'dc-btn-secondary dc-titlebar-cta'}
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
