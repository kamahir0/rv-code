## ADDED Requirements

### Requirement: GitHub GraphQL による Viewed 状態の双方向同期

アプリは実 GitHub PR の閲覧時、GraphQL API の `viewerViewedState`（ページネーション対応）で Viewed 状態を取得し、`markFileAsViewed` / `unmarkFileAsViewed` で変更を双方向同期しなければならない（MUST）。デモ・オフライン・API 失敗時はローカル保存へフォールバックする。（要件: C5, C6）

#### Scenario: GraphQL で Viewed 状態をページネーション取得・更新する
- **WHEN** `fetchPullRequestViewedStates` と `setPullRequestFileViewedOnGitHub` を呼ぶ
- **THEN** 複数ページの `VIEWED` ファイルを結合して返し、更新時は `markFileAsViewed` / `unmarkFileAsViewed` mutation を送信する
- **検証**: 自動 syncs viewed states via github graphql api

#### Scenario: GraphQL 同期失敗時もローカルの Viewed 状態を維持する
- **WHEN** 実 PR の Viewed 同期が権限不足やネットワークエラーで失敗する
- **THEN** ローカルの状態とキャッシュを失わず、フォールバックした旨をユーザーへ通知する
- **検証**: 自動 falls back to local viewed state when graphql fails

### Requirement: コミット単位の変更ファイルと差分の閲覧

ユーザーは Overview のコミットをクリックしてそのコミットの変更ファイルと差分を閲覧でき、「PR 全体に戻る」操作で PR 全体の表示へ戻れなければならない（MUST）。（要件: C3, C6）

#### Scenario: GitHub API からコミット詳細とファイル一覧を取得する
- **WHEN** `getCommitDetail` でコミット SHA を取得する
- **THEN** `parentSha` と `PrFile[]` に正規化された変更ファイル一覧が返る
- **検証**: 自動 fetches commit detail and files from github api

#### Scenario: Overview のコミットから差分を開き PR 全体に戻る
- **WHEN** ユーザーが Overview でコミットをクリックし、その後「PR 全体に戻る」を押す
- **THEN** そのコミットの差分ファイル一覧に切り替わり、戻ると元の PR 全体ファイル一覧に復帰する
- **検証**: 自動 opens commit diff from overview and returns to full pr

### Requirement: PR 上部のマージステータスと Merge 操作

アプリは Open な PR を開いている際、PR 概要の上部にレビュー状態・CI チェック結果・コンフリクト有無と `Merge` ボタンをセットにしたマージステータスバーを MUST 表示する（独立した `Approve` ボタンは設けず既存の「レビュー送信」に一本化する）。`Merge` は `merge` / `squash` / `rebase` の選択・確認ダイアログ・`headSha` 競合チェックを備える。（要件: C1, C6、合意: github-pr-sync-commits-actions）

#### Scenario: headSha を付けてマージし、409 競合時に明確なエラーを返す
- **WHEN** `mergePullRequest` が成功するとき、または 409 競合応答を受けるとき
- **THEN** 成功時は `sha`・`merge_method` を送信して完了し、409 時は HEAD 更新による再読込案内を含むエラーを投げる
- **検証**: 自動 merges pull request with head sha and handles 409 conflict

#### Scenario: マージステータスバーを表示し、Merge 確認からマージできる
- **WHEN** ユーザーが Overview でマージステータスバーを確認し、`Merge` を押して方式選択・確定する
- **THEN** 独立した `Approve` ボタンは存在せず、レビュー状態・CI 状態・コンフリクト有無と `Merge` ボタンが表示され、確定後に PR 状態が `merged` になる
- **検証**: 自動 shows merge status bar and merges demo pr
