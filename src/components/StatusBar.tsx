import type { AuthSession, DiffMode, PrDetail } from '../types/github';
import { languageDisplayLabel } from '../lib/langMap';
import { IconBranch, IconTheme } from './Icons';

interface StatusBarProps {
  session: AuthSession | null;
  activePr: PrDetail | null;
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
      ? 'Demo Mode'
      : session.user.login
    : 'Not Signed In';

  return (
    <footer className="dc-statusbar" aria-label="ステータスバー">
      <div className="dc-statusbar-left">
        <span className="dc-status-item">{isOffline ? 'Offline Cache' : modeLabel}</span>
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
            {viewedCount}/{totalFiles} viewed
          </span>
        )}
      </div>

      <div className="dc-statusbar-right">
        {activePr && (
          <button
            type="button"
            className="dc-status-item"
            onClick={onToggleDiffMode}
            title="差分モードを切替 (s)"
          >
            {diffMode === 'split' ? 'Split Diff' : 'Unified Diff'}
          </button>
        )}
        {activeLang && (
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
