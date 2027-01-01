import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { App } from '../src/App';
import { FileTreeSidebar } from '../src/components/FileTreeSidebar';
import { DEMO_PRS } from '../src/lib/demoData';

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
    expect(screen.queryByText('AI レビュー要約（ローカル差分解析）')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '説明' })).toBeInTheDocument();
    expect(document.documentElement.dataset.themeId).toBe('dark-plus');
  });

  test('switches between pull requests and shows overview', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: 'Pull Requests' }));
    const pyPr = await screen.findByText('refactor: stream embeddings batching with asyncio semaphore');
    fireEvent.click(pyPr);
    await screen.findByRole('heading', {
      name: 'refactor: stream embeddings batching with asyncio semaphore',
    });
    expect(screen.getByRole('tab', { name: /Overview/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: /embedder\.py/ })).not.toBeInTheDocument();
  });

  test('does not pre-open a file tab when opening a pull request', async () => {
    await enterDemo();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveTextContent('Overview');
  });

  test('hides status letters and shows clean file icons', async () => {
    await enterDemo();
    expect(document.querySelectorAll('.dc-status-letter')).toHaveLength(0);
    const sidebar = within(screen.getByLabelText('サイドバー'));
    expect(sidebar.getByText('package.json')).toBeInTheDocument();
    expect(document.querySelector('.dc-seti-icon')).not.toBeNull();
  });

  test('colors filenames by git status without status letters', async () => {
    await enterDemo();
    expect(document.querySelectorAll('.dc-status-letter')).toHaveLength(0);
    const sidebar = within(screen.getByLabelText('サイドバー'));
    const added = sidebar.getByText('tokenRefresh.ts');
    const modified = sidebar.getByText('syncQueue.ts');
    expect(added).toHaveClass('dc-name-added');
    expect(modified).toHaveClass('dc-name-modified');

    fireEvent.click(added);
    const addedTab = screen.getByRole('tab', { name: /tokenRefresh\.ts/ });
    expect(addedTab.querySelector('.dc-tab-name')).toHaveClass('dc-name-added');
  });

  test('supports vscode style preview tab replace and pin', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));

    // First click opens tokenRefresh.ts as preview (italic)
    fireEvent.click(sidebar.getByText('tokenRefresh.ts'));
    let previewTab = screen.getByRole('tab', { name: /tokenRefresh\.ts/ });
    expect(previewTab.querySelector('.dc-tab-name')).toHaveClass('is-preview');

    // Clicking another file replaces the preview tab instead of accumulating tabs
    fireEvent.click(sidebar.getByText('syncQueue.ts'));
    expect(screen.queryByRole('tab', { name: /tokenRefresh\.ts/ })).not.toBeInTheDocument();
    previewTab = screen.getByRole('tab', { name: /syncQueue\.ts/ });
    expect(previewTab.querySelector('.dc-tab-name')).toHaveClass('is-preview');

    // Clicking the same file again pins it (removes italic)
    fireEvent.click(sidebar.getByText('syncQueue.ts'));
    expect(screen.getByRole('tab', { name: /syncQueue\.ts/ }).querySelector('.dc-tab-name')).not.toHaveClass('is-preview');

    // Opening a third file keeps the pinned tab and opens the new file as preview
    fireEvent.click(sidebar.getByText('package.json'));
    expect(screen.getByRole('tab', { name: /syncQueue\.ts/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /package\.json/ }).querySelector('.dc-tab-name')).toHaveClass('is-preview');
  });

  test('pins preview tab when clicking the tab itself', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    fireEvent.click(sidebar.getByText('tokenRefresh.ts'));
    const tab = screen.getByRole('tab', { name: /tokenRefresh\.ts/ });
    expect(tab.querySelector('.dc-tab-name')).toHaveClass('is-preview');

    fireEvent.click(tab);
    expect(screen.getByRole('tab', { name: /tokenRefresh\.ts/ }).querySelector('.dc-tab-name')).not.toHaveClass('is-preview');

    fireEvent.click(sidebar.getByText('syncQueue.ts'));
    expect(screen.getByRole('tab', { name: /tokenRefresh\.ts/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /syncQueue\.ts/ }).querySelector('.dc-tab-name')).toHaveClass('is-preview');
  });

  test('removes proprietary risk ui while keeping hide generated toggle', async () => {
    await enterDemo();
    expect(screen.queryByText('AI レビュー要約（ローカル差分解析）')).not.toBeInTheDocument();
    expect(screen.queryByText('要注意')).not.toBeInTheDocument();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    fireEvent.click(sidebar.getByRole('button', { name: /絞り込み/ }));
    expect(sidebar.queryByRole('button', { name: /リスク/ })).not.toBeInTheDocument();
    const hideGen = sidebar.getByRole('checkbox', { name: /生成物隠す/ });
    expect(sidebar.getByText('package-lock.json')).toBeInTheDocument();
    fireEvent.click(hideGen);
    expect(sidebar.queryByText('package-lock.json')).not.toBeInTheDocument();
  });

  test('shows watermark and shortcuts when all tabs are closed', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    fireEvent.click(sidebar.getByText('package.json'));
    fireEvent.click(screen.getByRole('button', { name: /Overview タブを閉じる/ }));
    fireEvent.click(screen.getByRole('button', { name: /package\.json タブを閉じる/ }));
    expect(await screen.findByText('開いているタブがありません')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '開いているタブはありません' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overview を開く' })).toBeInTheDocument();
  });

  test('supports quick open tab cycling and tab close shortcuts', async () => {
    await enterDemo();
    // Open Quick Open with Cmd/Ctrl+P and open a file
    fireEvent.keyDown(window, { key: 'p', ctrlKey: true });
    const dialog = await screen.findByRole('dialog', { name: 'ファイルをクイックオープン' });
    const input = within(dialog).getByRole('searchbox', { name: 'ファイル検索' });
    fireEvent.change(input, { target: { value: 'package.json' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'ファイルをクイックオープン' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: /package\.json/ })).toHaveAttribute('aria-selected', 'true');

    // Single-key w and Alt+ArrowLeft must not fire inside inputs
    const sidebar = within(screen.getByLabelText('サイドバー'));
    fireEvent.click(sidebar.getByRole('button', { name: /絞り込み/ }));
    const search = sidebar.getByRole('searchbox', { name: 'ファイル名・パスで検索' });
    fireEvent.keyDown(search, { key: 'w' });
    fireEvent.keyDown(search, { key: 'ArrowLeft', altKey: true });
    expect(screen.getByRole('tab', { name: /package\.json/ })).toHaveAttribute('aria-selected', 'true');

    // Cycle tabs with [ and ]
    fireEvent.keyDown(window, { key: '[' });
    expect(screen.getByRole('tab', { name: /package\.json/ })).toHaveAttribute('aria-selected', 'false');
    fireEvent.keyDown(window, { key: ']' });
    expect(screen.getByRole('tab', { name: /package\.json/ })).toHaveAttribute('aria-selected', 'true');

    // Close active tab with macOS Option+W (key may be '∑', code is 'KeyW')
    fireEvent.keyDown(window, { key: '∑', code: 'KeyW', altKey: true });
    expect(screen.queryByRole('tab', { name: /package\.json/ })).not.toBeInTheDocument();

    // Closing Overview while another tab is still open can be recovered via sidebar Overview button
    fireEvent.click(screen.getByRole('button', { name: /Overview タブを閉じる/ }));
    expect(screen.queryByRole('tab', { name: /Overview/ })).not.toBeInTheDocument();
    fireEvent.click(sidebar.getByRole('button', { name: 'Overview' }));
    expect(screen.getByRole('tab', { name: /Overview/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('resizes resets and persists sidebar width', async () => {
    await enterDemo();
    const sidebar = screen.getByLabelText('サイドバー');
    const resizer = screen.getByRole('separator', { name: 'サイドバーの幅を調整' });
    expect(resizer).toHaveAttribute('aria-valuenow', '284');

    fireEvent.keyDown(resizer, { key: 'ArrowRight' });
    expect(resizer).toHaveAttribute('aria-valuenow', '300');
    expect(sidebar).toHaveStyle({ width: '300px' });

    fireEvent.keyDown(resizer, { key: 'End' });
    expect(resizer).toHaveAttribute('aria-valuenow', '520');
    fireEvent.keyDown(resizer, { key: 'Home' });
    expect(resizer).toHaveAttribute('aria-valuenow', '200');

    fireEvent.doubleClick(resizer);
    expect(resizer).toHaveAttribute('aria-valuenow', '284');
    expect(JSON.parse(window.localStorage.getItem('diffcode.preferences') ?? '{}').sidebarWidth).toBe(284);
  });

  test('shows file search results regardless of collapsed folders', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    fireEvent.click(sidebar.getByRole('button', { name: /絞り込み/ }));
    const search = sidebar.getByRole('searchbox', { name: 'ファイル名・パスで検索' });
    fireEvent.change(search, { target: { value: 'src/worker' } });
    expect(sidebar.getByText('tokenRefresh.ts')).toBeInTheDocument();
    expect(sidebar.getByText('syncQueue.ts')).toBeInTheDocument();
    expect(sidebar.queryByText('useSyncStatus.ts')).not.toBeInTheDocument();
    expect(sidebar.getByRole('status')).toHaveTextContent('2件');
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(sidebar.getByRole('button', { name: /worker/, expanded: true }));
    expect(sidebar.queryByText('tokenRefresh.ts')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'TOKEN' } });
    expect(sidebar.getByText('tokenRefresh.ts')).toBeInTheDocument();
    expect(sidebar.queryByText('syncQueue.ts')).not.toBeInTheDocument();
    expect(sidebar.getByRole('status')).toHaveTextContent('1件');

    fireEvent.change(search, { target: { value: 'unknown-file' } });
    expect(sidebar.getByRole('status')).toHaveTextContent('0件');
    expect(sidebar.queryByText('tokenRefresh.ts')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: '' } });
    expect(sidebar.queryByText('tokenRefresh.ts')).not.toBeInTheDocument();
    expect(sidebar.getByText('package.json')).toBeInTheDocument();
  });

  test('hides filter controls by default and preserves active filters', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    const toggle = sidebar.getByRole('button', { name: /絞り込み/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(sidebar.queryByRole('group', { name: 'ファイルフィルタ' })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    fireEvent.change(sidebar.getByRole('searchbox'), { target: { value: 'token' } });
    fireEvent.click(toggle);
    expect(sidebar.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(sidebar.getByText('tokenRefresh.ts')).toBeInTheDocument();
    expect(sidebar.queryByText('syncQueue.ts')).not.toBeInTheDocument();
    expect(sidebar.getByRole('status')).toHaveTextContent('1件');
    fireEvent.click(toggle);
    expect(sidebar.getByRole('searchbox')).toHaveValue('token');
  });

  test('collapses fully viewed folders by default and allows reopening', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    const folder = sidebar.getByRole('button', { name: /worker/, expanded: true });
    fireEvent.click(sidebar.getByRole('button', { name: 'src/worker フォルダを一括で確認済みにする' }));
    expect(folder).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar.queryByText('tokenRefresh.ts')).not.toBeInTheDocument();
    fireEvent.click(folder);
    expect(sidebar.getByText('tokenRefresh.ts')).toBeInTheDocument();
    fireEvent.click(sidebar.getByRole('button', { name: 'tokenRefresh.ts を未確認に戻す' }));
    expect(folder).toHaveAttribute('aria-expanded', 'true');
  });

  test('uses the full folder for viewed counts even when filters hide files', () => {
    const files = [
      { ...DEMO_PRS[0].files[0], filename: 'folder/a.ts' },
      { ...DEMO_PRS[0].files[1], filename: 'folder/b.md' },
    ];
    const onSetFilesViewed = vi.fn();
    const props = {
      hasActivePr: true,
      files,
      analyses: new Map(),
      activeFile: null,
      viewedSet: new Set(['folder/a.ts']),
      viewMode: 'tree' as const,
      hideGenerated: false,
      selectedExtensions: ['.ts'],
      isDrawer: false,
      onToggleViewMode: vi.fn(),
      onToggleHideGenerated: vi.fn(),
      onChangeSelectedExtensions: vi.fn(),
      onSelectFile: vi.fn(),
      onToggleViewed: vi.fn(),
      onSetFilesViewed,
      onOpenPrList: vi.fn(),
      onCloseDrawer: vi.fn(),
    };
    const { rerender } = render(<FileTreeSidebar {...props} />);
    const folder = screen.getByRole('button', { name: /folder.*1\/2/, expanded: true });
    expect(folder).toBeInTheDocument();
    expect(screen.getByText('a.ts')).toBeInTheDocument();
    expect(screen.queryByText('b.md')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'folder フォルダを一括で確認済みにする' }));
    expect(onSetFilesViewed).toHaveBeenCalledWith(['folder/a.ts', 'folder/b.md'], true);
    rerender(<FileTreeSidebar {...props} viewedSet={new Set(['folder/a.ts', 'folder/b.md'])} />);
    expect(folder).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes the theme dialog before a background extension list on Escape', async () => {
    await enterDemo();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    fireEvent.click(sidebar.getByRole('button', { name: /絞り込み/ }));
    fireEvent.click(sidebar.getByRole('button', { name: /拡張子フィルタ: All/ }));
    fireEvent.keyDown(window, { key: 't' });
    const theme = screen.getByRole('dialog', { name: 'VS Code テーマを選択' });
    expect(within(theme).getByRole('searchbox')).toHaveFocus();
    fireEvent.keyDown(within(theme).getByRole('searchbox'), { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'VS Code テーマを選択' })).not.toBeInTheDocument();
    expect(sidebar.getByRole('region', { name: '拡張子選択一覧' })).toBeInTheDocument();
  });

  test('opens settings and theme as dialogs without focusing search', async () => {
    await enterDemo();
    const sidebar = screen.getByLabelText('サイドバー');
    fireEvent.click(screen.getByRole('button', { name: '設定とアカウント' }));
    const settings = screen.getByRole('dialog', { name: '設定' });
    expect(screen.getByLabelText('サイドバー')).toBe(sidebar);
    fireEvent.click(within(settings).getByRole('button', { name: /Dark\+.*変更/ }));
    const theme = screen.getByRole('dialog', { name: 'VS Code テーマを選択' });
    expect(document.activeElement).toBe(theme);
    expect(within(theme).getByRole('searchbox')).not.toHaveFocus();
    expect(screen.queryByRole('dialog', { name: '設定' })).not.toBeInTheDocument();
    fireEvent.click(within(theme).getByRole('button', { name: '閉じる' }));
    expect(screen.getByRole('dialog', { name: '設定' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: '設定' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('サイドバー')).toBe(sidebar);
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

    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));
    const modeGroup = screen.getByRole('group', { name: '差分表示モード' });
    fireEvent.keyDown(window, { key: 's' });
    expect(within(modeGroup).getByRole('button', { name: 'Unified' })).toHaveAttribute('aria-pressed', 'true');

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

  test('hides unauthenticated navigation controls on welcome screen', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 393 });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no server'));

    render(<App />);
    expect(await screen.findByLabelText('Personal Access Token（PAT）')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'サイドバーを開く' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('メインナビゲーション')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('アクティビティバー')).not.toBeInTheDocument();
    expect(document.querySelector('.dc-sidebar-backdrop')).toBeNull();
  });

  test('hides split unified toggle on overview and shows on diff file', async () => {
    await enterDemo();
    expect(screen.queryByRole('button', { name: 'Split' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unified' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));
    const modeGroup = screen.getByRole('group', { name: '差分表示モード' });
    expect(within(modeGroup).getByRole('button', { name: 'Split' })).toBeInTheDocument();
    expect(within(modeGroup).getByRole('button', { name: 'Unified' })).toBeInTheDocument();
  });

  test('preserves inline comment draft across line switches and toggles same line', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));

    const line10Btn = await screen.findByRole('button', { name: '行 10 にコメント' });
    fireEvent.click(line10Btn);
    const input10 = await screen.findByLabelText('インラインコメント入力');
    fireEvent.change(input10, { target: { value: '書きかけのコメント' } });

    // Switch to another line and come back — draft must still be preserved
    fireEvent.click(screen.getByRole('button', { name: '行 11 にコメント' }));
    expect(screen.getByLabelText('インラインコメント入力')).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: '行 10 にコメント' }));
    expect(screen.getByLabelText('インラインコメント入力')).toHaveValue('書きかけのコメント');

    // Re-tapping the same line closes the composer
    fireEvent.click(screen.getByRole('button', { name: '行 10 にコメント' }));
    expect(screen.queryByLabelText('インラインコメント入力')).not.toBeInTheDocument();
  });

  test('filters repositories and preserves repo tab breadcrumb on selection', async () => {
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
          JSON.stringify({ oauthWebEnabled: true, deviceFlowEnabled: true, demoEnabled: true, oauthClientId: 'Ov23cid' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.github.com/user/repos')) {
        return new Response(
          JSON.stringify([
            { full_name: 'kamahir0/rv-code', owner: { login: 'kamahir0' }, name: 'rv-code', description: 'PR reviewer', private: false, open_issues_count: 1, updated_at: '2027-01-01T00:00:00Z', language: 'TypeScript' },
            { full_name: 'kamahir0/notes', owner: { login: 'kamahir0' }, name: 'notes', description: 'personal memo', private: true, open_issues_count: 0, updated_at: '2027-01-01T00:00:00Z', language: null },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/repos/kamahir0/rv-code/pulls')) {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('api.github.com/search/issues')) {
        return new Response(JSON.stringify({ items: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('{}', { status: 404 });
    });

    render(<App />);
    const repoTab = await screen.findByRole('tab', { name: 'リポジトリ' });
    fireEvent.click(repoTab);

    expect(await screen.findByText('kamahir0/rv-code')).toBeInTheDocument();
    expect(screen.getByText('kamahir0/notes')).toBeInTheDocument();

    const filterInput = screen.getByLabelText('リポジトリを絞り込む');
    fireEvent.change(filterInput, { target: { value: 'rv-code' } });
    expect(screen.getByText('kamahir0/rv-code')).toBeInTheDocument();
    expect(screen.queryByText('kamahir0/notes')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('kamahir0/rv-code'));
    expect(await screen.findByRole('button', { name: 'リポジトリ一覧' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'リポジトリ' })).toHaveAttribute('aria-selected', 'true');
  });

  test('prevents empty comment or request changes review submission', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: /レビューを送信/ }));
    const dialog = await screen.findByRole('dialog', { name: 'レビューを送信' });

    const submitBtn = within(dialog).getByRole('button', { name: 'デモレビューを確定' });
    expect(submitBtn).toBeDisabled();

    fireEvent.click(within(dialog).getByLabelText(/Request changes/));
    expect(submitBtn).toBeDisabled();

    fireEvent.click(within(dialog).getByLabelText(/Approve/));
    expect(submitBtn).toBeEnabled();
  });

  test('disables hunk buttons when only one hunk exists and switches final cta to submit review', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));

    // Demo PR #142 syncQueue.ts has only 1 hunk
    expect(screen.getByRole('button', { name: '前のハンクへ' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '次のハンクへ' })).toBeDisabled();

    // Mark all 6 files viewed via CommuteNavBar
    const toolbar = screen.getByRole('toolbar', { name: 'レビュー操作' });
    for (let i = 0; i < 6; i++) {
      fireEvent.click(
        within(toolbar).getByRole('button', { name: /確認済みにして次のファイルへ|確認済みにする/ }),
      );
    }

    const submitCta = await within(toolbar).findByRole('button', { name: 'レビュー送信へ' });
    fireEvent.click(submitCta);
    expect(await screen.findByRole('dialog', { name: 'レビューを送信' })).toBeInTheDocument();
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

  test('renders added file in full width single pane even in split mode', async () => {
    await enterDemo();
    const sidebar = screen.getByLabelText('サイドバー');
    fireEvent.click(await within(sidebar).findByText('tokenRefresh.ts'));

    await waitFor(() => expect(document.querySelector('.dc-diff-table.is-single-pane')).not.toBeNull());
    expect(screen.queryByText('新規・全幅')).not.toBeInTheDocument();
    expect(screen.queryByText('削除・全幅')).not.toBeInTheDocument();
    expect(document.querySelector('.dc-diff-table.is-single-pane')).not.toBeNull();
    expect(document.querySelector('.dc-diff-table.is-split')).toBeNull();
  });

  test('toggles folder bulk viewed state and filters files by extension checklist', async () => {
    await enterDemo();
    const sidebar = screen.getByLabelText('サイドバー');

    const bulkBtn = await within(sidebar).findByRole('button', {
      name: 'src/worker フォルダを一括で確認済みにする',
    });
    fireEvent.click(bulkBtn);
    expect(await within(sidebar).findByText('2/6 (33%)')).toBeInTheDocument();
    fireEvent.click(within(sidebar).getByRole('button', { name: /worker/, expanded: false }));
    fireEvent.click(within(sidebar).getByRole('button', { name: /絞り込み/ }));
    fireEvent.click(within(sidebar).getByRole('button', { name: /拡張子フィルタ: All/ }));
    const checklist = within(sidebar).getByRole('region', { name: '拡張子選択一覧' });
    const allCheckbox = within(checklist).getByRole('checkbox', { name: /^All/ });
    const tsCheckbox = within(checklist).getByRole('checkbox', { name: /^\.ts/ });
    const jsonCheckbox = within(checklist).getByRole('checkbox', { name: /^\.json/ });

    // Default: All checked
    expect(allCheckbox).toBeChecked();
    expect(within(sidebar).getByText('package.json')).toBeInTheDocument();

    // Selecting .ts unchecks All and hides .json files
    fireEvent.click(tsCheckbox);
    expect(allCheckbox).not.toBeChecked();
    expect(tsCheckbox).toBeChecked();
    expect(within(sidebar).queryByText('package.json')).not.toBeInTheDocument();
    expect(within(sidebar).getByText('syncQueue.ts')).toBeInTheDocument();

    // Selecting .json adds it alongside .ts
    fireEvent.click(jsonCheckbox);
    expect(within(sidebar).getByText('package.json')).toBeInTheDocument();

    // Unchecking both automatically restores All
    fireEvent.click(tsCheckbox);
    fireEvent.click(jsonCheckbox);
    expect(allCheckbox).toBeChecked();
  });

  test('hides statusbar footer and places diff controls in tabbar', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));

    expect(screen.queryByLabelText('ステータスバー')).not.toBeInTheDocument();
    const tabbar = document.querySelector('.dc-tabbar');
    expect(tabbar).not.toBeNull();
    expect(within(tabbar as HTMLElement).getByRole('button', { name: 'Split' })).toBeInTheDocument();
    expect(within(tabbar as HTMLElement).queryByRole('checkbox', { name: '折り返し' })).not.toBeInTheDocument();
    expect(within(tabbar as HTMLElement).getByRole('checkbox', { name: '空白無視' })).toBeInTheDocument();
    expect(document.querySelector('.dc-diff-header')).toBeNull();
  });

  test('scrolls active tab into view and toggles wrapped tabs setting', async () => {
    const scrollIntoViewMock = vi.fn();
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoViewMock;
    try {
      await enterDemo();
      const sidebar = within(screen.getByLabelText('サイドバー'));
      fireEvent.click(sidebar.getByText('tokenRefresh.ts'));

      expect(scrollIntoViewMock).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });

      const tabbar = document.querySelector('.dc-tabbar') as HTMLElement;
      expect(tabbar).not.toHaveClass('is-wrapped');
      expect(within(tabbar).queryByRole('checkbox', { name: '折り返し' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '設定とアカウント' }));
      const settingsDialog = await screen.findByRole('dialog', { name: '設定' });
      expect(within(settingsDialog).getByRole('checkbox', { name: /行の折り返し/ })).toBeInTheDocument();
      const wrapTabsToggle = within(settingsDialog).getByRole('checkbox', { name: 'タブを複数行で折り返す' });
      expect(wrapTabsToggle).not.toBeChecked();
      fireEvent.click(wrapTabsToggle);

      expect(wrapTabsToggle).toBeChecked();
      expect(tabbar).toHaveClass('is-wrapped');
      expect(JSON.parse(window.localStorage.getItem('diffcode.preferences') ?? '{}').wrapTabs).toBe(true);
    } finally {
      Element.prototype.scrollIntoView = originalScrollIntoView;
    }
  });

  test('renders full file context by default and toggles diff only mode', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: '差分を読み始める' }));

    // Full file demo source includes trailing createSyncQueue() helper outside the original patch hunk
    expect((await screen.findAllByText(/createSyncQueue/)).length).toBeGreaterThan(0);
    expect(screen.getByRole('slider', { name: /差分マップ/ })).toBeInTheDocument();

    const fullToggle = screen.getByRole('checkbox', { name: '全体表示' });
    expect(fullToggle).toBeChecked();
    fireEvent.click(fullToggle);
    expect(fullToggle).not.toBeChecked();
    expect(screen.queryAllByText(/createSyncQueue/)).toHaveLength(0);
  });

  test('opens commit diff from overview and returns to full pr', async () => {
    await enterDemo();
    const commitBtn = screen.getByRole('button', {
      name: /feat\(auth\): coalesce concurrent token refresh calls/,
    });
    fireEvent.click(commitBtn);

    expect(await screen.findByRole('region', { name: 'コミット差分表示中' })).toBeInTheDocument();
    const sidebar = within(screen.getByLabelText('サイドバー'));
    expect(sidebar.getByText('tokenRefresh.ts')).toBeInTheDocument();
    expect(sidebar.queryByText('package-lock.json')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'PR 全体に戻る' }));
    expect(screen.queryByRole('region', { name: 'コミット差分表示中' })).not.toBeInTheDocument();
    expect(within(screen.getByLabelText('サイドバー')).getByText('package-lock.json')).toBeInTheDocument();
  });

  test('shows merge status bar and merges demo pr', async () => {
    await enterDemo();
    expect(screen.queryByRole('button', { name: 'PR を承認（Approve）' })).not.toBeInTheDocument();
    const mergeBox = screen.getByRole('region', { name: 'マージステータス' });
    expect(within(mergeBox).getByText('Review required')).toBeInTheDocument();
    expect(within(mergeBox).getByText(/CI 失敗あり/)).toBeInTheDocument();
    expect(within(mergeBox).getByText('コンフリクトなし・マージ可能')).toBeInTheDocument();

    // Approve via the review row button in the merge status box (same pattern as GitHub)
    fireEvent.click(within(mergeBox).getByRole('button', { name: 'レビュー / Approve' }));
    const reviewDialog = await screen.findByRole('dialog', { name: 'レビューを送信' });
    fireEvent.click(within(reviewDialog).getByRole('radio', { name: /Approve/ }));
    fireEvent.click(within(reviewDialog).getByRole('button', { name: 'デモレビューを確定' }));
    expect(await within(mergeBox).findByText('Approved')).toBeInTheDocument();

    fireEvent.click(within(mergeBox).getByRole('button', { name: 'Merge' }));
    const mergeDialog = await screen.findByRole('dialog', { name: 'Pull Request をマージ' });
    expect(within(mergeDialog).getByRole('radio', { name: /Squash and merge/ })).toBeChecked();
    fireEvent.click(within(mergeDialog).getByRole('button', { name: 'マージを確定' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Merge' })).not.toBeInTheDocument();
    });
    const mergedBox = screen.getByRole('region', { name: 'マージステータス' });
    expect(within(mergedBox).getByText('Merged')).toBeInTheDocument();
  });

  test('renders commit timeline with arrows and head badge', async () => {
    await enterDemo();
    const timeline = screen.getByRole('list', { name: 'コミット履歴' });
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(3);
    expect(timeline.querySelectorAll('.dc-commit-arrow')).toHaveLength(2);
    expect(within(timeline).getByText('HEAD')).toBeInTheDocument();
    expect(screen.queryByText('古い順 → 最新')).not.toBeInTheDocument();
  });

  test('closes and reopens PR from overview with inline confirmation', async () => {
    await enterDemo();
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    fireEvent.click(closeBtn);
    expect(screen.getByText('PR を閉じますか？')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'クローズする' }));
    await waitFor(() => {
      const mergeBox = screen.getByRole('region', { name: 'マージステータス' });
      expect(within(mergeBox).getByText('Closed')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Merge' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Merge' })).toBeInTheDocument();
  });

  test('displays stacked PR map, navigates layers, and toggles Draft/Ready state', async () => {
    await enterDemo();
    const stackList = screen.getByRole('list', { name: 'スタック内の Pull Request 一覧' });
    expect(within(stackList).getAllByRole('listitem')).toHaveLength(2);
    expect(within(stackList).getByText('#142')).toBeInTheDocument();
    expect(within(stackList).getByText('#143')).toBeInTheDocument();

    // Navigate to stacked child PR #143 via Shift+J
    fireEvent.keyDown(window, { key: 'J', shiftKey: true });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Ready for review' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Merge' })).not.toBeInTheDocument();

    // Mark Ready for review -> shows Merge and Convert to draft
    fireEvent.click(screen.getByRole('button', { name: 'Ready for review' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Merge' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Convert to draft' })).toBeInTheDocument();

    // Convert back to draft with inline confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Convert to draft' }));
    fireEvent.click(screen.getByRole('button', { name: 'Draft に変換' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Ready for review' })).toBeInTheDocument();
    });

    // Navigate back to parent PR #142 via Shift+K
    fireEvent.keyDown(window, { key: 'K', shiftKey: true });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /add retry queue/i })).toBeInTheDocument();
    });
  });

  test('falls back to local viewed state when graphql fails', async () => {
    const scope = 'kamahir0/real-repo#7@headsha7';
    window.localStorage.setItem(
      'diffcode.authSession',
      JSON.stringify({
        mode: 'pat',
        token: 'ghp_test',
        user: { login: 'tester', name: 'Tester', avatarUrl: '', htmlUrl: 'https://github.com/tester' },
        createdAt: '2027-01-01T00:00:00Z',
      }),
    );
    window.localStorage.setItem(
      'diffcode.viewed',
      JSON.stringify({ [scope]: ['src/index.ts'] }),
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/graphql')) {
        return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
      }
      if (url.includes('/search/issues')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 77,
                number: 7,
                title: 'feat: graphql fallback test',
                state: 'open',
                draft: false,
                repository_url: 'https://api.github.com/repos/kamahir0/real-repo',
                user: { login: 'tester', avatar_url: '', html_url: '' },
                created_at: '2027-01-01T00:00:00Z',
                updated_at: '2027-01-01T00:00:00Z',
                html_url: 'https://github.com/kamahir0/real-repo/pull/7',
                labels: [],
                comments: 0,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/pulls/7')) {
        return new Response(
          JSON.stringify({
            id: 77,
            number: 7,
            title: 'feat: graphql fallback test',
            state: 'open',
            draft: false,
            body: 'body text',
            user: { login: 'tester', avatar_url: '', html_url: '' },
            head: { ref: 'feat', sha: 'headsha7' },
            base: { ref: 'main', sha: 'basesha7' },
            additions: 1,
            deletions: 0,
            changed_files: 1,
            created_at: '2027-01-01T00:00:00Z',
            updated_at: '2027-01-01T00:00:00Z',
            html_url: 'https://github.com/kamahir0/real-repo/pull/7',
            labels: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/pulls/7/files')) {
        return new Response(
          JSON.stringify([
            {
              sha: 'f1',
              filename: 'src/index.ts',
              status: 'modified',
              additions: 1,
              deletions: 0,
              changes: 1,
              patch: '@@ -1,1 +1,2 @@\n+export const ok = true;',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/check-runs')) {
        return new Response(JSON.stringify({ check_runs: [] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    render(<App />);
    const prItem = await screen.findByText('feat: graphql fallback test');
    fireEvent.click(prItem);

    const sidebar = within(await screen.findByLabelText('サイドバー'));
    // Wait for the GraphQL fallback toast so assertions run after the rejected fetch settles.
    await screen.findByText('GitHub Viewed 同期に失敗したためローカルに保存しました');
    expect(await sidebar.findByLabelText('レビュー進捗')).toHaveTextContent('1/1 (100%)');
    const folderBtn = sidebar.getByRole('button', { name: 'src フォルダを未確認に戻す' });
    expect(folderBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
