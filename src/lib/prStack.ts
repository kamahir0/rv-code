import type { PrSummary } from '../types/github';

export interface PrStackItem {
  pr: PrSummary;
  depth: number;
  index: number;
  isCurrent: boolean;
}

export interface PrStackInfo {
  baseBranch: string;
  items: PrStackItem[];
  currentIndex: number;
  total: number;
  prevPr: PrSummary | null;
  nextPr: PrSummary | null;
}

export interface StackPositionBadge {
  index: number; // 1-based position for display
  total: number;
}

function prKey(pr: Pick<PrSummary, 'owner' | 'repo' | 'number'>): string {
  return `${pr.owner}/${pr.repo}#${pr.number}`;
}

/**
 * 同一リポジトリの PR 群から `baseRef` ↔ `headRef` の依存チェーンを辿り、
 * 指定 PR が属する Stacked PRs（2 件以上のチェーン）を解決する。
 * GitHub ネイティブの Stacked PRs と手動/`gh-stack`/Graphite 等の両方で機能する。
 */
export function resolvePrStack(
  currentPr: PrSummary,
  candidates: PrSummary[],
): PrStackInfo | null {
  // フォーク PR などで headRef === baseRef（例: contributor:main -> upstream:main）になる場合は
  // 同一リポジトリの無関係な PR 群と誤結合しないようスタック対象外にする。
  if (!currentPr.baseRef || !currentPr.headRef || currentPr.headRef === currentPr.baseRef) {
    return null;
  }

  // Deduplicate same-repo PRs, prioritizing currentPr for its own entry.
  const sameRepoMap = new Map<number, PrSummary>();
  for (const item of candidates) {
    if (
      item.owner === currentPr.owner &&
      item.repo === currentPr.repo &&
      item.baseRef &&
      item.headRef &&
      item.headRef !== item.baseRef
    ) {
      sameRepoMap.set(item.number, item);
    }
  }
  sameRepoMap.set(currentPr.number, currentPr);

  const sameRepo = Array.from(sameRepoMap.values());
  if (sameRepo.length < 2) return null;

  const byHeadRef = new Map<string, PrSummary[]>();
  const byBaseRef = new Map<string, PrSummary[]>();
  for (const pr of sameRepo) {
    const heads = byHeadRef.get(pr.headRef) ?? [];
    heads.push(pr);
    byHeadRef.set(pr.headRef, heads);

    const bases = byBaseRef.get(pr.baseRef) ?? [];
    bases.push(pr);
    byBaseRef.set(pr.baseRef, bases);
  }

  // Sort deterministically by PR number ascending so stack order is stable.
  for (const list of byHeadRef.values()) list.sort((a, b) => a.number - b.number);
  for (const list of byBaseRef.values()) list.sort((a, b) => a.number - b.number);

  // Walk downward to find the root (bottom-most) PR of the stack.
  let root = currentPr;
  const visitedDown = new Set<number>([root.number]);
  while (true) {
    const parents = (byHeadRef.get(root.baseRef) ?? []).filter(
      (p) => !visitedDown.has(p.number),
    );
    if (parents.length === 0) break;
    // Prefer open parent if multiple PRs share the same head branch name.
    const nextParent = parents.find((p) => p.state === 'open') ?? parents[0];
    visitedDown.add(nextParent.number);
    root = nextParent;
  }

  // Walk upward (DFS) from root to build ordered stack layers with depth.
  const ordered: Array<{ pr: PrSummary; depth: number }> = [];
  const visitedUp = new Set<number>();

  function dfs(node: PrSummary, depth: number) {
    if (visitedUp.has(node.number)) return;
    visitedUp.add(node.number);
    ordered.push({ pr: node, depth });
    const children = (byBaseRef.get(node.headRef) ?? []).filter(
      (c) => !visitedUp.has(c.number),
    );
    for (const child of children) {
      dfs(child, depth + 1);
    }
  }

  dfs(root, 0);

  if (ordered.length < 2) return null;

  const currentIndex = ordered.findIndex((entry) => entry.pr.number === currentPr.number);
  if (currentIndex < 0) return null;

  const items: PrStackItem[] = ordered.map((entry, idx) => ({
    pr: entry.pr,
    depth: entry.depth,
    index: idx,
    isCurrent: entry.pr.number === currentPr.number,
  }));

  return {
    baseBranch: root.baseRef,
    items,
    currentIndex,
    total: items.length,
    prevPr: currentIndex > 0 ? items[currentIndex - 1].pr : null,
    nextPr: currentIndex < items.length - 1 ? items[currentIndex + 1].pr : null,
  };
}

/**
 * PR 一覧向けに、各 PR のスタック位置（例: 1/3, 2/3）をまとめて計算する。
 */
export function computeStackPositions(prs: PrSummary[]): Map<string, StackPositionBadge> {
  const result = new Map<string, StackPositionBadge>();
  for (const pr of prs) {
    const key = prKey(pr);
    if (result.has(key)) continue;
    const stack = resolvePrStack(pr, prs);
    if (!stack) continue;
    for (const item of stack.items) {
      result.set(prKey(item.pr), {
        index: item.index + 1,
        total: stack.total,
      });
    }
  }
  return result;
}
