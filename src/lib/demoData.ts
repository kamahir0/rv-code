import type { CommitDetail, GitHubUser, PrDetail } from '../types/github';

export const DEMO_USER: GitHubUser = {
  login: 'demo-reviewer',
  name: 'Demo Reviewer',
  avatarUrl: '',
  htmlUrl: 'https://github.com/demo-reviewer',
};

const AI_AGENT_USER: GitHubUser = {
  login: 'codex-bot',
  name: 'Codex Agent',
  avatarUrl: '',
  htmlUrl: 'https://github.com/codex-bot',
};

const TEAMMATE_USER: GitHubUser = {
  login: 'kenji-dev',
  name: 'Kenji Sato',
  avatarUrl: '',
  htmlUrl: 'https://github.com/kenji-dev',
};

export const DEMO_PRS: PrDetail[] = [
  {
    id: 1001,
    owner: 'kamahir0',
    repo: 'rvcode-demo',
    number: 142,
    title: 'feat: add retry queue and token refresh to sync worker',
    state: 'open',
    draft: false,
    isDemo: true,
    author: AI_AGENT_USER,
    createdAt: '2026-12-31T14:20:00Z',
    updatedAt: '2026-12-31T16:45:00Z',
    htmlUrl: 'https://github.com/kamahir0/rvcode-demo/pull/142',
    labels: [
      { name: 'ai-generated', color: '0e8a16' },
      { name: 'needs-review', color: 'fbca04' },
    ],
    headRef: 'feat/sync-retry-queue',
    baseRef: 'main',
    headSha: 'a8f3d21c90b4e7f2a1d88c30f12b9a4412345678',
    baseSha: '5e12c09b31a7d84e22c19f01b34a567890abcdef',
    additions: 148,
    deletions: 39,
    changedFiles: 6,
    commentsCount: 3,
    mergeableState: 'clean',
    reviewDecision: 'REVIEW_REQUIRED',
    body: `## 概要
オフライン復帰時に失敗したレビュー送信・既読同期リクエストを再試行するキューと、401 応答時のトークン自動リフレッシュ処理を追加しました。

## 変更サマリ

| ファイル | 種別 | 確認ポイント |
| --- | :---: | --- |
| \`src/worker/syncQueue.ts\` | Modified | 指数バックオフと TODO マーカー |
| \`src/worker/tokenRefresh.ts\` | Added | 同時リフレッシュ制御（**\`as any\` 要確認**） |
| \`tests/syncQueue.test.ts\` | Test | 古いアサーション削除の影響 |

## チェックリスト
- [x] 型チェック・ユニットテスト通過
- [x] PWA ビルド確認
- [ ] \`tokenRefresh.ts\` の \`as any\` を解消する

\`\`\`ts
const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1));
\`\`\`

> **メモ**: \`syncQueue.ts\` はファイル全体表示で \`flush()\` までそのまま精読できます。`,
    commits: [
      {
        sha: '4c21e0a998112233445566778899aabbccddeeff',
        message: 'feat(worker): add exponential backoff retry queue',
        authorName: 'Codex Agent',
        date: '2026-12-31T14:22:00Z',
        htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/4c21e0a',
      },
      {
        sha: '7d88b1234567890abcdef1234567890abcdef123',
        message: 'feat(auth): coalesce concurrent token refresh calls',
        authorName: 'Codex Agent',
        date: '2026-12-31T15:10:00Z',
        htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/7d88b12',
      },
      {
        sha: 'a8f3d21c90b4e7f2a1d88c30f12b9a4412345678',
        message: 'test: update retry queue tests and lockfile',
        authorName: 'Codex Agent',
        date: '2026-12-31T16:40:00Z',
        htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/a8f3d21',
      },
    ],
    checkRuns: [
      { id: 1, name: 'typecheck', status: 'completed', conclusion: 'success' },
      { id: 2, name: 'unit-tests (vitest)', status: 'completed', conclusion: 'success' },
      { id: 3, name: 'lint / eslint', status: 'completed', conclusion: 'failure' },
      { id: 4, name: 'pwa-build', status: 'completed', conclusion: 'success' },
    ],
    issueComments: [
      {
        id: 201,
        user: TEAMMATE_USER,
        createdAt: '2026-12-31T16:50:00Z',
        htmlUrl: 'https://github.com/kamahir0/rvcode-demo/pull/142#issuecomment-201',
        body: 'ESLint が `tokenRefresh.ts` の `no-explicit-any` で落ちているようです。出先で余裕があるときに確認お願いします！',
      },
    ],
    reviewComments: [
      {
        id: 301,
        path: 'src/worker/syncQueue.ts',
        line: 19,
        side: 'RIGHT',
        user: TEAMMATE_USER,
        createdAt: '2026-12-31T16:55:00Z',
        updatedAt: '2026-12-31T16:55:00Z',
        htmlUrl: 'https://github.com/kamahir0/rvcode-demo/pull/142#discussion_r301',
        body: 'ジッター（±20% 程度の揺らぎ）を入れると、複数タブが同時に復帰したときのスパイクを避けられそうです。',
      },
    ],
    files: [
      {
        sha: 'f1',
        filename: 'src/worker/syncQueue.ts',
        status: 'modified',
        additions: 46,
        deletions: 12,
        changes: 58,
        patch: `@@ -1,24 +1,61 @@ export interface SyncJob {
 /**
  * Background sync queue for offline PR review actions.
  * Retries transient failures using bounded exponential backoff.
  */
 export interface SyncJob {
   id: string;
   endpoint: string;
   payload: unknown;
   attempts: number;
+  nextRunAt: number;
 }
 
+const BASE_DELAY_MS = 1000;
+const MAX_DELAY_MS = 30000;
+const MAX_ATTEMPTS = 5;
+
+export function computeBackoffMs(attempts: number): number {
+  const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1));
+  // TODO: add jitter before enabling multi-tab sync
+  return exp;
+}
+
 export class SyncQueue {
   private readonly pending: SyncJob[] = [];
+  private flushing = false;
 
   enqueue(job: SyncJob): void {
-    this.pending.push(job);
+    const existing = this.pending.findIndex((item) => item.id === job.id);
+    if (existing >= 0) {
+      this.pending[existing] = { ...job, nextRunAt: Date.now() };
+      return;
+    }
+    this.pending.push({ ...job, nextRunAt: Date.now() });
   }
 
-  async flush(sender: (job: SyncJob) => Promise<void>): Promise<void> {
-    while (this.pending.length > 0) {
-      const next = this.pending.shift()!;
-      await sender(next);
+  async flush(sender: (job: SyncJob) => Promise<void>): Promise<number> {
+    if (this.flushing) return 0;
+    this.flushing = true;
+    let sent = 0;
+    try {
+      const now = Date.now();
+      const ready = this.pending.filter((job) => job.nextRunAt <= now);
+      for (const job of ready) {
+        try {
+          await sender(job);
+          this.pending.splice(this.pending.indexOf(job), 1);
+          sent++;
+        } catch {
+          job.attempts += 1;
+          if (job.attempts >= MAX_ATTEMPTS) {
+            this.pending.splice(this.pending.indexOf(job), 1);
+          } else {
+            job.nextRunAt = Date.now() + computeBackoffMs(job.attempts);
+          }
+        }
+      }
+    } finally {
+      this.flushing = false;
     }
+    return sent;
   }
`,
      },
      {
        sha: 'f2',
        filename: 'src/worker/tokenRefresh.ts',
        status: 'added',
        additions: 32,
        deletions: 0,
        changes: 32,
        patch: `@@ -0,0 +1,32 @@
+/**
+ * Ensures only one token refresh request runs at a time.
+ */
+let activeRefresh: Promise<string> | null = null;
+
+export async function refreshAccessToken(
+  fetcher: (url: string, init: RequestInit) => Promise<Response>,
+): Promise<string> {
+  if (activeRefresh) return activeRefresh;
+
+  activeRefresh = (async () => {
+    const res = await fetcher('/api/auth/refresh', {
+      method: 'POST',
+      credentials: 'include',
+    });
+    if (!res.ok) {
+      throw new Error('Failed to refresh session token');
+    }
+    // @ts-ignore temporary mismatch with legacy auth response type
+    const data = (await res.json()) as any;
+    if (typeof data?.token !== 'string' || data.token.length === 0) {
+      throw new Error('Refresh response missing token');
+    }
+    return data.token;
+  })();
+
+  try {
+    return await activeRefresh;
+  } finally {
+    activeRefresh = null;
+  }
+}`,
      },
      {
        sha: 'f3',
        filename: 'src/hooks/useSyncStatus.ts',
        status: 'modified',
        additions: 22,
        deletions: 6,
        changes: 28,
        patch: `@@ -1,18 +1,34 @@ import { useEffect, useState } from 'react';
 import { useEffect, useState } from 'react';
 
 export interface SyncStatus {
   online: boolean;
-  pendingCount: number;
+  pendingCount: number;
+  lastError: string | null;
+  lastSyncedAt: string | null;
 }
 
 export function useSyncStatus(initialPending = 0): SyncStatus {
   const [online, setOnline] = useState(() => navigator.onLine);
-  const [pendingCount] = useState(initialPending);
+  const [pendingCount, setPendingCount] = useState(initialPending);
+  const [lastError, setLastError] = useState<string | null>(null);
+  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
 
   useEffect(() => {
-    const onOnline = () => setOnline(true);
+    const onOnline = () => {
+      setOnline(true);
+      setLastError(null);
+      setLastSyncedAt(new Date().toISOString());
+    };
     const onOffline = () => setOnline(false);
     window.addEventListener('online', onOnline);
     window.addEventListener('offline', onOffline);
     return () => {
       window.removeEventListener('online', onOnline);
       window.removeEventListener('offline', onOffline);
     };
   }, []);
 
-  return { online, pendingCount };
+  useEffect(() => {
+    setPendingCount(initialPending);
+  }, [initialPending]);
+
+  return { online, pendingCount, lastError, lastSyncedAt };
 }`,
      },
      {
        sha: 'f4',
        filename: 'tests/syncQueue.test.ts',
        status: 'modified',
        additions: 18,
        deletions: 14,
        changes: 32,
        patch: `@@ -1,28 +1,32 @@ describe('SyncQueue', () => {
 import { describe, expect, test, vi } from 'vitest';
-import { SyncQueue } from '../src/worker/syncQueue';
+import { SyncQueue, computeBackoffMs } from '../src/worker/syncQueue';
 
 describe('SyncQueue', () => {
-  test('respects retry timeout before resending', async () => {
+  test('computes bounded exponential backoff', () => {
+    expect(computeBackoffMs(1)).toBe(1000);
+    expect(computeBackoffMs(2)).toBe(2000);
+    expect(computeBackoffMs(10)).toBe(30000);
+  });
+
+  test('deduplicates jobs with the same id', async () => {
     const queue = new SyncQueue();
-    const sender = vi.fn().mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce(undefined);
-    queue.enqueue({ id: 'j1', endpoint: '/comments', payload: { body: 'a' }, attempts: 0 });
-    await expect(queue.flush(sender)).rejects.toThrow('503');
-    expect(sender).toHaveBeenCalledTimes(1);
-    expect(queue.size).toBe(1);
+    const sender = vi.fn().mockResolvedValue(undefined);
+    queue.enqueue({ id: 'j1', endpoint: '/comments', payload: { body: 'v1' }, attempts: 0, nextRunAt: 0 });
+    queue.enqueue({ id: 'j1', endpoint: '/comments', payload: { body: 'v2' }, attempts: 0, nextRunAt: 0 });
+    const sent = await queue.flush(sender);
+    expect(sent).toBe(1);
+    expect(sender).toHaveBeenCalledWith(expect.objectContaining({ payload: { body: 'v2' } }));
   });
 });`,
      },
      {
        sha: 'f5',
        filename: 'package.json',
        status: 'modified',
        additions: 2,
        deletions: 1,
        changes: 3,
        patch: `@@ -18,7 +18,8 @@
   "dependencies": {
     "react": "^19.0.0",
-    "react-dom": "^19.0.0"
+    "react-dom": "^19.0.0",
+    "idb-keyval": "^6.2.1"
   }
 }`,
      },
      {
        sha: 'f6',
        filename: 'package-lock.json',
        status: 'modified',
        additions: 28,
        deletions: 6,
        changes: 34,
        patch: `@@ -101,8 +101,30 @@
     "node_modules/idb-keyval": {
       "version": "6.2.1",
-      "resolved": "https://registry.npmjs.org/idb-keyval/-/idb-keyval-6.2.1.tgz"
+      "resolved": "https://registry.npmjs.org/idb-keyval/-/idb-keyval-6.2.1.tgz",
+      "integrity": "sha512-demo-generated-lockfile-entry"
     }`,
      },
    ],
  },
  {
    id: 1002,
    owner: 'kamahir0',
    repo: 'ml-pipeline',
    number: 88,
    title: 'refactor: stream embeddings batching with asyncio semaphore',
    state: 'open',
    draft: false,
    isDemo: true,
    author: AI_AGENT_USER,
    createdAt: '2026-12-30T09:10:00Z',
    updatedAt: '2026-12-31T08:15:00Z',
    htmlUrl: 'https://github.com/kamahir0/ml-pipeline/pull/88',
    labels: [{ name: 'refactor', color: '1d76db' }],
    headRef: 'refactor/async-batches',
    baseRef: 'main',
    headSha: 'c4e91f0099887766554433221100ffeeddccbbaa',
    baseSha: '11223344556677889900aabbccddeeff00112233',
    additions: 64,
    deletions: 28,
    changedFiles: 3,
    commentsCount: 0,
    mergeableState: 'clean',
    reviewDecision: 'REVIEW_REQUIRED',
    body: `## 概要\nEmbedding 生成バッチ処理でメモリ使用量を抑えるため、全件リスト化をやめて \`asyncio.Semaphore\` で同時実行数を制限しつつ逐次ストリーミングします。`,
    commits: [
      {
        sha: 'c4e91f0099887766554433221100ffeeddccbbaa',
        message: 'refactor: stream batches with bounded concurrency',
        authorName: 'Codex Agent',
        date: '2026-12-31T08:12:00Z',
        htmlUrl: 'https://github.com/kamahir0/ml-pipeline/commit/c4e91f0',
      },
    ],
    checkRuns: [
      { id: 10, name: 'pytest', status: 'in_progress', conclusion: null },
      { id: 11, name: 'ruff', status: 'completed', conclusion: 'success' },
    ],
    issueComments: [],
    reviewComments: [],
    files: [
      {
        sha: 'p1',
        filename: 'pipeline/embedder.py',
        status: 'modified',
        additions: 42,
        deletions: 20,
        changes: 62,
        patch: `@@ -1,28 +1,50 @@ async def embed_documents(
+import asyncio
 from typing import AsyncIterator, Sequence
 
 """
 Streaming embedding runner with bounded concurrency.
 Avoids loading all document chunks into RAM at once.
 """
 
-async def embed_documents(client, docs: list[str], batch_size: int = 64) -> list[list[float]]:
-    results: list[list[float]] = []
-    for i in range(0, len(docs), batch_size):
-        batch = docs[i : i + batch_size]
-        vectors = await client.embed(batch)
-        results.extend(vectors)
-    return results
+async def embed_documents(
+    client,
+    docs: Sequence[str],
+    batch_size: int = 64,
+    max_concurrency: int = 4,
+) -> AsyncIterator[list[float]]:
+    semaphore = asyncio.Semaphore(max_concurrency)
+
+    async def run_batch(chunk: Sequence[str]) -> list[list[float]]:
+        async with semaphore:
+            return await client.embed(list(chunk))  # type: ignore[no-any-return]
+
+    tasks = [
+        asyncio.create_task(run_batch(docs[i : i + batch_size]))
+        for i in range(0, len(docs), batch_size)
+    ]
+    for task in tasks:
+        vectors = await task
+        for vec in vectors:
+            yield vec`,
      },
      {
        sha: 'p2',
        filename: '.github/workflows/ci.yml',
        status: 'modified',
        additions: 6,
        deletions: 2,
        changes: 8,
        patch: `@@ -14,6 +14,10 @@ jobs:
       - name: Run pytest
-        run: pytest -q
+        env:
+          MAX_CONCURRENCY: "4"
+        run: pytest -q --asyncio-mode=auto`,
      },
      {
        sha: 'p3',
        filename: 'tests/test_embedder.py',
        status: 'modified',
        additions: 16,
        deletions: 6,
        changes: 22,
        patch: `@@ -1,12 +1,22 @@ async def test_embed_documents():
 import pytest
 from pipeline.embedder import embed_documents
 
 @pytest.mark.asyncio
 async def test_embed_documents():
-    out = await embed_documents(FakeClient(), ["a", "b", "c"], batch_size=2)
+    out = [v async for v in embed_documents(FakeClient(), ["a", "b", "c"], batch_size=2, max_concurrency=2)]
     assert len(out) == 3`,
      },
    ],
  },
  {
    id: 1003,
    owner: 'kamahir0',
    repo: 'pad-engine',
    number: 37,
    title: 'fix: debounce chord release window and prevent duplicate events',
    state: 'open',
    draft: true,
    isDemo: true,
    author: TEAMMATE_USER,
    createdAt: '2026-12-29T18:00:00Z',
    updatedAt: '2026-12-30T11:30:00Z',
    htmlUrl: 'https://github.com/kamahir0/pad-engine/pull/37',
    labels: [{ name: 'bug', color: 'd73a4a' }],
    headRef: 'fix/chord-release-debounce',
    baseRef: 'main',
    headSha: '99887766554433221100aabbccddeeff99887766',
    baseSha: '00112233445566778899ffeeddccbbaa00112233',
    additions: 38,
    deletions: 14,
    changedFiles: 2,
    commentsCount: 0,
    mergeableState: 'clean',
    reviewDecision: 'REVIEW_REQUIRED',
    body: `## 概要\nコントローラー入力の離鍵時に 30ms 以内に再発火するチャタリングを抑止し、同じコード出力が 2 回送られないよう修正しました。`,
    commits: [
      {
        sha: '99887766554433221100aabbccddeeff99887766',
        message: 'fix: guard chord release within 30ms window',
        authorName: 'Kenji Sato',
        date: '2026-12-30T11:28:00Z',
        htmlUrl: 'https://github.com/kamahir0/pad-engine/commit/9988776',
      },
    ],
    checkRuns: [
      { id: 20, name: 'cargo test', status: 'completed', conclusion: 'success' },
      { id: 21, name: 'clippy', status: 'completed', conclusion: 'success' },
    ],
    issueComments: [],
    reviewComments: [],
    files: [
      {
        sha: 'r1',
        filename: 'src/chord.rs',
        status: 'modified',
        additions: 28,
        deletions: 10,
        changes: 38,
        patch: `@@ -12,18 +12,36 @@ pub struct ChordState {
+use std::time::{Duration, Instant};
+
+const RELEASE_DEBOUNCE: Duration = Duration::from_millis(30);
+
 pub struct ChordState {
     active: bool,
-    last_fired: u64,
+    last_released_at: Option<Instant>,
 }
 
 impl ChordState {
-    pub fn on_input(&mut self, pressed: bool) -> bool {
-        if pressed && !self.active {
-            self.active = true;
-            return true;
+    pub fn on_input(&mut self, pressed: bool, now: Instant) -> bool {
+        if pressed {
+            if self.active {
+                return false;
+            }
+            if let Some(released) = self.last_released_at {
+                if now.duration_since(released) < RELEASE_DEBOUNCE {
+                    return false;
+                }
+            }
+            self.active = true;
+            return true;
         }
-        self.active = pressed;
+        if self.active {
+            self.active = false;
+            self.last_released_at = Some(now);
+        }
         false
     }
 }`,
      },
      {
        sha: 'r2',
        filename: 'Cargo.toml',
        status: 'modified',
        additions: 2,
        deletions: 1,
        changes: 3,
        patch: `@@ -1,6 +1,7 @@
 [package]
 name = "pad-engine"
-version = "0.4.1"
+version = "0.4.2"
 edition = "2021"`,
      },
    ],
  },
  {
    id: 1004,
    owner: 'kamahir0',
    repo: 'rvcode-demo',
    number: 143,
    title: 'feat: show retry queue status banner in workbench header',
    state: 'open',
    draft: true,
    isDemo: true,
    author: AI_AGENT_USER,
    createdAt: '2026-12-31T17:05:00Z',
    updatedAt: '2026-12-31T17:30:00Z',
    htmlUrl: 'https://github.com/kamahir0/rvcode-demo/pull/143',
    labels: [
      { name: 'ai-generated', color: '0e8a16' },
      { name: 'stacked', color: '1d76db' },
    ],
    headRef: 'feat/sync-retry-ui',
    baseRef: 'feat/sync-retry-queue',
    headSha: 'c4e91f223344556677889900aabbccddeeff1122',
    baseSha: 'a8f3d21c90b4e7f2a1d88c30f12b9a4412345678',
    additions: 34,
    deletions: 4,
    changedFiles: 1,
    commentsCount: 0,
    mergeableState: 'clean',
    reviewDecision: 'REVIEW_REQUIRED',
    body: `## 概要
#142 で追加した再試行キューの待機件数をヘッダーへ控えめに表示するフォローアップ PR です。

- 親 PR: \`#142\` (\`feat/sync-retry-queue\`)
- 現在は Draft 状態。UI の最終確認後に Ready for review へ切り替えます。`,
    commits: [
      {
        sha: 'c4e91f223344556677889900aabbccddeeff1122',
        message: 'feat(ui): surface pending retry queue count in titlebar',
        authorName: 'Codex Agent',
        date: '2026-12-31T17:12:00Z',
        htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/c4e91f2',
      },
    ],
    checkRuns: [
      { id: 41, name: 'typecheck', status: 'completed', conclusion: 'success' },
      { id: 42, name: 'unit-tests (vitest)', status: 'completed', conclusion: 'success' },
    ],
    issueComments: [],
    reviewComments: [],
    files: [
      {
        sha: 'u1',
        filename: 'src/components/SyncStatusBadge.tsx',
        status: 'added',
        additions: 34,
        deletions: 4,
        changes: 38,
        patch: `@@ -0,0 +1,14 @@
+export function SyncStatusBadge({ pendingCount }: { pendingCount: number }) {
+  if (pendingCount <= 0) return null;
+  return (
+    <span className="dc-sync-badge tabular-nums" role="status">
+      再試行待ち {pendingCount}
+    </span>
+  );
+}`,
      },
    ],
  },
];

