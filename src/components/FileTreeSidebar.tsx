import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FileAnalysis, PrFile } from '../types/github';
import {
  buildNestedFileTree,
  collectExtensionCounts,
  filterFilesBySelectedExtensions,
  normalizeExtension,
  toggleSelectedExtension,
  type TreeNode,
} from '../lib/fileTree';
import { IconCheck, IconChevronDown, IconChevronRight, IconCircle, IconClose, IconSearch } from './Icons';

export type FileFilterMode = 'all' | 'unreviewed' | 'flagged' | 'tests';

interface FileTreeSidebarProps {
  hasActivePr: boolean;
  files: PrFile[];
  analyses: Map<string, FileAnalysis>;
  activeFile: string | null;
  viewedSet: Set<string>;
  viewMode: 'tree' | 'flat';
  hideGenerated: boolean;
  selectedExtensions: string[];
  isDrawer: boolean;
  onToggleViewMode: () => void;
  onToggleHideGenerated: () => void;
  onChangeSelectedExtensions: (next: string[]) => void;
  onSelectFile: (filename: string) => void;
  onToggleViewed: (filename: string) => void;
  onSetFilesViewed: (filenames: string[], isViewed: boolean) => void;
  onOpenPrList: () => void;
  onCloseDrawer: () => void;
}

function splitPath(path: string): { dir: string; name: string } {
  const idx = path.lastIndexOf('/');
  if (idx < 0) return { dir: '', name: path };
  return { dir: path.slice(0, idx), name: path.slice(idx + 1) };
}

