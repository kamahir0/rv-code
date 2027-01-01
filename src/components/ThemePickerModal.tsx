import { useEffect, useMemo, useState } from 'react';
import type { ThemeCatalogItem } from '../types/theme';
import { useModalFocus } from '../hooks/useModalFocus';
import { IconCheck, IconClose, IconMoon, IconSun } from './Icons';

type ThemeFilter = 'all' | 'builtin' | 'dark' | 'light' | 'hc' | 'custom';

interface ThemePickerModalProps {
  open: boolean;
  instant?: boolean;
  themes: ThemeCatalogItem[];
  activeThemeId: string;
  onSelectTheme: (id: string) => void;
  onToggleDayNight: () => void;
  onImportCustomTheme: (rawJson: string) => ThemeCatalogItem;
  onRemoveCustomTheme: (id: string) => void;
  onClose: () => void;
}

const FILTERS: Array<{ id: ThemeFilter; label: string }> = [
  { id: 'all', label: 'すべて' },
  { id: 'builtin', label: 'VS Code 標準' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'hc', label: 'HC' },
  { id: 'custom', label: 'Custom' },
];

const BASE_TYPE_LABELS: Record<ThemeCatalogItem['baseType'], string> = {
  dark: 'Dark',
  light: 'Light',
  'hc-dark': 'HC Dark',
  'hc-light': 'HC Light',
};

export function ThemePickerModal({
  open,
  instant = false,
  themes,
  activeThemeId,
  onSelectTheme,
  onToggleDayNight,
  onImportCustomTheme,
  onRemoveCustomTheme,
  onClose,
}: ThemePickerModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ThemeFilter>('all');
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const dialogRef = useModalFocus(open);

  useEffect(() => {
    if (open) {
      setFocusedIndex(0);
      setImportError(null);
      if (instant) dialogRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    }
  }, [open, instant, dialogRef]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return themes.filter((t) => {
      if (filter === 'builtin' && t.category !== 'builtin') return false;
      if (filter === 'custom' && t.category !== 'custom') return false;
      if (filter === 'dark' && t.baseType !== 'dark') return false;
      if (filter === 'light' && t.baseType !== 'light') return false;
      if (filter === 'hc' && t.baseType !== 'hc-dark' && t.baseType !== 'hc-light') return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [filter, query, themes]);

  useEffect(() => {
    setFocusedIndex(0);
  }, [filter, query]);

  if (!open) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (showImport || (e.target !== e.currentTarget && !(e.target instanceof HTMLInputElement && e.target.type === 'search'))) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter' && filtered[focusedIndex]) {
      e.preventDefault();
      onSelectTheme(filtered[focusedIndex].id);
    }
  }

  function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    setImportError(null);
    try {
      onImportCustomTheme(importText);
      setImportText('');
      setShowImport(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'テーマの取込に失敗しました。');
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
        setImportError(null);
      }
    };
    reader.readAsText(file);
  }

  return (
    <div
      className={`dc-modal-backdrop ${instant ? 'is-instant' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="dc-modal"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="VS Code テーマを選択"
        onKeyDown={handleKeyDown}
      >
        <div className="dc-modal-header">
          <h2>カラーテーマ ({themes.length})</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="dc-btn-secondary"
              style={{ minHeight: 30, padding: '0 8px', fontSize: 11.5 }}
              onClick={onToggleDayNight}
              title="現在の昼/夜テーマを即座に反転"
              aria-label="昼と夜のテーマを切替"
            >
              <IconSun size={13} />
              <span>/</span>
              <IconMoon size={13} />
            </button>
            <button
              type="button"
              className="dc-icon-btn"
              onClick={onClose}
              aria-label="閉じる"
              style={{ color: 'var(--vsc-quick-fg)' }}
            >
              <IconClose size={16} />
            </button>
          </div>
        </div>

        <div className="dc-modal-body">
          <input
            type="search"
            className="dc-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="テーマを検索..."
            aria-label="テーマを検索"
          />

          <div className="dc-chip-row" role="tablist" aria-label="テーマ分類">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={`dc-chip ${filter === f.id ? 'is-active' : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="dc-theme-list" role="listbox" aria-label="テーマ一覧">
            {filtered.length === 0 ? (
              <div className="dc-empty-state">
                <span>一致するテーマがありません。</span>
              </div>
            ) : (
              filtered.map((t, idx) => {
                const selected = t.id === activeThemeId;
                const focused = idx === focusedIndex;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`dc-theme-item ${selected ? 'is-selected' : ''} ${focused ? 'is-focused' : ''}`}
                    onClick={() => onSelectTheme(t.id)}
                    onMouseEnter={() => setFocusedIndex(idx)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span style={{ width: 14, display: 'inline-flex', justifyContent: 'center' }}>
                        {selected && <IconCheck size={14} />}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.name}
                      </span>
                      <span style={{ fontSize: 10.5, opacity: 0.72 }}>
                        {t.category === 'builtin'
                          ? 'VS Code'
                          : t.category === 'custom'
                            ? 'Custom'
                            : BASE_TYPE_LABELS[t.baseType]}
                      </span>
                    </span>

                    <span className="dc-theme-swatches" aria-hidden="true">
                      {t.swatches.map((hex, i) => (
                        <span key={i} className="dc-theme-dot" style={{ background: hex }} />
                      ))}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {themes.some((t) => t.category === 'custom') && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--vsc-description-fg)' }}>カスタム削除:</span>
              {themes
                .filter((t) => t.category === 'custom')
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="dc-chip"
                    onClick={() => onRemoveCustomTheme(t.id)}
                    aria-label={`${t.name} を削除`}
                  >
                    <span>{t.name}</span>
                    <IconClose size={11} />
                  </button>
                ))}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--vsc-sidebar-border)', paddingTop: 10 }}>
            <button
              type="button"
              className="dc-btn-secondary"
              style={{ width: '100%', justifyContent: 'space-between' }}
              onClick={() => setShowImport((prev) => !prev)}
              aria-expanded={showImport}
            >
              <span>カスタム VS Code テーマ（JSON / JSONC）を取込</span>
              <span>{showImport ? '閉じる' : '開く'}</span>
            </button>

            {showImport && (
              <form
                onSubmit={handleImportSubmit}
                style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <input
                  type="file"
                  accept=".json,.jsonc,application/json"
                  onChange={handleFileChange}
                  aria-label="テーマ JSON ファイルを選択"
                />
                <textarea
                  className="dc-textarea"
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    setImportError(null);
                  }}
                  placeholder='{ "name": "My Theme", "type": "dark", "colors": { "editor.background": "#181818" }, "tokenColors": [] }'
                  style={{ fontFamily: 'var(--dc-font-mono)', minHeight: 110 }}
                />
                {importError && (
                  <div className="dc-error-banner" role="alert">
                    {importError}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    className="dc-btn-primary"
                    disabled={!importText.trim()}
                  >
                    取り込んで適用
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
