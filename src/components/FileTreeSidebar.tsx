import { useMemo, useState } from 'react';
import type { FileAnalysis, PrFile } from '../types/github';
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
  isDrawer: boolean;
  onToggleViewMode: () => void;
  onToggleHideGenerated: () => void;
  onSelectFile: (filename: string) => void;
  onToggleViewed: (filename: string) => void;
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
  isDrawer,
  onToggleViewMode,
  onToggleHideGenerated,
  onSelectFile,
  onToggleViewed,
  onOpenPrList,
  onCloseDrawer,
}: FileTreeSidebarProps) {
  const [filterMode, setFilterMode] = useState<FileFilterMode>('all');
  const [query, setQuery] = useState('');
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set());

  const viewedCount = files.filter((f) => viewedSet.has(f.filename)).length;
  const pct = files.length > 0 ? Math.round((viewedCount / files.length) * 100) : 0;

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((file) => {
      const analysis = analyses.get(file.filename);
      if (hideGenerated && analysis?.isNoise) return false;
      if (filterMode === 'unreviewed' && viewedSet.has(file.filename)) return false;
      if (filterMode === 'flagged' && (!analysis || analysis.risks.length === 0)) return false;
      if (filterMode === 'tests' && analysis?.category !== 'test') return false;
      if (q && !file.filename.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [analyses, files, filterMode, hideGenerated, query, viewedSet]);

  const groupedByDir = useMemo(() => {
    const map = new Map<string, PrFile[]>();
    for (const file of filteredFiles) {
      const { dir } = splitPath(file.filename);
      const list = map.get(dir) ?? [];
      list.push(file);
      map.set(dir, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredFiles]);

  const flaggedCount = useMemo(
    () => files.filter((f) => (analyses.get(f.filename)?.risks.length ?? 0) > 0).length,
    [analyses, files],
  );
  const generatedCount = useMemo(
    () => files.filter((f) => analyses.get(f.filename)?.isNoise).length,
    [analyses, files],
  );

  function toggleDir(dir: string) {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dir)) next.delete(dir);
      else next.add(dir);
      return next;
    });
  }

  function renderFileRow(file: PrFile, showDir: boolean) {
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
        </div>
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
              }}
            >
              フィルタを解除
            </button>
          </div>
        ) : viewMode === 'flat' ? (
          filteredFiles.map((file) => renderFileRow(file, true))
        ) : (
          groupedByDir.map(([dir, dirFiles]) => {
            const label = dir || 'ルート直下';
            const collapsed = collapsedDirs.has(label);
            return (
              <div key={label}>
                <button
                  type="button"
                  className="dc-folder-row"
                  onClick={() => toggleDir(label)}
                  aria-expanded={!collapsed}
                >
                  <IconChevronRight size={13} className={`dc-chevron ${!collapsed ? 'is-open' : ''}`} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {label}
                  </span>
                </button>
                {!collapsed && dirFiles.map((file) => renderFileRow(file, false))}
              </div>
            );
          })
        )}
          </div>
        </>
      )}
    </div>
  );
}
