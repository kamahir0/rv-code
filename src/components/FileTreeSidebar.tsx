import { useMemo, useState } from 'react';
import type { FileAnalysis, PrFile } from '../types/github';
import {
  buildNestedFileTree,
  collectExtensionCounts,
  filterFilesByExcludedExtensions,
  normalizeExtension,
  type TreeNode,
} from '../lib/fileTree';
import { IconCheck, IconChevronRight, IconCircle, IconClose } from './Icons';

export type FileFilterMode = 'all' | 'unreviewed' | 'flagged' | 'tests';

interface FileTreeSidebarProps {
  hasActivePr: boolean;
  files: PrFile[];
  analyses: Map<string, FileAnalysis>;
  activeFile: string | null;
  viewedSet: Set<string>;
  viewMode: 'tree' | 'flat';
  hideGenerated: boolean;
  excludedExtensions: string[];
  isDrawer: boolean;
  onToggleViewMode: () => void;
  onToggleHideGenerated: () => void;
  onChangeExcludedExtensions: (next: string[]) => void;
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
  excludedExtensions,
  isDrawer,
  onToggleViewMode,
  onToggleHideGenerated,
  onChangeExcludedExtensions,
  onSelectFile,
  onToggleViewed,
  onSetFilesViewed,
  onOpenPrList,
  onCloseDrawer,
}: FileTreeSidebarProps) {
  const [filterMode, setFilterMode] = useState<FileFilterMode>('all');
  const [query, setQuery] = useState('');
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set());
  const [extPanelOpen, setExtPanelOpen] = useState(false);
  const [extInput, setExtInput] = useState('');
  const [extInputError, setExtInputError] = useState<string | null>(null);

  const viewedCount = files.filter((f) => viewedSet.has(f.filename)).length;
  const pct = files.length > 0 ? Math.round((viewedCount / files.length) * 100) : 0;

  const extCounts = useMemo(() => collectExtensionCounts(files), [files]);
  const extExcludedSet = useMemo(
    () =>
      new Set(
        excludedExtensions
          .map((e) => normalizeExtension(e))
          .filter((e): e is string => e !== null),
      ),
    [excludedExtensions],
  );

  const afterExtFiles = useMemo(
    () => filterFilesByExcludedExtensions(files, excludedExtensions),
    [excludedExtensions, files],
  );
  const excludedByExtCount = files.length - afterExtFiles.length;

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

  const nestedTree = useMemo(
    () => buildNestedFileTree(filteredFiles, { compactFolders: true }),
    [filteredFiles],
  );

  const flaggedCount = useMemo(
    () => files.filter((f) => (analyses.get(f.filename)?.risks.length ?? 0) > 0).length,
    [analyses, files],
  );
  const generatedCount = useMemo(
    () => files.filter((f) => analyses.get(f.filename)?.isNoise).length,
    [analyses, files],
  );

  function toggleDir(path: string) {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function toggleExtension(rawExt: string) {
    const ext = normalizeExtension(rawExt);
    if (!ext) return;
    if (extExcludedSet.has(ext)) {
      onChangeExcludedExtensions(excludedExtensions.filter((e) => normalizeExtension(e) !== ext));
    } else {
      onChangeExcludedExtensions([...excludedExtensions, ext]);
    }
  }

  function handleAddCustomExtensions(e: React.FormEvent) {
    e.preventDefault();
    const parts = extInput
      .split(/[\s,]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const next = new Set(extExcludedSet);
    const invalid: string[] = [];
    for (const part of parts) {
      const normalized = normalizeExtension(part);
      if (normalized) next.add(normalized);
      else invalid.push(part);
    }
    if (next.size !== extExcludedSet.size) {
      onChangeExcludedExtensions([...next]);
    }
    if (invalid.length > 0) {
      setExtInputError(`単一の拡張子を指定してください: ${invalid.join(', ')}`);
      setExtInput(invalid.join(', '));
      return;
    }
    setExtInputError(null);
    setExtInput('');
  }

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
        className={`dc-file-row ${active ? 'is-active' : ''} ${viewed ? 'is-viewed' : ''}`}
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

      const collapsed = collapsedDirs.has(node.path);
      const total = node.allFilenames.length;
      const done = node.allFilenames.filter((f) => viewedSet.has(f)).length;
      const allViewed = total > 0 && done === total;

      return (
        <div key={`dir-${node.path}`}>
          <div className="dc-folder-row" style={{ paddingLeft: 6 + depth * 12 }}>
            <button
              type="button"
              className="dc-folder-toggle-btn"
              onClick={() => toggleDir(node.path)}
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
              onClick={() => onSetFilesViewed(node.allFilenames, !allViewed)}
              aria-label={`${node.path} フォルダを${allViewed ? '未確認に戻す' : '一括で確認済みにする'}`}
              aria-pressed={allViewed}
              title={allViewed ? 'フォルダを未確認に戻す' : 'フォルダ内を一括確認済みにする'}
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
          {hasActivePr && (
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
          <div className="dc-sidebar-controls">
            <div className="dc-progress-wrap">
              <div className="dc-progress-label tabular-nums">
                <span>レビュー進捗</span>
                <span>
                  {viewedCount}/{files.length} ({pct}%)
                </span>
              </div>
              <div className="dc-progress-track">
                <div className="dc-progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <input
              type="search"
              className="dc-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ファイル名で検索..."
              aria-label="ファイル名で検索"
            />

            <div className="dc-chip-row" role="group" aria-label="ファイルフィルタ">
              <button
                type="button"
                className={`dc-chip ${filterMode === 'all' ? 'is-active' : ''}`}
                onClick={() => setFilterMode('all')}
              >
                すべて
              </button>
              <button
                type="button"
                className={`dc-chip ${filterMode === 'unreviewed' ? 'is-active' : ''}`}
                onClick={() => setFilterMode('unreviewed')}
              >
                未確認
              </button>
              <button
                type="button"
                className={`dc-chip ${filterMode === 'flagged' ? 'is-active' : ''}`}
                onClick={() => setFilterMode('flagged')}
              >
                リスク ({flaggedCount})
              </button>
              <button
                type="button"
                className={`dc-chip ${filterMode === 'tests' ? 'is-active' : ''}`}
                onClick={() => setFilterMode('tests')}
              >
                テスト
              </button>
              {generatedCount > 0 && (
                <button
                  type="button"
                  className={`dc-chip ${hideGenerated ? 'is-active' : ''}`}
                  onClick={onToggleHideGenerated}
                  aria-pressed={hideGenerated}
                >
                  生成物隠す ({generatedCount})
                </button>
              )}
              <button
                type="button"
                className={`dc-chip ${extPanelOpen || extExcludedSet.size > 0 ? 'is-active' : ''}`}
                onClick={() => setExtPanelOpen((prev) => !prev)}
                aria-expanded={extPanelOpen}
              >
                拡張子除外{extExcludedSet.size > 0 ? ` (${extExcludedSet.size})` : ''}
              </button>
            </div>

            {extExcludedSet.size > 0 && !extPanelOpen && (
              <div className="dc-ext-active-bar">
                {[...extExcludedSet].map((ext) => (
                  <button
                    key={ext}
                    type="button"
                    className="dc-ext-tag"
                    onClick={() => toggleExtension(ext)}
                    aria-label={`${ext} の除外を解除`}
                  >
                    <span>{ext}</span>
                    <IconClose size={10} />
                  </button>
                ))}
                {excludedByExtCount > 0 && (
                  <span className="dc-ext-hidden-note tabular-nums">{excludedByExtCount}件非表示</span>
                )}
              </div>
            )}

            {extPanelOpen && (
              <div className="dc-ext-panel" role="region" aria-label="拡張子除外フィルタ">
                <div className="dc-chip-row">
                  <button
                    type="button"
                    className={`dc-chip ${extExcludedSet.has('.meta') ? 'is-active' : ''}`}
                    aria-pressed={extExcludedSet.has('.meta')}
                    onClick={() => toggleExtension('.meta')}
                  >
                    .meta（Unity）
                  </button>
                  {extCounts
                    .filter((item) => item.ext !== '.meta')
                    .slice(0, 8)
                    .map((item) => (
                      <button
                        key={item.ext}
                        type="button"
                        className={`dc-chip ${extExcludedSet.has(item.ext) ? 'is-active' : ''}`}
                        aria-pressed={extExcludedSet.has(item.ext)}
                        onClick={() => toggleExtension(item.ext)}
                      >
                        {item.ext} ({item.count})
                      </button>
                    ))}
                </div>
                <form className="dc-input-row" onSubmit={handleAddCustomExtensions}>
                  <input
                    type="text"
                    className="dc-input"
                    value={extInput}
                    onChange={(e) => {
                      setExtInput(e.target.value);
                      if (extInputError) setExtInputError(null);
                    }}
                    placeholder="例: .meta, .asset"
                    aria-label="除外する拡張子を追加"
                    aria-invalid={extInputError ? true : undefined}
                  />
                  <button type="submit" className="dc-btn-secondary" disabled={!extInput.trim()}>
                    追加
                  </button>
                </form>
                {extInputError && (
                  <p role="alert" style={{ margin: 0, fontSize: 11, color: 'var(--vsc-error-fg)' }}>
                    {extInputError}
                  </p>
                )}
                {extExcludedSet.size > 0 && (
                  <button
                    type="button"
                    className="dc-btn-secondary"
                    onClick={() => onChangeExcludedExtensions([])}
                  >
                    除外をすべて解除（{excludedByExtCount}件表示）
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="dc-sidebar-scroll">
            {files.length === 0 ? (
              <div className="dc-empty-state">変更ファイルはありません。</div>
            ) : filteredFiles.length === 0 ? (
              <div className="dc-empty-state">
                <span>条件に一致するファイルがありません。</span>
                <button
                  type="button"
                  className="dc-btn-secondary"
                  onClick={() => {
                    setFilterMode('all');
                    setQuery('');
                    onChangeExcludedExtensions([]);
                  }}
                >
                  フィルタを解除
                </button>
              </div>
            ) : viewMode === 'flat' ? (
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
