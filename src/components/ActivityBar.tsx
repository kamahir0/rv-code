import {
  IconComment,
  IconFiles,
  IconPullRequest,
  IconSettings,
  IconTheme,
} from './Icons';

export type SidebarTab = 'prs' | 'files' | 'comments' | 'settings';

interface ActivityBarProps {
  activeTab: SidebarTab;
  sidebarOpen: boolean;
  hasActivePr: boolean;
  fileCount: number;
  draftCount: number;
  isPhone: boolean;
  onSelectTab: (tab: SidebarTab) => void;
  onOpenThemePicker: () => void;
}

export function ActivityBar({
  activeTab,
  sidebarOpen,
  hasActivePr,
  fileCount,
  draftCount,
  isPhone,
  onSelectTab,
  onOpenThemePicker,
}: ActivityBarProps) {
  if (isPhone) {
    return (
      <nav className="dc-bottom-nav" aria-label="メインナビゲーション">
        <button
          type="button"
          className={`dc-bottom-nav-btn ${sidebarOpen && activeTab === 'prs' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('prs')}
        >
          <IconPullRequest size={19} />
          <span>PR</span>
        </button>
        <button
          type="button"
          className={`dc-bottom-nav-btn ${sidebarOpen && activeTab === 'files' ? 'is-active' : ''} ${!hasActivePr ? 'is-inactive-context' : ''}`}
          onClick={() => onSelectTab('files')}
        >
          <IconFiles size={19} />
          <span>ファイル</span>
          {fileCount > 0 && (
            <span className="dc-activity-badge tabular-nums" style={{ right: '18%', top: 4, bottom: 'auto' }}>
              {fileCount}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`dc-bottom-nav-btn ${sidebarOpen && activeTab === 'comments' ? 'is-active' : ''} ${!hasActivePr ? 'is-inactive-context' : ''}`}
          onClick={() => onSelectTab('comments')}
        >
          <IconComment size={19} />
          <span>コメント</span>
          {draftCount > 0 && (
            <span className="dc-activity-badge tabular-nums" style={{ right: '18%', top: 4, bottom: 'auto' }}>
              {draftCount}
            </span>
          )}
        </button>
        <button type="button" className="dc-bottom-nav-btn" onClick={onOpenThemePicker}>
          <IconTheme size={19} />
          <span>テーマ</span>
        </button>
        <button
          type="button"
          className={`dc-bottom-nav-btn ${sidebarOpen && activeTab === 'settings' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('settings')}
        >
          <IconSettings size={19} />
          <span>設定</span>
        </button>
      </nav>
    );
  }

  return (
    <aside className="dc-activitybar" aria-label="アクティビティバー">
      <div className="dc-activitybar-group">
        <button
          type="button"
          className={`dc-activity-btn ${sidebarOpen && activeTab === 'prs' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('prs')}
          aria-label="Pull Requests"
          title="Pull Requests"
        >
          <IconPullRequest size={20} />
        </button>
        <button
          type="button"
          className={`dc-activity-btn ${sidebarOpen && activeTab === 'files' ? 'is-active' : ''} ${!hasActivePr ? 'is-inactive-context' : ''}`}
          onClick={() => onSelectTab('files')}
          aria-label="変更ファイル"
          title="変更ファイル"
        >
          <IconFiles size={20} />
          {fileCount > 0 && <span className="dc-activity-badge tabular-nums">{fileCount}</span>}
        </button>
        <button
          type="button"
          className={`dc-activity-btn ${sidebarOpen && activeTab === 'comments' ? 'is-active' : ''} ${!hasActivePr ? 'is-inactive-context' : ''}`}
          onClick={() => onSelectTab('comments')}
          aria-label="レビューコメント"
          title="レビューコメント"
        >
          <IconComment size={20} />
          {draftCount > 0 && <span className="dc-activity-badge tabular-nums">{draftCount}</span>}
        </button>
      </div>

      <div className="dc-activitybar-group">
        <button
          type="button"
          className="dc-activity-btn"
          onClick={onOpenThemePicker}
          aria-label="テーマ切替"
          title="テーマ切替 (t)"
        >
          <IconTheme size={20} />
        </button>
        <button
          type="button"
          className={`dc-activity-btn ${sidebarOpen && activeTab === 'settings' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('settings')}
          aria-label="設定とアカウント"
          title="設定とアカウント"
        >
          <IconSettings size={20} />
        </button>
      </div>
    </aside>
  );
}
