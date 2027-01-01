## MODIFIED Requirements

### Requirement: コミット一覧の時系列タイムライン表示

PR 概要のコミット一覧は、ノード・縦線・下向き矢印・著者・日時・`HEAD` バッジを備えたタイムライン形式で MUST 表示する。冗長な「古い順 → 最新」注記は表示せず、6 件以上のコミットがある場合は中間コミットを省略し、クリックで展開・折りたたみできるようにする。（要件: C3, C6）

#### Scenario: コミット一覧に時系列矢印と HEAD バッジを表示する
- **WHEN** 複数コミットを含む PR の Overview を開く
- **THEN** `コミット履歴` リストにコミット間の下向き矢印と最新コミットの `HEAD` バッジが表示され、「古い順 → 最新」注記は表示されず、クリックでコミット差分へ遷移できる
- **検証**: 自動 renders commit timeline with arrows and head badge

#### Scenario: 6 件以上のコミットは中間を省略しクリックで展開できる
- **WHEN** 6 件以上のコミットを含む PR の Overview を開く
- **THEN** 先頭 1 件と末尾 3 件のみが表示され、中間コミットは「他 N 件のコミットを表示」ボタンで展開・折りたたみできる
- **検証**: 自動 collapses middle commits when there are more than 5 commits and expands on click

## ADDED Requirements

### Requirement: Overview からの PR Close / Reopen 操作

PR 概要のマージボックスには、Open 状態の PR を確認付きでクローズする `Close` ボタンと、Closed 状態の PR を再オープンする `Reopen` ボタンを MUST 備える。（要件: C6）

#### Scenario: Overview から PR を確認付きでクローズし再オープンできる
- **WHEN** Open な PR の Overview で `Close` → `クローズする` を押し、その後 `Reopen` を押す
- **THEN** PR 状態が `Closed` になり `Merge` ボタンが隠れ、`Reopen` で再び `Open` に戻る
- **検証**: 自動 closes and reopens PR from overview with inline confirmation

#### Scenario: GitHub API で PR の open/closed 状態を更新できる
- **WHEN** `updatePullRequestState` を呼び出す
- **THEN** `PATCH /repos/{owner}/{repo}/pulls/{number}` を送信し、403 エラー時は日本語で権限エラーを返す
- **検証**: 自動 updates pull request state (close / reopen) and handles 403