export const DEMO_FULL_FILES: Record<string, string> = {
  'kamahir0/rvcode-demo#142:src/worker/syncQueue.ts': `/**
 * Background sync queue for offline PR review actions.
 * Retries transient failures using bounded exponential backoff.
 */
export interface SyncJob {
  id: string;
  endpoint: string;
  payload: unknown;
  attempts: number;
  nextRunAt: number;
}

const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30000;
const MAX_ATTEMPTS = 5;

export function computeBackoffMs(attempts: number): number {
  const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1));
  // TODO: add jitter before enabling multi-tab sync
  return exp;
}

export class SyncQueue {
  private readonly pending: SyncJob[] = [];
  private flushing = false;

  enqueue(job: SyncJob): void {
    const existing = this.pending.findIndex((item) => item.id === job.id);
    if (existing >= 0) {
      this.pending[existing] = { ...job, nextRunAt: Date.now() };
      return;
    }
    this.pending.push({ ...job, nextRunAt: Date.now() });
  }

  async flush(sender: (job: SyncJob) => Promise<void>): Promise<number> {
    if (this.flushing) return 0;
    this.flushing = true;
    let sent = 0;
    try {
      const now = Date.now();
      const ready = this.pending.filter((job) => job.nextRunAt <= now);
      for (const job of ready) {
        try {
          await sender(job);
          this.pending.splice(this.pending.indexOf(job), 1);
          sent++;
        } catch {
          job.attempts += 1;
          if (job.attempts >= MAX_ATTEMPTS) {
            this.pending.splice(this.pending.indexOf(job), 1);
          } else {
            job.nextRunAt = Date.now() + computeBackoffMs(job.attempts);
          }
        }
      }
    } finally {
      this.flushing = false;
    }
    return sent;
  }

  inspectPending(): ReadonlyArray<SyncJob> {
    return this.pending.map((job) => ({ ...job }));
  }

  hasJob(id: string): boolean {
    return this.pending.some((job) => job.id === id);
  }
}

export function createSyncQueue(): SyncQueue {
  return new SyncQueue();
}
`,
};

