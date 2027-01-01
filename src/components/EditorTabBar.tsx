import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { DiffMode, PrFile } from '../types/github';
import { FileIcon } from './FileIcon';
import {
  IconCheck,
  IconChevronDown,
  IconClose,
  IconPullRequest,
  IconSplit,
  IconUnified,
} from './Icons';

export const OVERVIEW_TAB = '__overview__';

interface EditorTabBarProps {
  overviewOpen: boolean;
  openTabs: string[];
  previewTab: string | null;
  activeTab: string;
  files: PrFile[];
  viewedSet: Set<string>;
  isPhone: boolean;
  isViewingDiff: boolean;
  isSingleSideFile: boolean;
  isBinary: boolean;
  canExpandContext: boolean;
  diffMode: DiffMode;
  fullFileDiff: boolean;
  wrapTabs: boolean;
  ignoreWhitespace: boolean;
  onSelectTab: (tab: string) => void;
  onCloseTab: (tab: string) => void;
  onChangeDiffMode: (mode: DiffMode) => void;
  onToggleFullFileDiff: () => void;
  onToggleIgnoreWhitespace: () => void;
}

function fileBasename(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || path;
}

function statusNameClass(status: PrFile['status']): string {
  switch (status) {
    case 'added':
      return 'dc-name-added';
    case 'removed':
      return 'dc-name-removed';
    case 'renamed':
      return 'dc-name-renamed';
    default:
      return 'dc-name-modified';
  }
}

