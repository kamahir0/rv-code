import { useModalFocus } from '../hooks/useModalFocus';
import type { AuthSession, EditorPreferences } from '../types/github';
import { IconClose, IconExternal, IconMoon, IconSun, IconTheme } from './Icons';

interface SettingsModalProps {
  session: AuthSession | null;
  oauthClientId?: string | null;
  preferences: EditorPreferences;
  effectiveWordWrap: boolean;
  activeThemeName: string;
  cachedPrCount: number;
  open: boolean;
  onChangePreferences: (next: EditorPreferences) => void;
  onOpenThemePicker: () => void;
  onToggleDayNight: () => void;
  onClearCache: () => void;
  onLogout: () => void;
  onClose: () => void;
}

export function SettingsModal({
  session,
  oauthClientId = null,
  preferences,
  effectiveWordWrap,
  activeThemeName,
  cachedPrCount,
  open,
  onChangePreferences,
  onOpenThemePicker,
  onToggleDayNight,
  onClearCache,
  onLogout,
  onClose,
}: SettingsModalProps) {
  function update<K extends keyof EditorPreferences>(key: K, value: EditorPreferences[K]) {
    onChangePreferences({ ...preferences, [key]: value });
  }

  const dialogRef = useModalFocus(open);
  if (!open) return null;

  return (
    <div
      className="dc-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="dc-modal dc-settings-modal"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="設定"
      >
        <div className="dc-modal-header">
          <h2>設定</h2>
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
        <div className="dc-modal-body">
          <section className="dc-settings-section">
            <span className="dc-sidebar-title">テーマ</span>
            <button
              type="button"
              className="dc-btn-secondary"
              style={{ justifyContent: 'space-between', minHeight: 38 }}
              onClick={onOpenThemePicker}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <IconTheme size={14} />
                <span>{activeThemeName}</span>
              </span>
              <span style={{ fontSize: 11, opacity: 0.75 }}>変更</span>
            </button>
            <button
              type="button"
              className="dc-btn-secondary"
              style={{ justifyContent: 'space-between', minHeight: 36 }}
              onClick={onToggleDayNight}
            >
              <span>昼 / 夜テーマを即切替</span>
              <span style={{ display: 'inline-flex', gap: 4 }}>
                <IconSun size={13} />
                <IconMoon size={13} />
              </span>
            </button>
          </section>

          <section className="dc-settings-section">
            <span className="dc-sidebar-title">エディタ表示</span>

            <label className="dc-settings-row">
              <span>文字サイズ ({preferences.fontSize}px)</span>
              <input
                type="range"
                min={11}
                max={18}
                step={1}
                value={preferences.fontSize}
                onChange={(e) => update('fontSize', Number(e.target.value))}
              />
            </label>

            <label className="dc-settings-row">
              <span>行間 ({preferences.lineHeight.toFixed(2)})</span>
              <input
                type="range"
                min={1.3}
                max={1.9}
                step={0.05}
                value={preferences.lineHeight}
                onChange={(e) => update('lineHeight', Number(e.target.value))}
              />
            </label>

            <label className="dc-settings-row">
              <span>行の折り返し (Wrap)</span>
              <input
                type="checkbox"
                checked={effectiveWordWrap}
                onChange={(e) =>
                  onChangePreferences({
                    ...preferences,
                    wordWrap: e.target.checked,
                    wordWrapCustomized: true,
                  })
                }
              />
            </label>

            <label className="dc-settings-row">
              <span>空白差分を無視</span>
              <input
                type="checkbox"
                checked={preferences.ignoreWhitespace}
                onChange={(e) => update('ignoreWhitespace', e.target.checked)}
              />
            </label>

            <label className="dc-settings-row">
              <span>タブを複数行で折り返す</span>
              <input
                type="checkbox"
                checked={Boolean(preferences.wrapTabs)}
                onChange={(e) => update('wrapTabs', e.target.checked)}
              />
            </label>

            <label className="dc-settings-row">
              <span>既定差分モード</span>
              <select
                className="dc-input"
                style={{ width: 'auto', minHeight: 30 }}
                value={preferences.diffModeOverride ?? 'auto'}
                onChange={(e) =>
                  update(
                    'diffModeOverride',
                    e.target.value === 'auto' ? null : (e.target.value as 'split' | 'unified'),
                  )
                }
              >
                <option value="auto">自動（画面幅）</option>
                <option value="split">Split</option>
                <option value="unified">Unified</option>
              </select>
            </label>
          </section>

          <section className="dc-settings-section">
            <span className="dc-sidebar-title">キーボードショートカット</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <div className="dc-settings-row"><span>次 / 前のハンク</span><span><kbd className="dc-kbd">j</kbd> / <kbd className="dc-kbd">k</kbd></span></div>
              <div className="dc-settings-row"><span>確認して次へ</span><kbd className="dc-kbd">v</kbd></div>
              <div className="dc-settings-row"><span>Split / Unified 切替</span><kbd className="dc-kbd">s</kbd></div>
              <div className="dc-settings-row"><span>テーマピッカー</span><kbd className="dc-kbd">t</kbd></div>
              <div className="dc-settings-row"><span>サイドバー開閉</span><kbd className="dc-kbd">Ctrl+B</kbd></div>
            </div>
          </section>

          <section className="dc-settings-section">
            <span className="dc-sidebar-title">オフラインキャッシュ</span>
            <div className="dc-settings-row">
              <span>保存済み PR</span>
              <span className="tabular-nums">{cachedPrCount} 件</span>
            </div>
            <button
              type="button"
              className="dc-btn-secondary"
              disabled={cachedPrCount === 0}
              onClick={onClearCache}
            >
              キャッシュを削除
            </button>
          </section>

          {session && (
            <section className="dc-settings-section">
              <span className="dc-sidebar-title">アカウント</span>
              <div className="dc-settings-row">
                <span>{session.user.login}</span>
                <span style={{ fontSize: 11, color: 'var(--vsc-description-fg)' }}>
                  {session.mode === 'demo'
                    ? 'デモモード'
                    : session.mode === 'pat'
                      ? 'PAT'
                      : session.mode === 'oauth'
                        ? 'GitHub OAuth'
                        : 'Device Flow'}
                </span>
              </div>
              {(session.mode === 'oauth' || session.mode === 'device') && (() => {
                const normalizedClientId =
                  typeof oauthClientId === 'string' ? oauthClientId.trim() : '';
                const orgAccessUrl = normalizedClientId
                  ? `https://github.com/settings/connections/applications/${encodeURIComponent(normalizedClientId)}`
                  : 'https://github.com/settings/applications';
                return (
                  <>
                    <a
                      href={orgAccessUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="dc-btn-secondary"
                      style={{
                        justifyContent: 'space-between',
                        minHeight: 38,
                        textDecoration: 'none',
                      }}
                    >
                      <span>Organization アクセスを管理</span>
                      <IconExternal size={13} />
                    </a>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 11.5,
                        lineHeight: 1.5,
                        color: 'var(--vsc-description-fg)',
                      }}
                    >
                      Organization の PR が表示されないときに許可を追加・変更できます。変更後、PR 一覧の更新（↻）で反映されます（承認制の Org はオーナー承認後）。
                    </p>
                  </>
                );
              })()}
              <button type="button" className="dc-btn-secondary" onClick={onLogout}>
                ログアウト
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