function statusMeta(status: PrFile['status']): { letter: string; cls: string } {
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

export function FileTreeSidebar({
  hasActivePr,
  files,
  analyses,
  activeFile,
  viewedSet,
  viewMode,
  hideGenerated,
  selectedExtensions,
  isDrawer,
  onToggleViewMode,
  onToggleHideGenerated,
  onChangeSelectedExtensions,
  onSelectFile,
  onToggleViewed,
  onSetFilesViewed,
  onOpenPrList,
  onCloseDrawer,
}: FileTreeSidebarProps) {
  const [filterMode, setFilterMode] = useState<FileFilterMode>('all');
  const [query, setQuery] = useState('');
  const isSearching = query.trim().length > 0;
  const [directoryOverrides, setDirectoryOverrides] = useState<Map<string, boolean>>(() => new Map());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [extPanelOpen, setExtPanelOpen] = useState(false);
  const filterPanelId = useId();
  const extPanelId = useId();
  const fileListRef = useRef<HTMLDivElement | null>(null);
  const extTriggerRef = useRef<HTMLButtonElement | null>(null);
  const extPanelRef = useRef<HTMLDivElement | null>(null);
  const allCheckboxRef = useRef<HTMLInputElement | null>(null);

  const filesByDirectory = useMemo(() => {
    const paths = new Map<string, string[]>();
    for (const file of files) {
      let path = splitPath(file.filename).dir;
      while (path) {
        const filenames = paths.get(path) ?? [];
        filenames.push(file.filename);
        paths.set(path, filenames);
        path = splitPath(path).dir;
      }
    }
    return paths;
  }, [files]);

  const viewedCount = files.filter((f) => viewedSet.has(f.filename)).length;
  const pct = files.length > 0 ? Math.round((viewedCount / files.length) * 100) : 0;

  const extCounts = useMemo(() => collectExtensionCounts(files), [files]);
  const selectedExtSet = useMemo(
    () =>
      new Set(
        selectedExtensions
          .map((e) => normalizeExtension(e))
          .filter((e): e is string => e !== null),
      ),
    [selectedExtensions],
  );
  const isAllExtSelected = selectedExtSet.size === 0;

  useEffect(() => {
    if (allCheckboxRef.current) {
      allCheckboxRef.current.indeterminate = !isAllExtSelected;
    }
  }, [isAllExtSelected, extPanelOpen]);

  useEffect(() => {
    if (!extPanelOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) {
        e.stopPropagation();
        setExtPanelOpen(false);
        extTriggerRef.current?.focus();
      }
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (extPanelRef.current?.contains(target) || extTriggerRef.current?.contains(target)) {
        return;
      }
      setExtPanelOpen(false);
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [extPanelOpen]);

  const afterExtFiles = useMemo(
    () => filterFilesBySelectedExtensions(files, selectedExtensions),
    [files, selectedExtensions],
  );
  const visibleGeneratedCount = useMemo(
    () => afterExtFiles.filter((f) => analyses.get(f.filename)?.isNoise).length,
    [afterExtFiles, analyses],
  );

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return afterExtFiles.filter((file) => {
      const analysis = analyses.get(file.filename);
      if (hideGenerated && analysis?.isNoise) return false;
      if (filterMode === 'unreviewed' && viewedSet.has(file.filename)) return false;
      if (filterMode === 'flagged' && (!analysis || analysis.risks.length === 0)) return false;
      if (filterMode === 'tests' && analysis?.category !== 'test') return false;
      if (q && !file.filename.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [afterExtFiles, analyses, filterMode, hideGenerated, query, viewedSet]);

  useEffect(() => {
    if (fileListRef.current) fileListRef.current.scrollTop = 0;
  }, [query]);

  const nestedTree = useMemo(
    () => viewMode === 'tree' && !isSearching
      ? buildNestedFileTree(filteredFiles, { compactFolders: true })
      : [],
    [filteredFiles, isSearching, viewMode],
  );

  const flaggedCount = useMemo(
    () => files.filter((f) => (analyses.get(f.filename)?.risks.length ?? 0) > 0).length,
    [analyses, files],
  );
  const generatedCount = useMemo(
    () => files.filter((f) => analyses.get(f.filename)?.isNoise).length,
    [analyses, files],
  );

  function toggleDir(path: string, collapsed: boolean) {
    setDirectoryOverrides((prev) => new Map(prev).set(path, !collapsed));
  }

  const activeFilterCount = Number(isSearching) + Number(filterMode !== 'all')
    + Number(!isAllExtSelected) + Number(hideGenerated && generatedCount > 0);

  function clearFilters() {
    setFilterMode('all');
    setQuery('');
    onChangeSelectedExtensions([]);
    if (hideGenerated) onToggleHideGenerated();
  }

  function toggleFilters() {
    setExtPanelOpen(false);
    setFiltersOpen((open) => !open);
  }

  function handleToggleExt(rawExt: string) {
    onChangeSelectedExtensions(toggleSelectedExtension(selectedExtensions, rawExt));
  }

  const extSummaryLabel = isAllExtSelected
    ? 'All'
    : [...selectedExtSet].slice(0, 2).join(', ') +
      (selectedExtSet.size > 2 ? ` +${selectedExtSet.size - 2}` : '');

  function renderFileRow(file: PrFile, showDir: boolean, depth = 0) {
    const { dir, name } = splitPath(file.filename);
    const analysis = analyses.get(file.filename);
    const badge = statusMeta(file.status);
    const active = activeFile === file.filename;
    const viewed = viewedSet.has(file.filename);
    const highestRisk = analysis?.risks[0];

    return (
      <div
        key={file.filename}
        className={`dc-file-row ${showDir ? 'is-flat' : 'is-tree'} ${active ? 'is-active' : ''} ${viewed ? 'is-viewed' : ''}`}
        style={{ paddingLeft: 10 + depth * 12 }}
        title={file.filename}
      >
        <button
          type="button"
          className="dc-file-main-btn"
          onClick={() => onSelectFile(file.filename)}
        >
          <span className={`dc-status-letter ${badge.cls}`}>{badge.letter}</span>
          <span className="dc-file-text">
            <span className="dc-file-name">{name}</span>
            {showDir && dir && <span className="dc-file-dir">{dir}</span>}
          </span>
          {highestRisk && (
            <span
              className={`dc-risk-dot is-${highestRisk.severity}`}
              title={analysis?.risks.map((r) => r.label).join(' / ')}
              aria-label={`リスク: ${highestRisk.label}`}
            />
          )}
          <span className="dc-diff-stats tabular-nums" style={{ fontSize: 10.5, flexShrink: 0 }}>
            {file.additions > 0 && <span className="dc-stat-add">+{file.additions}</span>}
            {file.deletions > 0 && <span className="dc-stat-del">-{file.deletions}</span>}
          </span>
        </button>

        <button
          type="button"
          className={`dc-viewed-btn ${viewed ? 'is-viewed' : ''}`}
          onClick={() => onToggleViewed(file.filename)}
          aria-label={`${name} を${viewed ? '未確認に戻す' : '確認済みにする'}`}
          aria-pressed={viewed}
          title={viewed ? '確認済み' : '確認済みにする'}
        >
          {viewed ? <IconCheck size={14} /> : <IconCircle size={13} />}
        </button>
      </div>
    );
  }

  function renderTreeNodes(nodes: TreeNode[], depth: number) {
    return nodes.map((node) => {
      if (node.kind === 'file') {
        return renderFileRow(node.file, false, depth);
      }

      const filenames = filesByDirectory.get(node.path) ?? node.allFilenames;
      const total = filenames.length;
      const done = filenames.filter((f) => viewedSet.has(f)).length;
      const allViewed = total > 0 && done === total;
      // 判定対象は絞り込み前の全ファイル。手動開閉があれば優先する。
      // 経緯: compact-file-tree-and-settings / テスト: collapses fully viewed folders by default and allows reopening
      const collapsed = directoryOverrides.get(node.path) ?? allViewed;

      return (
        <div key={`dir-${node.path}`}>
          <div className="dc-folder-row" style={{ paddingLeft: 6 + depth * 12 }}>
            <button
              type="button"
              className="dc-folder-toggle-btn"
              onClick={() => toggleDir(node.path, collapsed)}
              aria-expanded={!collapsed}
              title={node.path}
            >
              <IconChevronRight size={13} className={`dc-chevron ${!collapsed ? 'is-open' : ''}`} />
              <span className="dc-folder-name">{node.name}</span>
              <span className="dc-folder-count tabular-nums">
                {done}/{total}
              </span>
            </button>
            <button
              type="button"
              className={`dc-viewed-btn dc-folder-viewed-btn ${allViewed ? 'is-viewed' : done > 0 ? 'is-partial' : ''}`}
              onClick={() => onSetFilesViewed(filenames, !allViewed)}
              aria-label={`${node.path} フォルダを${allViewed ? '未確認に戻す' : '一括で確認済みにする'}`}
              aria-pressed={allViewed}
              title={allViewed ? 'フォルダ内の全ファイルを未確認に戻す' : 'フォルダ内の全ファイルを確認済みにする'}
            >
              {allViewed ? <IconCheck size={13} /> : <IconCircle size={12} />}
            </button>
          </div>
          {!collapsed && renderTreeNodes(node.children, depth + 1)}
        </div>
      );
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="dc-sidebar-header">
        <span className="dc-sidebar-title">Changed Files</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {hasActivePr && !isSearching && (
            <button
              type="button"
              className="dc-chip"
              style={{ minHeight: 28, padding: '0 8px' }}
              onClick={onToggleViewMode}
              title="ツリー/フラット切替"
            >
              {viewMode === 'tree' ? 'Tree' : 'Flat'}
            </button>
          )}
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
      </div>

      {!hasActivePr ? (
        <div className="dc-empty-state" style={{ paddingTop: 40 }}>
          <span>PR を選択すると変更ファイルが表示されます。</span>
          <button type="button" className="dc-btn-secondary" onClick={onOpenPrList}>
            PR 一覧を開く
          </button>
        </div>
      ) : (
        <>
          <div className="dc-file-toolbar">
            <div className="dc-progress-wrap">
              <div className="dc-progress-label tabular-nums">
                <span aria-label="レビュー進捗">
                  {viewedCount}/{files.length} ({pct}%)
                </span>
              </div>
              <div className="dc-progress-track">
                <div className="dc-progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <button
              type="button"
              className={`dc-file-filter-toggle ${activeFilterCount > 0 ? 'is-filtered' : ''}`}
              aria-expanded={filtersOpen}
              aria-controls={filterPanelId}
              onClick={toggleFilters}
            >
              <IconSearch size={14} />
              <span>絞り込み{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              <IconChevronDown size={12} className={`dc-chevron-down ${filtersOpen ? 'is-open' : ''}`} />
            </button>
          </div>

          {filtersOpen && (
            <div className="dc-sidebar-controls" id={filterPanelId}>
              <input
                type="search"
                className="dc-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ファイル名・パスで検索..."
                aria-label="ファイル名・パスで検索"
              />

              <div className="dc-filter-segment" role="group" aria-label="ファイルフィルタ">
                <button
                  type="button"
                  aria-pressed={filterMode === 'all'}
                  className={`dc-filter-seg-btn ${filterMode === 'all' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('all')}
                >
                  すべて
                </button>
                <button
                  type="button"
                  aria-pressed={filterMode === 'unreviewed'}
                  className={`dc-filter-seg-btn ${filterMode === 'unreviewed' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('unreviewed')}
                >
                  未確認
                </button>
                <button
                  type="button"
                  aria-pressed={filterMode === 'flagged'}
                  className={`dc-filter-seg-btn ${filterMode === 'flagged' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('flagged')}
                >
                  リスク {flaggedCount}
                </button>
                <button
                  type="button"
                  aria-pressed={filterMode === 'tests'}
                  className={`dc-filter-seg-btn ${filterMode === 'tests' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('tests')}
                >
                  テスト
                </button>
              </div>

              <div className="dc-filter-refine">
                {extCounts.length > 0 && (
                  <div className="dc-ext-dropdown-anchor">
                    <button
                      ref={extTriggerRef}
                      type="button"
                      className={`dc-ext-trigger ${!isAllExtSelected ? 'is-filtered' : ''}`}
                      onClick={() => setExtPanelOpen((prev) => !prev)}
                      aria-expanded={extPanelOpen}
                      aria-controls={extPanelId}
                      aria-label={`拡張子フィルタ: ${extSummaryLabel}`}
                    >
                      <span className="dc-ext-trigger-label">拡張子:</span>
                      <span className="dc-ext-trigger-val">{extSummaryLabel}</span>
                      <IconChevronDown size={12} className={`dc-chevron-down ${extPanelOpen ? 'is-open' : ''}`} />
                    </button>

                    {extPanelOpen && (
                      <div
                        id={extPanelId}
                        ref={extPanelRef}
                        className="dc-ext-checklist"
                        role="region"
                        aria-label="拡張子選択一覧"
                      >
                        <label className="dc-ext-check-item is-all">
                          <input
                            ref={allCheckboxRef}
                            type="checkbox"
                            checked={isAllExtSelected}
                            onChange={() => onChangeSelectedExtensions([])}
                          />
                          <span className="dc-ext-check-name">All</span>
                          <span className="dc-ext-check-count tabular-nums">{files.length}</span>
                        </label>
                        <div className="dc-ext-check-sep" role="separator" />
                        {extCounts.map((item) => {
                          const checked = selectedExtSet.has(item.ext);
                          return (
                            <label key={item.ext} className="dc-ext-check-item">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleExt(item.ext)}
                              />
                              <span className="dc-ext-check-name">{item.ext}</span>
                              <span className="dc-ext-check-count tabular-nums">{item.count}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {generatedCount > 0 && (
                  <label className="dc-hide-gen-check">
                    <input
                      type="checkbox"
                      checked={hideGenerated}
                      onChange={onToggleHideGenerated}
                    />
                    <span>生成物隠す ({visibleGeneratedCount})</span>
                  </label>
                )}
              </div>
              {activeFilterCount > 0 && filteredFiles.length > 0 && (
                <button type="button" className="dc-filter-clear" onClick={clearFilters}>
                  フィルタを解除
                </button>
              )}
            </div>
          )}

          {activeFilterCount > 0 && (
            <div className="dc-file-search-status" role="status">
              {isSearching ? '検索結果' : '表示'} {filteredFiles.length}件
            </div>
          )}
          <div className="dc-sidebar-scroll" ref={fileListRef}>
            {files.length === 0 ? (
              <div className="dc-empty-state">変更ファイルはありません。</div>
            ) : filteredFiles.length === 0 ? (
              <div className="dc-empty-state">
                <span>条件に一致するファイルがありません。</span>
                <button
                  type="button"
                  className="dc-btn-secondary"
                  onClick={clearFilters}
                >
                  フィルタを解除
                </button>
              </div>
            // 検索中は閉じたフォルダに結果が隠れないよう、パス付き一覧を表示する。
            // 経緯: fix-file-search-visibility / テスト: shows file search results regardless of collapsed folders
            ) : isSearching || viewMode === 'flat' ? (
              filteredFiles.map((file) => renderFileRow(file, true, 0))
            ) : (
              renderTreeNodes(nestedTree, 0)
            )}
          </div>
        </>
      )}
    </div>
  );
}
