import { useEffect, useState } from 'react';
import type { AuthServerConfig } from '../types/github';
import {
  IconChevronDown,
  IconChevronRight,
  IconDiffLogo,
  IconExternal,
  IconGitHub,
  IconTheme,
} from './Icons';

interface AuthPanelProps {
  serverConfig: AuthServerConfig;
  configLoading?: boolean;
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
  configLoading = false,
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
  const [altAuthOpen, setAltAuthOpen] = useState(false);

  // Auto-open the disclosure when a device code flow starts or errors, while still
  // letting the user manually collapse it afterwards.
  useEffect(() => {
    if (device || deviceError) {
      setAltAuthOpen(true);
    }
  }, [device, deviceError]);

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

  function handleToggleAltAuth() {
    setAltAuthOpen((prev) => {
      if (prev) setDeviceError(null);
      return !prev;
    });
  }

  function renderDeviceFlow(primaryButton: boolean) {
    if (device) {
      return (
        <div className="dc-device-panel">
          <div className="dc-device-code">{device.user_code}</div>
          <p className="dc-welcome-hint">
            上記コードを GitHub の認可画面に入力してください。認可完了後に自動でログインします。
          </p>
          <div className="dc-device-actions">
            <a
              href={device.verification_uri}
              target="_blank"
              rel="noreferrer"
              className="dc-btn-primary dc-welcome-cta"
            >
              <span>認可ページを開く</span>
              <IconExternal size={13} />
            </a>
            <button
              type="button"
              className="dc-btn-secondary dc-welcome-cancel"
              onClick={() => setDevice(null)}
            >
              キャンセル
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="dc-device-panel">
        <button
          type="button"
          className={`${primaryButton ? 'dc-btn-primary' : 'dc-btn-secondary'} dc-welcome-cta`}
          onClick={handleStartDeviceFlow}
        >
          <span>デバイスコードでログイン</span>
        </button>
        <p className="dc-welcome-hint">
          別端末や入力しづらい環境で、短いコードを入力して認証できます。
        </p>
      </div>
    );
  }

  function renderPatForm(primaryButton: boolean) {
    return (
      <form onSubmit={handleSubmitPat} className="dc-pat-form">
        <label htmlFor="pat-input" className="dc-pat-label">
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
          className={`${primaryButton ? 'dc-btn-primary' : 'dc-btn-secondary'} dc-welcome-cta`}
          disabled={loading || !pat.trim()}
        >
          {loading ? '確認中...' : 'PAT でログイン'}
        </button>
        <p className="dc-pat-note">
          Fine-grained PAT 推奨（<code>Pull requests: Read &amp; write</code>・<code>Contents: Read</code>）。Classic は <code>repo</code>・<code>read:user</code>。トークンは端末ブラウザ内のみに保存し、GitHub API へ直接送信します。
        </p>
        <div className="dc-pat-links">
          <a
            href="https://github.com/settings/personal-access-tokens/new"
            target="_blank"
            rel="noreferrer"
            className="dc-pat-link"
          >
            <span>Fine-grained PAT を作成</span>
            <IconExternal size={11} />
          </a>
          <a
            href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=DiffCode%20PR%20Reviewer"
            target="_blank"
            rel="noreferrer"
            className="dc-pat-link"
          >
            <span>Classic PAT を作成</span>
            <IconExternal size={11} />
          </a>
        </div>
      </form>
    );
  }

  function renderAltDisclosure(includeDeviceFlow: boolean) {
    const label = includeDeviceFlow
      ? 'その他のログイン方法（PAT / デバイスコード）'
      : 'その他のログイン方法（PAT）';

    return (
      <div className="dc-disclosure">
        <button
          type="button"
          className="dc-disclosure-toggle"
          aria-expanded={altAuthOpen}
          aria-controls="dc-alt-auth-panel"
          onClick={handleToggleAltAuth}
        >
          {altAuthOpen ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
          <span>{label}</span>
        </button>
        {altAuthOpen && (
          <div id="dc-alt-auth-panel" className="dc-disclosure-body">
            {includeDeviceFlow && (
              <>
                {renderDeviceFlow(false)}
                <div className="dc-disclosure-sep" aria-hidden="true" />
              </>
            )}
            {renderPatForm(false)}
          </div>
        )}
      </div>
    );
  }

  function renderLoginControls() {
    // OAuth 有効環境で /api/auth/config 応答前に PAT フォームが一瞬表示されるフラッシュを防ぐ。
    // 経緯: simplify-oauth-login-ui / テスト: avoids flashing pat form while auth config probe is pending
    if (configLoading) {
      return (
        <div
          className="dc-auth-loading"
          role="status"
          aria-busy="true"
          aria-label="ログイン方式を確認中"
        >
          <div className="dc-skeleton dc-auth-skeleton-cta" />
          <div className="dc-skeleton dc-auth-skeleton-line" />
        </div>
      );
    }

    if (serverConfig.oauthWebEnabled) {
      return (
        <div className="dc-auth-primary-stack">
          <a href="/api/auth/github/login" className="dc-btn-primary dc-welcome-cta">
            <IconGitHub size={16} />
            <span>GitHub でログイン</span>
          </a>
          <p className="dc-welcome-hint">
            GitHub 本体のパスキー・2 段階認証でそのままログインできます。
          </p>
          {renderAltDisclosure(serverConfig.deviceFlowEnabled)}
        </div>
      );
    }

    if (serverConfig.deviceFlowEnabled) {
      return (
        <div className="dc-auth-primary-stack">
          {renderDeviceFlow(true)}
          {renderAltDisclosure(false)}
        </div>
      );
    }

    return renderPatForm(true);
  }

  return (
    <main className="dc-welcome">
      <div className="dc-welcome-head">
        <div className="dc-welcome-brand">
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
        <section className="dc-welcome-primary" aria-labelledby="dc-login-heading">
          <div className="dc-welcome-section-head">
            <h2 id="dc-login-heading">GitHub にログイン</h2>
            <p className="dc-welcome-desc">
              リポジトリやレビュー依頼された PR を取得して、閲覧・インラインコメント・レビュー送信ができます。
            </p>
          </div>
          {renderLoginControls()}
        </section>

        <aside className="dc-welcome-aside" aria-label="クイック操作と外観">
          <div className="dc-welcome-aside-block">
            <h2>すぐに試す</h2>
            <p className="dc-welcome-desc">
              ログイン不要で、TypeScript / Python / Rust を含む 3 本のサンプル AI 作成 PR を体験できます。
            </p>
            <button
              type="button"
              className="dc-btn-secondary dc-welcome-cta"
              onClick={onStartDemo}
            >
              デモ PR で試す
            </button>
          </div>

          <div className="dc-welcome-aside-block">
            <h2>表示テーマ</h2>
            <button
              type="button"
              className="dc-btn-secondary dc-welcome-theme-btn"
              onClick={onOpenThemePicker}
            >
              <span className="dc-welcome-theme-name">
                <IconTheme size={14} />
                <span>{activeThemeName}</span>
              </span>
              <span className="dc-welcome-theme-count">{themeCount} テーマから切替</span>
            </button>
            <p className="dc-welcome-hint">
              VS Code 標準テーマ・人気テーマ・カスタムテーマの取り込みに対応しています。
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
