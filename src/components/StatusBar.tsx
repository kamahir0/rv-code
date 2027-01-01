import type { AuthSession, DiffMode, PrDetail } from '../types/github';
import { languageDisplayLabel } from '../lib/langMap';
import { IconBranch, IconTheme } from './Icons';

interface StatusBarProps {
  session: AuthSession | null;
  activePr: PrDetail | null;
  isViewingDiff: boolean;
  isSingleSideFile?: boolean;
  activeLang: string | null;
  diffMode: DiffMode;
  viewedCount: number;
  totalFiles: number;
  activeThemeName: string;
  isOffline: boolean;
  onOpenThemePicker: () => void;
  onToggleDiffMode: () => void;
}

export function StatusBar({
  session,
  activePr,
  isViewingDiff,
  isSingleSideFile = false,
  activeLang,
  diffMode,
  viewedCount,
  totalFiles,
  activeThemeName,
  isOffline,
  onOpenThemePicker,
  onToggleDiffMode,
}: StatusBarProps) {
  const modeLabel = session
    ? session.mode === 'demo'
      ? 'デモモード'
      : session.user.login
    : '未ログイン';

  return (
    <footer className="dc-statusbar" aria-label="ステータスバー">
      <div className="dc-statusbar-left">
        <span className="dc-status-item">{isOffline ? 'オフラインキャッシュ' : modeLabel}</span>
        {activePr && (
          <span className="dc-status-item" title={`${activePr.baseRef} ← ${activePr.headRef}`}>
            <IconBranch size={12} />
            <span>
              {activePr.baseRef} ← {activePr.headRef}
            </span>
          </span>
        )}
        {activePr && totalFiles > 0 && (
          <span className="dc-status-item tabular-nums">
            {viewedCount}/{totalFiles} 確認済み
          </span>
        )}
      </div>

      <div className="dc-statusbar-right">
        {activePr && isViewingDiff && !isSingleSideFile && (
          <button
            type="button"
            className="dc-status-item"
            onClick={onToggleDiffMode}
            title="差分モードを切替 (s)"
          >
            {diffMode === 'split' ? 'Split' : 'Unified'}
          </button>
        )}
        {isViewingDiff && activeLang && (
          <span className="dc-status-item">{languageDisplayLabel(activeLang)}</span>
        )}
        <button
          type="button"
          className="dc-status-item"
          onClick={onOpenThemePicker}
          title="VS Code テーマ切替 (t)"
        >
          <IconTheme size={12} />
          <span>{activeThemeName}</span>
        </button>
      </div>
    </footer>
  );
}
