import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { App } from '../src/App';

describe('DiffCode app', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function enterDemo() {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: 'デモ PR で試す' });
    fireEvent.click(demoBtn);
    await screen.findByRole('heading', {
      name: 'feat: add retry queue and token refresh to sync worker',
    });
  }

  test('opens demo workspace with sample pull requests', async () => {
    await enterDemo();
    expect(screen.getByText('AI レビュー要約（ローカル差分解析）')).toBeInTheDocument();
    expect(document.documentElement.dataset.themeId).toBe('dark-plus');
  });

  test('switches between pull requests and shows overview', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: 'Pull Requests' }));
    const pyPr = await screen.findByText('refactor: stream embeddings batching with asyncio semaphore');
    fireEvent.click(pyPr);
    await screen.findByText('pipeline/embedder.py');
  });

  test('filters file tree by risk flags in ui', async () => {
    await enterDemo();
    const sidebar = screen.getByLabelText('サイドバー');
    const riskFilterBtn = await within(sidebar).findByRole('button', { name: /リスク \(/ });
    fireEvent.click(riskFilterBtn);
    expect(within(sidebar).getByText('tokenRefresh.ts')).toBeInTheDocument();
    expect(within(sidebar).queryByText('package-lock.json')).not.toBeInTheDocument();
  });

  test('toggles split and unified diff modes', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));
    const unifiedBtn = screen.getByRole('button', { name: 'Unified' });
    fireEvent.click(unifiedBtn);
    expect(unifiedBtn).toHaveAttribute('aria-pressed', 'true');
    const splitBtn = screen.getByRole('button', { name: 'Split' });
    fireEvent.click(splitBtn);
    expect(splitBtn).toHaveAttribute('aria-pressed', 'true');
  });

  test('switches theme from dark plus to light plus via picker', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: /テーマ変更:/ }));
    const search = await screen.findByLabelText('テーマを検索');
    fireEvent.change(search, { target: { value: 'Light+' } });
    fireEvent.click(await screen.findByRole('option', { name: /Light\+/ }));
    await waitFor(() => {
      expect(document.documentElement.dataset.themeId).toBe('light-plus');
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'VS Code テーマを選択' })).not.toBeInTheDocument();
  });

  test('marks current file viewed and advances to next file', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));
    expect(screen.getByText('0/6 (0%)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '確認済みにして次のファイルへ' }));
    await waitFor(() => {
      expect(screen.getByText('1/6 (17%)')).toBeInTheDocument();
    });
  });

  test('drafts inline comment and opens review submit modal', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));
    const addCommentBtn = await screen.findByRole('button', { name: '行 10 にコメント' });
    fireEvent.click(addCommentBtn);
    const input = await screen.findByLabelText('インラインコメント入力');
    fireEvent.change(input, { target: { value: 'ここでジッターを追加したいです' } });
    fireEvent.click(screen.getByRole('button', { name: '下書きに追加' }));

    const submitBtn = await screen.findByRole('button', { name: /レビューを送信（下書き 1 件）/ });
    fireEvent.click(submitBtn);
    const dialog = await screen.findByRole('dialog', { name: 'レビューを送信' });
    expect(within(dialog).getByText('ここでジッターを追加したいです')).toBeInTheDocument();
  });

  test('supports keyboard shortcuts outside text inputs', async () => {
    await enterDemo();
    fireEvent.keyDown(window, { key: 't' });
    expect(await screen.findByRole('dialog', { name: 'VS Code テーマを選択' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'VS Code テーマを選択' })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 's' });
    expect(screen.getByRole('button', { name: 'Unified' })).toHaveAttribute('aria-pressed', 'true');

    // Modifier shortcuts (Ctrl+T / Cmd+S) must NOT be hijacked
    fireEvent.keyDown(window, { key: 't', ctrlKey: true });
    expect(screen.queryByRole('dialog', { name: 'VS Code テーマを選択' })).not.toBeInTheDocument();
  });

  test('collapses pat and device flow behind disclosure when oauth web is enabled', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ oauthWebEnabled: true, deviceFlowEnabled: true, demoEnabled: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);
    const oauthLink = await screen.findByRole('link', { name: 'GitHub でログイン' });
    expect(oauthLink).toHaveAttribute('href', '/api/auth/github/login');
    expect(screen.queryByLabelText('Personal Access Token（PAT）')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'デバイスコードでログイン' })).not.toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: /その他のログイン方法/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Personal Access Token（PAT）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'デバイスコードでログイン' })).toBeInTheDocument();
  });

  test('shows pat form immediately without disclosure when oauth is disabled', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ oauthWebEnabled: false, deviceFlowEnabled: false, demoEnabled: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);
    expect(await screen.findByLabelText('Personal Access Token（PAT）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PAT でログイン' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fine-grained PAT を作成' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /その他のログイン方法/ })).not.toBeInTheDocument();
  });

  test('shows device flow upfront and collapses pat when only device flow is enabled', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ oauthWebEnabled: false, deviceFlowEnabled: true, demoEnabled: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);
    expect(await screen.findByRole('button', { name: 'デバイスコードでログイン' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Personal Access Token（PAT）')).not.toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: /その他のログイン方法/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByLabelText('Personal Access Token（PAT）')).toBeInTheDocument();
  });

  test('avoids flashing pat form while auth config probe is pending', async () => {
    let resolveFetch: (res: Response) => void = () => {};
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<App />);
    expect(screen.getByRole('status', { name: 'ログイン方式を確認中' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Personal Access Token（PAT）')).not.toBeInTheDocument();

    resolveFetch(
      new Response(
        JSON.stringify({ oauthWebEnabled: true, deviceFlowEnabled: false, demoEnabled: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    expect(await screen.findByRole('link', { name: 'GitHub でログイン' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Personal Access Token（PAT）')).not.toBeInTheDocument();
  });

  test('auto-expands disclosure on device error and allows manual collapse', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/config')) {
        return new Response(
          JSON.stringify({ oauthWebEnabled: true, deviceFlowEnabled: true, demoEnabled: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/auth/device/code')) {
        return new Response(JSON.stringify({ error: 'Device Flow error' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    render(<App />);
    const toggle = await screen.findByRole('button', { name: /その他のログイン方法/ });
    fireEvent.click(toggle);
    fireEvent.click(await screen.findByRole('button', { name: 'デバイスコードでログイン' }));

    expect(await screen.findByText('Device Flow error')).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Device Flow error')).not.toBeInTheDocument();
  });

  test('falls back to pat form when auth config fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));

    render(<App />);
    expect(await screen.findByLabelText('Personal Access Token（PAT）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PAT でログイン' })).toBeInTheDocument();
  });

  test('does not render drawer backdrop while signed out on narrow viewport', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 393 });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no server'));

    render(<App />);
    await screen.findByRole('button', { name: 'PRs' });
    fireEvent.click(screen.getByRole('button', { name: 'PRs' }));
    expect(document.querySelector('.dc-sidebar-backdrop')).toBeNull();
    expect(await screen.findByText('先に GitHub へログインするか、デモ PR でお試しください')).toBeInTheDocument();
  });

  test('shows github organization access link in settings for oauth session', async () => {
    window.localStorage.setItem(
      'diffcode.authSession',
      JSON.stringify({
        mode: 'oauth',
        token: 'gho_test_token',
        user: { login: 'kamahir0', name: 'Test User', avatarUrl: '', htmlUrl: 'https://github.com/kamahir0' },
        createdAt: '2027-01-01T00:00:00.000Z',
      }),
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/config')) {
        return new Response(
          JSON.stringify({
            oauthWebEnabled: true,
            deviceFlowEnabled: true,
            demoEnabled: true,
            oauthClientId: 'Ov23testClientId',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.github.com/search/issues')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    const { unmount } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '設定とアカウント' }));
    const link = await screen.findByRole('link', { name: 'Organization アクセスを管理' });
    expect(link).toHaveAttribute(
      'href',
      'https://github.com/settings/connections/applications/Ov23testClientId',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
    unmount();

    // Device Flow session without oauthClientId falls back to Authorized OAuth Apps list
    window.localStorage.setItem(
      'diffcode.authSession',
      JSON.stringify({
        mode: 'device',
        token: 'gho_device_token',
        user: { login: 'kamahir0', name: 'Test User', avatarUrl: '', htmlUrl: 'https://github.com/kamahir0' },
        createdAt: '2027-01-01T00:00:00.000Z',
      }),
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/config')) {
        return new Response(
          JSON.stringify({
            oauthWebEnabled: false,
            deviceFlowEnabled: true,
            demoEnabled: true,
            oauthClientId: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.github.com/search/issues')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });
    const deviceView = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '設定とアカウント' }));
    const fallbackLink = await screen.findByRole('link', { name: 'Organization アクセスを管理' });
    expect(fallbackLink).toHaveAttribute('href', 'https://github.com/settings/applications');
    deviceView.unmount();

    // PAT session must not show the GitHub OAuth Organization access link
    window.localStorage.setItem(
      'diffcode.authSession',
      JSON.stringify({
        mode: 'pat',
        token: 'ghp_test_token',
        user: { login: 'kamahir0', name: 'Test User', avatarUrl: '', htmlUrl: 'https://github.com/kamahir0' },
        createdAt: '2027-01-01T00:00:00.000Z',
      }),
    );
    const patView = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '設定とアカウント' }));
    expect(screen.queryByRole('link', { name: 'Organization アクセスを管理' })).not.toBeInTheDocument();
    patView.unmount();

    // Demo mode must not show the GitHub OAuth Organization access link
    window.localStorage.clear();
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'デモ PR で試す' }));
    await screen.findByRole('heading', {
      name: 'feat: add retry queue and token refresh to sync worker',
    });
    fireEvent.click(screen.getByRole('button', { name: '設定とアカウント' }));
    expect(screen.queryByRole('link', { name: 'Organization アクセスを管理' })).not.toBeInTheDocument();
  });
});