export function EditorTabBar({
  overviewOpen,
  openTabs,
  previewTab,
  activeTab,
  files,
  viewedSet,
  isPhone,
  isViewingDiff,
  isSingleSideFile,
  isBinary,
  canExpandContext,
  diffMode,
  fullFileDiff,
  wrapTabs,
  ignoreWhitespace,
  onSelectTab,
  onCloseTab,
  onChangeDiffMode,
  onToggleFullFileDiff,
  onToggleIgnoreWhitespace,
}: EditorTabBarProps) {
  const fileMap = useMemo(() => new Map(files.map((f) => [f.filename, f])), [files]);
  const popoverId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState<{ top: number; right: number }>({ top: 78, right: 8 });
  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // 新しく開いた／切り替えたタブが横スクロールの外に隠れないようビューポート内へ寄せる。
  // 経緯: tabbar-wrap-and-autoscroll / テスト: scrolls active tab into view and toggles wrapped tabs setting
  useEffect(() => {
    if (wrapTabs) return;
    const activeEl = tabsContainerRef.current?.querySelector('.dc-tab.is-active');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeTab, wrapTabs]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      setMenuOpen(false);
    }
    function onResize() {
      setMenuOpen(false);
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [activeTab, isPhone, isViewingDiff]);

  function togglePhoneMenu() {
    if (!menuOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setMenuCoords({
        top: Math.round(rect.bottom + 4),
        right: Math.max(8, Math.round(window.innerWidth - rect.right)),
      });
    }
    setMenuOpen((prev) => !prev);
  }

  const showModeToggle = !isSingleSideFile && !isBinary;
  const showFullToggle = !isSingleSideFile && canExpandContext && !isBinary;
  const showWhitespaceToggle = !isSingleSideFile && !isBinary;

  return (
    <div className={`dc-tabbar ${wrapTabs ? 'is-wrapped' : ''}`}>
      <div
        ref={tabsContainerRef}
        className="dc-tabbar-tabs"
        role="tablist"
        aria-label="開いているタブ"
      >
        {overviewOpen && (
          <div className={`dc-tab ${activeTab === OVERVIEW_TAB ? 'is-active' : ''}`}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === OVERVIEW_TAB}
              className="dc-tab-select-btn"
              onClick={() => onSelectTab(OVERVIEW_TAB)}
            >
              <IconPullRequest size={13} />
              <span>{isPhone ? '概要' : 'Overview'}</span>
            </button>
            <button
              type="button"
              className="dc-tab-close"
              aria-label="Overview タブを閉じる"
              onClick={() => onCloseTab(OVERVIEW_TAB)}
            >
              <IconClose size={12} />
            </button>
          </div>
        )}

        {openTabs.map((filename) => {
          const active = activeTab === filename;
          const isPreview = previewTab === filename;
          const viewed = viewedSet.has(filename);
          const file = fileMap.get(filename);
          const nameCls = [
            'dc-tab-name',
            file ? statusNameClass(file.status) : '',
            isPreview ? 'is-preview' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div
              key={filename}
              className={`dc-tab ${active ? 'is-active' : ''}`}
              title={isPreview ? `${filename}（プレビュー：再クリックで固定）` : filename}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active}
                className="dc-tab-select-btn"
                onClick={() => onSelectTab(filename)}
              >
                <FileIcon filename={filename} size={14} />
                <span className={nameCls}>{fileBasename(filename)}</span>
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

      {isViewingDiff && showModeToggle && (
        <div className="dc-tabbar-actions">
          {isPhone ? (
            <>
              <button
                ref={triggerRef}
                type="button"
                className={`dc-tabbar-btn ${menuOpen ? 'is-active' : ''}`}
                aria-label="差分表示設定"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls={popoverId}
                onClick={togglePhoneMenu}
              >
                <span>表示</span>
                <IconChevronDown size={12} className={`dc-chevron-down ${menuOpen ? 'is-open' : ''}`} />
              </button>
              {menuOpen && (
                <div
                  id={popoverId}
                  ref={menuRef}
                  className="dc-tabbar-popover"
                  role="dialog"
                  aria-label="差分表示オプション"
                  style={{ top: menuCoords.top, right: menuCoords.right }}
                >
                  {showFullToggle && (
                    <label className="dc-popover-check">
                      <input
                        type="checkbox"
                        checked={fullFileDiff}
                        onChange={onToggleFullFileDiff}
                      />
                      <span>全体表示</span>
                    </label>
                  )}
                  {showWhitespaceToggle && (
                    <label className="dc-popover-check">
                      <input
                        type="checkbox"
                        checked={ignoreWhitespace}
                        onChange={onToggleIgnoreWhitespace}
                      />
                      <span>空白無視</span>
                    </label>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {showModeToggle && (
                <div className="dc-segmented dc-segmented-compact" role="group" aria-label="差分表示モード">
                  <button
                    type="button"
                    className={`dc-segmented-btn ${diffMode === 'split' ? 'is-active' : ''}`}
                    onClick={() => onChangeDiffMode('split')}
                    aria-pressed={diffMode === 'split'}
                    title="左右比較 (s)"
                  >
                    <IconSplit size={12} />
                    <span>Split</span>
                  </button>
                  <button
                    type="button"
                    className={`dc-segmented-btn ${diffMode === 'unified' ? 'is-active' : ''}`}
                    onClick={() => onChangeDiffMode('unified')}
                    aria-pressed={diffMode === 'unified'}
                    title="統合表示 (s)"
                  >
                    <IconUnified size={12} />
                    <span>Unified</span>
                  </button>
                </div>
              )}
              {(showFullToggle || showWhitespaceToggle) && (
                <>
                  {showModeToggle && <span className="dc-tabbar-sep" aria-hidden="true" />}
                  <div className="dc-tabbar-checks" role="group" aria-label="差分表示オプション">
                    {showFullToggle && (
                      <label className="dc-tabbar-check" title="ファイル全体表示 / 差分ハンクのみ表示を切替">
                        <input
                          type="checkbox"
                          checked={fullFileDiff}
                          onChange={onToggleFullFileDiff}
                        />
                        <span>全体表示</span>
                      </label>
                    )}
                    {showWhitespaceToggle && (
                      <label className="dc-tabbar-check" title="空白のみの差分を無視">
                        <input
                          type="checkbox"
                          checked={ignoreWhitespace}
                          onChange={onToggleIgnoreWhitespace}
                        />
                        <span>空白無視</span>
                      </label>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
