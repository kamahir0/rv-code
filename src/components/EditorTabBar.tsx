import type { PrFile } from '../types/github';
import { IconCheck, IconClose, IconPullRequest } from './Icons';

export const OVERVIEW_TAB = '__overview__';

interface EditorTabBarProps {
  openTabs: string[];
  activeTab: string;
  files: PrFile[];
  viewedSet: Set<string>;
  onSelectTab: (tab: string) => void;
  onCloseTab: (tab: string) => void;
}

function fileBasename(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || path;
}

function statusLetter(status: PrFile['status']): { letter: string; cls: string } {
  switch (status) {
    case 'added':
      return { letter: 'A', cls: 'dc-status-added' };
    case 'removed':
      return { letter: 'D', cls: 'dc-status-removed' };
    case 'renamed':
      return { letter: 'R', cls: 'dc-status-renamed' };
    default:
      return { letter: 'M', cls: 'dc-status-modified' };
  }
}

export function EditorTabBar({
  openTabs,
  activeTab,
  files,
  viewedSet,
  onSelectTab,
  onCloseTab,
}: EditorTabBarProps) {
  const fileMap = new Map(files.map((f) => [f.filename, f]));

  return (
    <div className="dc-tabbar" role="tablist" aria-label="開いているタブ">
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === OVERVIEW_TAB}
        className={`dc-tab ${activeTab === OVERVIEW_TAB ? 'is-active' : ''}`}
        onClick={() => onSelectTab(OVERVIEW_TAB)}
      >
        <IconPullRequest size={13} />
        <span>Overview</span>
      </button>

      {openTabs.map((filename) => {
        const file = fileMap.get(filename);
        const active = activeTab === filename;
        const viewed = viewedSet.has(filename);
        const badge = file ? statusLetter(file.status) : null;
        return (
          <div
            key={filename}
            className={`dc-tab ${active ? 'is-active' : ''}`}
            title={filename}
          >
            <button
              type="button"
              role="tab"
              aria-selected={active}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: '100%',
                color: 'inherit',
              }}
              onClick={() => onSelectTab(filename)}
            >
              {badge && <span className={`dc-status-letter ${badge.cls}`}>{badge.letter}</span>}
              <span>{fileBasename(filename)}</span>
              {viewed && (
                <span style={{ color: 'var(--vsc-git-added)', display: 'inline-flex' }} aria-label="確認済み">
                  <IconCheck size={12} />
                </span>
              )}
            </button>
            <button
              type="button"
              className="dc-tab-close"
              aria-label={`${fileBasename(filename)} タブを閉じる`}
              onClick={() => onCloseTab(filename)}
            >
              <IconClose size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
