## MODIFIED Requirements

### Requirement: 変更ファイル一覧の情報密度と既読フォルダの初期表示

変更ファイル一覧はコンパクトな行で表示し、検索・フィルタ操作は必要なときに開けるようにし、表示中の全ファイルが確認済みのフォルダは初期状態で閉じることを MUST 提供する。絞り込み適用中のフォルダ進捗と一括確認は、現在表示されているファイルのみを対象とする。（要件: C1, C2, C4）

#### Scenario: 絞り込みの開閉と条件保持
- **WHEN** 変更ファイル一覧を開き、絞り込みを開いて検索を入力し、閉じる
- **THEN** 初期状態で検索とフィルタは隠れ、開閉後も条件・結果が保持される
- **検証**: 自動 hides filter controls by default and preserves active filters

#### Scenario: 既読フォルダの自動折りたたみと手動展開
- **WHEN** フォルダの配下すべてを確認済みにし、フォルダを開く
- **THEN** 自動で折りたたまれ、手動で再展開できる
- **検証**: 自動 collapses fully viewed folders by default and allows reopening

#### Scenario: 絞り込み中のフォルダ進捗と一括確認
- **WHEN** フォルダ内にフィルタで非表示になっているファイルがある状態でフォルダを一括確認済みにする
- **THEN** 現在表示中のファイルのみを基準に進捗を表示し、一括確認の対象も表示中のファイルのみになる（非表示ファイルは確認済みにならない）
- **検証**: 自動 scopes folder viewed count and bulk toggle to visible filtered files
