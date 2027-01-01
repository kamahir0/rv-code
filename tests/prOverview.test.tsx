import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { PrOverview } from '../src/components/PrOverview';
import { DEMO_PRS } from '../src/lib/demoData';
import type { CommitItem, PrDetail } from '../src/types/github';

function makeManyCommitsPr(count: number, number = 142): PrDetail {
  const base = DEMO_PRS[0];
  const commits: CommitItem[] = Array.from({ length: count }, (_, idx) => ({
    sha: `sha${String(idx + 1).padStart(7, '0')}`,
    message: `commit #${idx + 1}`,
    authorName: 'dev',
    date: `2027-01-01T0${idx}:00:00Z`,
    htmlUrl: `https://github.com/o/r/commit/${idx + 1}`,
  }));
  return {
    ...base,
    number,
    commits,
    headSha: commits[commits.length - 1].sha,
  };
}

describe('PrOverview commit collapsing & close state', () => {
  test('does not collapse when there are 5 or fewer commits', () => {
    const pr = makeManyCommitsPr(5);
    render(
      <PrOverview
        pr={pr}
        onOpenFile={vi.fn()}
        onAddIssueComment={vi.fn(async () => {})}
      />,
    );
    const timeline = screen.getByRole('list', { name: 'コミット履歴' });
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /件のコミットを表示/ })).not.toBeInTheDocument();
  });

  test('collapses middle commits when there are more than 5 commits and expands on click', () => {
    const pr = makeManyCommitsPr(7);
    render(
      <PrOverview
        pr={pr}
        onOpenFile={vi.fn()}
        onAddIssueComment={vi.fn(async () => {})}
      />,
    );

    const timeline = screen.getByRole('list', { name: 'コミット履歴' });
    expect(screen.queryByText('古い順 → 最新')).not.toBeInTheDocument();
    // 1 head + 1 collapsed button item + 3 tail = 5 items
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(5);
    expect(within(timeline).getByText('commit #1')).toBeInTheDocument();
    expect(within(timeline).queryByText('commit #3')).not.toBeInTheDocument();
    expect(within(timeline).getByText('commit #7')).toBeInTheDocument();

    const expandBtn = within(timeline).getByRole('button', { name: '他 3 件のコミットを表示' });
    fireEvent.click(expandBtn);

    expect(within(timeline).getAllByRole('listitem')).toHaveLength(7);
    expect(within(timeline).getByText('commit #3')).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: '折りたたむ' });
    fireEvent.click(collapseBtn);
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(5);
  });

  test('auto-expands hidden commits when activeCommitSha is in the middle', () => {
    const pr = makeManyCommitsPr(7);
    render(
      <PrOverview
        pr={pr}
        activeCommitSha={pr.commits[2].sha}
        onOpenFile={vi.fn()}
        onAddIssueComment={vi.fn(async () => {})}
      />,
    );
    const timeline = screen.getByRole('list', { name: 'コミット履歴' });
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(7);
    expect(within(timeline).getByText('commit #3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '折りたたむ' })).not.toBeInTheDocument();
  });

  test('scopes close errors and confirmation to each PR and supports cancel', async () => {
    const prA = makeManyCommitsPr(2, 101);
    const prB = makeManyCommitsPr(2, 102);
    const onUpdatePrState = vi.fn(async () => {
      throw new Error('権限エラー');
    });

    const { rerender } = render(
      <PrOverview
        pr={prA}
        onUpdatePrState={onUpdatePrState}
        onOpenFile={vi.fn()}
        onAddIssueComment={vi.fn(async () => {})}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByText('PR を閉じますか？')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'クローズする' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('権限エラー');
    });

    // Switching PR clears previous PR's error and confirmation state
    rerender(
      <PrOverview
        pr={prB}
        onUpdatePrState={onUpdatePrState}
        onOpenFile={vi.fn()}
        onAddIssueComment={vi.fn(async () => {})}
      />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('PR を閉じますか？')).not.toBeInTheDocument();
  });
});