export const DEMO_COMMIT_DETAILS: Record<string, CommitDetail> = {
  '4c21e0a998112233445566778899aabbccddeeff': {
    sha: '4c21e0a998112233445566778899aabbccddeeff',
    parentSha: '5e12c09b31a7d84e22c19f01b34a567890abcdef',
    message: 'feat(worker): add exponential backoff retry queue',
    authorName: 'Codex Agent',
    date: '2026-12-31T14:22:00Z',
    htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/4c21e0a',
    files: [
      {
        sha: 'commit-f1',
        filename: 'src/worker/syncQueue.ts',
        status: 'modified',
        additions: 12,
        deletions: 2,
        changes: 14,
        patch: [
          '@@ -10,6 +10,16 @@ const MAX_DELAY_MS = 30_000;',
          ' export function computeBackoffMs(attempts: number): number {',
          '-  return BASE_DELAY_MS * Math.max(1, attempts);',
          '+  const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1));',
          '+  return exp;',
          ' }',
        ].join('\n'),
      },
    ],
  },
  '7d88b1234567890abcdef1234567890abcdef123': {
    sha: '7d88b1234567890abcdef1234567890abcdef123',
    parentSha: '4c21e0a998112233445566778899aabbccddeeff',
    message: 'feat(auth): coalesce concurrent token refresh calls',
    authorName: 'Codex Agent',
    date: '2026-12-31T15:10:00Z',
    htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/7d88b12',
    files: [
      {
        sha: 'commit-f2',
        filename: 'src/worker/tokenRefresh.ts',
        status: 'added',
        additions: 8,
        deletions: 0,
        changes: 8,
        patch: [
          '@@ -0,0 +1,6 @@',
          '+let inflight: Promise<string> | null = null;',
          '+export function refreshAccessToken(fetcher: () => Promise<string>): Promise<string> {',
          '+  if (!inflight) {',
          '+    inflight = fetcher().finally(() => { inflight = null; });',
          '+  }',
          '+  return inflight;',
          '+}',
        ].join('\n'),
      },
    ],
  },
  'a8f3d21c90b4e7f2a1d88c30f12b9a4412345678': {
    sha: 'a8f3d21c90b4e7f2a1d88c30f12b9a4412345678',
    parentSha: '7d88b1234567890abcdef1234567890abcdef123',
    message: 'test: update retry queue tests and lockfile',
    authorName: 'Codex Agent',
    date: '2026-12-31T16:40:00Z',
    htmlUrl: 'https://github.com/kamahir0/rvcode-demo/commit/a8f3d21',
    files: [
      {
        sha: 'commit-f3',
        filename: 'package-lock.json',
        status: 'modified',
        additions: 4,
        deletions: 2,
        changes: 6,
        patch: [
          '@@ -1,4 +1,6 @@',
          ' {',
          '-  "lockfileVersion": 2',
          '+  "lockfileVersion": 3',
          ' }',
        ].join('\n'),
      },
    ],
  },
};
