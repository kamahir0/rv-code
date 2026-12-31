import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';
import { App } from '../src/App';

describe('DiffCode app', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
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
});
