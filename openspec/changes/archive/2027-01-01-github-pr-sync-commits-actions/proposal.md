# github-pr-sync-commits-actions

## お願いの原文

> 【第 2 弾（GitHub PR 操作の深化）】
> 7. GitHub GraphQL API（viewerViewedState / markFileAsViewed / unmarkFileAsViewed、既存 repo スコープ利用）でファイルごとの Viewed 状態を GitHub と双方向同期する（デモ／オフライン／権限不足時はローカルへフォールバック）。
> 8. Overview のコミットをクリックすると GET /repos/{owner}/{repo}/commits/{sha} でそのコミットの変更ファイルと差分を閲覧でき、「PR 全体に戻る」で戻れるようにする。
> 9. 最新 GitHub PR 風に Approve ボタンと Merge ボタン（merge / squash / rebase 選択＋確認ダイアログ＋headSha 競合チェック付き）を上部ヘッダー側へ配置する。
>
> まずは第 1 弾から実装・テスト・実ブラウザ確認・独立レビュー・アーカイブ・push・Vercel 反映まで進め、続けて第 2 弾へ進んでください。

## 解釈

- 既存の `repo` スコープのまま GitHub GraphQL API（`viewerViewedState` / `markFileAsViewed` / `unmarkFileAsViewed`）を使い、実 PR の Viewed 状態を GitHub と双方向同期する。デモ・オフライン・権限不足・API エラー時はローカル保存へ自動フォールバックする。
- Overview のコミット一覧をクリック可能にし、`GET /repos/{owner}/{repo}/commits/{sha}` で取得した変更ファイルと差分を既存の `DiffViewer` / `FileTreeSidebar` で閲覧し、「PR 全体に戻る」バナーで元の PR 全体表示へ復帰できるようにする。
- 独立した `Approve` ボタンは設けない（ユーザー指摘「実際のgithubのpr画面を観察すると、aprooveボタンなどというuiは存在しないか」「また、マージもマージステータスがセットだったりするか」→「ok」で合意）。既存の「レビュー送信」ボタン（内で `Approve` を選択）に一本化する。
- `Merge` は `TitleBar` から外し、`PrOverview` 上部（ヘッダー直下・説明の上）に **マージステータス（レビュー状態・CI チェック結果・コンフリクト有無）＋ `Merge` ボタン** の一体型バー（`.dc-merge-box`）として配置する。
- `Merge` ボタンは `MergePrModal`（`merge` / `squash` / `rebase` 選択・確認ステップ・`headSha` 一致チェック・409/405 日本語エラー付き）を開き、`pr.draft` またはコンフリクト時は無効化する。

## 先に確かめること

なし

## 壊してはいけないこと

- デモモード・オフライン・GraphQL 権限不足時にローカルの Viewed 状態が消えないこと
- マージ時に `headSha` が渡され、409 競合時に分かりやすい再読込案内を返すこと
- 固定クロームの高さ予算（`TitleBar` 36px / スマホ 42px）を維持すること

## 判断

- Viewed 状態はまずローカル状態を即時表示・更新し、実 PR かつオンライン時のみバックグラウンドで GraphQL と同期する。理由: 外出先の低速回線でも UI 応答を止めないため。
- スマホ幅（`< 700px`）でもデスクトップ幅でも、`Approve` は設けないことで `TitleBar` の過密化と役割重複を防ぎ、マージは `PrOverview` のマージステータスバーに集約する。
- 初回 GraphQL 取得完了時はローカルで既に付けた Viewed 状態と和集合マージして消滅を防ぎ、失敗時はローカル状態を維持したままトーストで通知する。

## 仮決め

- 【見える】コミット閲覧中はエディタ領域上部に非固定バナー「`コミット <7桁SHA>: <message>`」と「PR 全体に戻る」ボタンを表示する。変え方: `src/App.tsx` と `src/styles/workbench.css`。
- 【見える】`MergePrModal` の初期マージ方式は `squash` とし、コンフリクト（`mergeableState === 'dirty'`）または CI 失敗がある場合は注意バナーを表示する。変え方: `src/components/MergePrModal.tsx`。
- 【見える】GraphQL 同期失敗時はローカル保存を維持し、トーストで「GitHub Viewed 同期に失敗したためローカルに保存しました」と通知する。変え方: `src/App.tsx`。

## 確かめていないこと

なし

## 別の AI のレビュー

`research` サブエージェントによる独立レビューを受け、ユーザー合意の調整（独立 `Approve` 撤去＋マージステータスバー化）と合わせて以下を修正済み。

- **[Critical] GraphQL 初回失敗時にトースト通知が出ない** → `.catch()` でローカル状態を維持したまま「GitHub Viewed 同期に失敗したためローカルに保存しました」と通知するよう修正。
- **[Major] GraphQL 応答がローカル未同期 Viewed を上書き** → 和集合マージに変更。
- **[Major] コミット閲覧中の Viewed 変更が GitHub 同期されない** → `syncViewedToGitHub` を常時呼ぶよう統一。
- **[Major] コミット閲覧中に Overview の「差分を読み始める」が機能しない** → `firstFile={currentFiles[0]?.filename ?? null}` を渡すよう修正。
- **[Major] 実ブラウザ検証でコミットバナーがスクロール領域外に隠れる** → `.dc-commit-banner` を `.dc-editor-content` の外（`EditorTabBar` 直下）へ移動し、「`コミット <7桁SHA>: <message>`」表記に統一。
- **[Major] `MergePrModal` のコンフリクト時ボタン有効・警告排他表示・`merged: false` 誤成功・PR 切替時の方式残り・ライトテーマコントラスト不足** → すべて修正済み（`key={activePrKey}` 付与、`hasConflict` 無効化、警告並列表示、`!result.merged` エラー化、`var(--vsc-btn-bg)`/`var(--vsc-btn-fg)` 使用、405 日本語化、未使用 `commitMessage` 削除）。
- **[Major] 独立 `Approve` ボタンと重複配置・`TitleBar` 圧迫** → ユーザーと合意のうえ撤去し、「レビュー送信」への一本化と `PrOverview` マージステータス一体型バーへ再構成。
- **[Minor] アクティビティバー件数バッジ・`commitLoading` の `aria-label`・`aria-pressed`・CSS `!important` 整理・`role="note"`・日本語文言統一** → すべて修正済み。

