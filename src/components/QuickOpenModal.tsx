import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { PrFile } from '../types/github';
import { FileIcon } from './FileIcon';
import { IconCheck, IconPullRequest, IconSearch } from './Icons';

interface QuickOpenModalProps {
  open: boolean;
  files: PrFile[];
  viewedSet: Set<string>;
  onSelectFile: (filename: string) => void;
  onOpenOverview?: () => void;
  onClose: () => void;
}

function splitPath(path: string): { dir: string; name: string } {
  const idx = path.lastIndexOf('/');
  if (idx < 0) return { dir: '', name: path };
  return { dir: path.slice(0, idx), name: path.slice(idx + 1) };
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

export function QuickOpenModal({
  open,
  files,
  viewedSet,
  onSelectFile,
  onOpenOverview,
  onClose,
}: QuickOpenModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const optionPrefix = useId();

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    inputRef.current?.focus();
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fileItems = !q
      ? files
      : files
          .filter((f) => f.filename.toLowerCase().includes(q))
          .sort((a, b) => {
            const aBase = splitPath(a.filename).name.toLowerCase();
            const bBase = splitPath(b.filename).name.toLowerCase();
            const aRank = aBase.startsWith(q) ? 0 : aBase.includes(q) ? 1 : 2;
            const bRank = bBase.startsWith(q) ? 0 : bBase.includes(q) ? 1 : 2;
            return aRank - bRank || a.filename.localeCompare(b.filename);
          });
    return fileItems;
  }, [files, query]);

  const showOverviewItem =
    Boolean(onOpenOverview) &&
    (!query.trim() || 'overview'.includes(query.trim().toLowerCase()));
  const totalCount = (showOverviewItem ? 1 : 0) + filtered.length;

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const item = listRef.current?.querySelector(`[data-qo-index="${activeIndex}"]`);
    if (item && typeof item.scrollIntoView === 'function') {
      item.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalCount > 0) setActiveIndex((i) => (i + 1) % totalCount);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalCount > 0) setActiveIndex((i) => (i - 1 + totalCount) % totalCount);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showOverviewItem && activeIndex === 0) {
        onOpenOverview?.();
        onClose();
        return;
      }
      const target = filtered[activeIndex - (showOverviewItem ? 1 : 0)];
      if (target) {
        onSelectFile(target.filename);
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  }

  return (
    <div
      className="dc-modal-backdrop is-instant"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="dc-modal dc-quickopen-modal is-instant"
        role="dialog"
        aria-modal="true"
        aria-label="ファイルをクイックオープン"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="dc-quickopen-input-wrap">
          <IconSearch size={14} />
          <input
            ref={inputRef}
            type="search"
            className="dc-quickopen-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ファイル名・パスを入力して Enter で開く..."
            aria-label="ファイル検索"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={totalCount > 0 ? `${optionPrefix}-${activeIndex}` : undefined}
          />
        </div>

        <div id={listId} className="dc-quickopen-list" ref={listRef} role="listbox" aria-label="一致するファイル">
          {totalCount === 0 ? (
            <div className="dc-empty-state" style={{ padding: '24px 16px' }}>
              一致するファイルがありません。
            </div>
          ) : (
            <>
              {showOverviewItem && (
                <button
                  key="__overview__"
                  id={`${optionPrefix}-0`}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === 0}
                  data-qo-index={0}
                  className={`dc-quickopen-item ${activeIndex === 0 ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(0)}
                  onClick={() => {
                    onOpenOverview?.();
                    onClose();
                  }}
                >
                  <IconPullRequest size={14} />
                  <span className="dc-quickopen-name">Overview</span>
                  <span className="dc-quickopen-dir">PR 概要・説明</span>
                </button>
              )}
              {filtered.map((file, idx) => {
                const optionIndex = idx + (showOverviewItem ? 1 : 0);
                const { dir, name } = splitPath(file.filename);
                const badge = statusLetter(file.status);
                const viewed = viewedSet.has(file.filename);
                const active = optionIndex === activeIndex;
                return (
                  <button
                    key={file.filename}
                    id={`${optionPrefix}-${optionIndex}`}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-qo-index={optionIndex}
                    className={`dc-quickopen-item ${active ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(optionIndex)}
                    onClick={() => {
                      onSelectFile(file.filename);
                      onClose();
                    }}
                  >
                    <FileIcon filename={file.filename} size={15} />
                    <span className="dc-quickopen-name">{name}</span>
                    {dir && <span className="dc-quickopen-dir">{dir}</span>}
                    {viewed && (
                      <span className="dc-quickopen-viewed" aria-label="確認済み">
                        <IconCheck size={12} />
                      </span>
                    )}
                    <span className={`dc-status-letter ${badge.cls}`}>{badge.letter}</span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
