## ADDED Requirements

### Requirement: 状態に応じた操作制御とリポジトリ絞り込み・送信前検証

アプリは未ログイン時の不要なナビ非表示、リポジトリ一覧の絞り込みと戻りパンくず維持、および `APPROVE` 以外の空レビュー送信防止を MUST 行う。（要件: C1, C5, C6）

#### Scenario: リポジトリタブで絞り込みができ、リポジトリ選択後もタブ表示と戻り導線を維持する
- **WHEN** ユーザーが `リポジトリ` タブで検索文字列を入力してリポジトリを選択する
- **THEN** 一覧がリポジトリ名・説明で絞り込まれ、選択後も `リポジトリ` タブが維持されて `リポジトリ一覧` へ戻る導線とリポジトリ名が表示される
- **検証**: 自動 filters repositories and preserves repo tab breadcrumb on selection

#### Scenario: 本文も下書きも空のまま Comment または Request changes を送信できない
- **WHEN** 総評コメントが空かつインライン下書きが 0 件の状態でレビュー送信モーダルを開く
- **THEN** `Comment` と `Request changes` では送信ボタンが無効化され、`Approve` を選ぶと有効化される
- **検証**: 自動 prevents empty comment or request changes review submission

#### Scenario: 未ログインの Welcome 画面ではログイン必須ナビを表示しない
- **WHEN** 未ログイン状態で Welcome 画面を表示する
- **THEN** サイドバー開閉ボタン・Activity Bar・モバイル下部ナビ・ドロワー暗幕が表示されない
- **検証**: 自動 hides unauthenticated navigation controls on welcome screen
