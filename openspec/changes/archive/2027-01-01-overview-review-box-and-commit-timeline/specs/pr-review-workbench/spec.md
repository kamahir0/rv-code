## MODIFIED Requirements

### Requirement: PR 上部のマージステータスと Merge 操作

アプリは Open な PR を開いている際、PR 概要の上部に GitHub 本家風の 3 段ステータスボックス（①レビュー状態＋`レビュー / Approve` 操作、②CI チェック結果、③コンフリクト有無＋`Merge` 操作）を MUST 表示する（`TitleBar` に独立 `Approve` ボタンは設けない）。`Merge` は `merge` / `squash` / `rebase` の選択・確認ダイアログ・`headSha` 競合チェックを備える。（要件: C1, C6、合意: github-pr-sync-commits-actions）

#### Scenario: headSha を付けてマージし、409 競合時に明確なエラーを返す
- **WHEN** `mergePullRequest` が成功するとき、または 409 競合応答を受けるとき
- **THEN** 成功時は `sha`・`merge_method` を送信して完了し、409 時は HEAD 更新による再読込案内を含むエラーを投げる
- **検証**: 自動 merges pull request with head sha and handles 409 conflict

#### Scenario: マージステータスバーを表示し、Merge 確認からマージできる
- **WHEN** ユーザーが Overview の 3 段ステータスボックスで `レビュー / Approve` から `Approve` を確定し、その後 `Merge` を押して方式選択・確定する
- **THEN** `TitleBar` に独立 `Approve` ボタンはなく、ステータス行が `Approved` に更新され、`Merge` 確定後に PR 状態が `Merged` になる
- **検証**: 自動 shows merge status bar and merges demo pr

## ADDED Requirements

### Requirement: コミット一覧の時系列タイムライン表示

PR 概要のコミット一覧は、古い順から最新（`HEAD`）への時系列が視覚的に分かるよう、ノード・縦線・下向き矢印・著者・日時・`HEAD` バッジを備えたタイムライン形式で MUST 表示する。（要件: C3, C6）

#### Scenario: コミット一覧に時系列矢印と HEAD バッジを表示する
- **WHEN** 複数コミットを含む PR の Overview を開く
- **THEN** `コミット履歴（古い順）` リストにコミット間の下向き矢印と最新コミットの `HEAD` バッジが表示され、クリックでコミット差分へ遷移できる
- **検証**: 自動 renders commit timeline with arrows and head badge
