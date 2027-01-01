import { useEffect, useState } from 'react';
import type { AuthServerConfig } from '../types/github';
import { IconDiffLogo, IconExternal, IconPullRequest, IconTheme } from './Icons';

interface AuthPanelProps {
  serverConfig: AuthServerConfig;
  activeThemeName: string;
  themeCount: number;
  loading: boolean;
  error: string | null;
  onLoginPat: (token: string) => Promise<void>;
  onStartDemo: () => void;
  onOpenThemePicker: () => void;
  onDeviceTokenReady: (token: string) => Promise<void>;
}

interface DeviceCodeState {
  device_code: string;
  user_code: string;
  verification_uri: string;
  interval: number;
}

export function AuthPanel({
  serverConfig,
  activeThemeName,
  themeCount,
  loading,
  error,
  onLoginPat,
  onStartDemo,
  onOpenThemePicker,
  onDeviceTokenReady,
}: AuthPanelProps) {
  const [pat, setPat] = useState('');
  const [device, setDevice] = useState<DeviceCodeState | null>(null);
  const [deviceError, setDeviceError] = useState<string | null>(null);

  useEffect(() => {
    if (!device) return;
    let cancelled = false;
    let timer = 0;
    let intervalMs = Math.max(5, device.interval ?? 5) * 1000;

    async function pollOnce() {
      if (cancelled) return;
      try {
        const res = await fetch('/api/auth/device/poll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_code: device!.device_code }),
        });
        const data = (await res.json()) as {
          access_token?: string;
          error?: string;
          error_description?: string;
        };
        if (cancelled) return;
        if (data.access_token) {
          setDevice(null);
          await onDeviceTokenReady(data.access_token);
          return;
        }
        if (data.error === 'slow_down') {
          intervalMs += 5000;
        } else if (data.error && data.error !== 'authorization_pending') {
          setDeviceError(data.error_description ?? data.error);
          setDevice(null);
          return;
        }
      } catch {
        // Keep polling transiently
      }
      if (!cancelled) {
        timer = window.setTimeout(pollOnce, intervalMs);
      }
    }

    timer = window.setTimeout(pollOnce, intervalMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [device, onDeviceTokenReady]);

  async function handleStartDeviceFlow() {
    setDeviceError(null);
    try {
      const res = await fetch('/api/auth/device/code', { method: 'POST' });
      const data = (await res.json()) as DeviceCodeState & { error?: string };
      if (!res.ok || !data.device_code) {
        setDeviceError(data.error ?? 'Device Flow を開始できませんでした。');
        return;
      }
      setDevice(data);
    } catch {
      setDeviceError('サーバーへの接続に失敗しました。');
    }
  }

  async function handleSubmitPat(e: React.FormEvent) {
    e.preventDefault();
    if (!pat.trim()) return;
    await onLoginPat(pat.trim());
  }

  const displayError = error ?? deviceError;

  return (
    <main className="dc-welcome">
      <div className="dc-welcome-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <IconDiffLogo size={28} />
          <h1 className="dc-welcome-title">DiffCode</h1>
        </div>
        <p className="dc-welcome-sub">
          AI が作った Pull Request を、Xiaomi Pad 7 や Android 端末でも PC の VS Code と同じ配色・視認性でレビューするための専用ワークベンチ。
        </p>
      </div>

      {displayError && (
        <div className="dc-error-banner" role="alert">
          <strong>ログインできませんでした</strong>
          <span>{displayError}</span>
        </div>
      )}

      <div className="dc-welcome-grid">
        <section className="dc-welcome-section">
          <h2>GitHub でログイン</h2>
          <p>
            自分のリポジトリやレビュー依頼された PR を取得して、閲覧・インラインコメント・レビュー送信ができます。
          </p>

          {serverConfig.oauthWebEnabled && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <a
                href="/api/auth/github/login"
                className="dc-btn-primary"
                style={{ textDecoration: 'none', minHeight: 40 }}
              >
                <IconPullRequest size={15} />
                <span>GitHub OAuth でログイン</span>
              </a>
              <span style={{ fontSize: 11.5, color: 'var(--vsc-description-fg)' }}>
                GitHub 本体のパスキー・2段階認証でそのままログインできます。
              </span>
            </div>
          )}

          {serverConfig.deviceFlowEnabled && !device && (
            <button
              type="button"
              className="dc-btn-secondary"
              style={{ minHeight: 40 }}
              onClick={handleStartDeviceFlow}
            >
              <span>デバイスコードでログイン</span>
            </button>
          )}

          {device && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="dc-device-code">{device.user_code}</div>
              <p style={{ fontSize: 12 }}>
                上記コードを GitHub の認可画面に入力してください。認可完了後に自動でログインします。
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <a
                  href={device.verification_uri}
                  target="_blank"
                  rel="noreferrer"
                  className="dc-btn-primary"
                  style={{ textDecoration: 'none', flex: 1 }}
                >
                  <span>認可ページを開く</span>
                  <IconExternal size={13} />
                </a>
                <button
                  type="button"
                  className="dc-btn-secondary"
                  onClick={() => setDevice(null)}
                >
                  キャンセル
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitPat} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="pat-input" style={{ fontSize: 12, fontWeight: 600 }}>
              Personal Access Token（PAT）
            </label>
            <input
              id="pat-input"
              type="password"
              className="dc-input"
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              placeholder="ghp_... または github_pat_..."
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className={serverConfig.oauthWebEnabled ? 'dc-btn-secondary' : 'dc-btn-primary'}
              style={{ minHeight: 40 }}
              disabled={loading || !pat.trim()}
            >
              {loading ? '確認中...' : 'PAT でログイン'}
            </button>
            <p style={{ fontSize: 11.5 }}>
              Classic PAT: <code>repo</code>・<code>read:user</code> / Fine-grained PAT:{' '}
              <code>Pull requests: Read &amp; write</code>・<code>Contents: Read</code>（ブラウザから GitHub API へ直接送信）。
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12 }}>
              <a
                href="https://github.com/settings/personal-access-tokens/new"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  minHeight: 36,
                  padding: '6px 2px',
                  color: 'var(--vsc-info-fg)',
                  textDecoration: 'none',
                }}
              >
                <span>Fine-grained PAT を作成</span>
                <IconExternal size={11} />
              </a>
              <a
                href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=DiffCode%20PR%20Reviewer"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  minHeight: 36,
                  padding: '6px 2px',
                  color: 'var(--vsc-info-fg)',
                  textDecoration: 'none',
                }}
              >
                <span>Classic PAT を作成</span>
                <IconExternal size={11} />
              </a>
            </div>
          </form>
        </section>

        <section className="dc-welcome-section">
          <h2>すぐに試す</h2>
          <p>
            認証を設定しなくても、TypeScript / Python / Rust を含む 3 本のサンプル AI 作成 PR で Side-by-Side 差分・リスク検知・VS Code テーマ切替を体験できます。
          </p>
          <button
            type="button"
            className="dc-btn-primary"
            style={{ minHeight: 44 }}
            onClick={onStartDemo}
          >
            デモ PR で試す
          </button>

          <div style={{ borderTop: '1px solid var(--vsc-sidebar-border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>現在のテーマ</span>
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
              <span style={{ fontSize: 11, opacity: 0.75 }}>{themeCount} テーマから切替</span>
            </button>
            <p style={{ fontSize: 11.5 }}>
              VS Code 標準 17 テーマ（Dark+ / Dark Modern / Light+ / High Contrast など）＋ Shiki 59 テーマ＋カスタム JSONC 取込に対応しています。
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
