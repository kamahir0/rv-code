## ADDED Requirements

### Requirement: 変更ファイル一覧の情報密度と既読フォルダの初期表示

変更ファイル一覧はコンパクトな行で表示し、検索・フィルタ操作は必要なときに開けるようにし、全ファイルが確認済みのフォルダは初期状態で閉じることを MUST 提供する。（要件: C1, C2, C4）

#### Scenario: 絞り込みの開閉と条件保持
- **WHEN** 変更ファイル一覧を開き、絞り込みを開いて検索を入力し、閉じる
- **THEN** 初期状態で検索とフィルタは隠れ、開閉後も条件・結果が保持される
- **検証**: 自動 hides filter controls by default and preserves active filters

#### Scenario: 既読フォルダの自動折りたたみと手動展開
- **WHEN** フォルダの配下すべてを確認済みにし、フォルダを開く
- **THEN** 自動で折りたたまれ、手動で再展開できる
- **検証**: 自動 collapses fully viewed folders by default and allows reopening

#### Scenario: 絞り込み中のフォルダ進捗と一括確認
- **WHEN** フォルダ内にフィルタで非表示になっているファイルがある
- **THEN** 全配下ファイルを基準に進捗を表示し、一括確認の対象も全配下ファイルになる
- **検証**: 自動 uses the full folder for viewed counts even when filters hide files

### Requirement: 設定とテーマ選択のモーダル統一

設定とテーマ選択は同じモーダル形式で MUST 提供し、テーマ選択を通常の操作で開く際に文字入力へ自動フォーカスしてはならない。（要件: C2, C4）

#### Scenario: 設定からテーマモーダルへ移動し復帰する
- **WHEN** 設定を開き、テーマ変更を選択する
- **THEN** テーマモーダルが表示され、検索入力に自動フォーカスせず、閉じると設定に戻り、設定を閉じると元のサイドバーへ戻る
- **検証**: 自動 opens settings and theme as dialogs without focusing search

#### Scenario: テーマモーダルと拡張子リストの Escape 処理
- **WHEN** 拡張子リストが開いている状態でキーボードショートカットからテーマモーダルを開いて Escape を押す
- **THEN** テーマモーダルを優先して閉じ、拡張子リストを開いたままにする
- **検証**: 自動 closes the theme dialog before a background extension list on Escape
