## ADDED Requirements

### Requirement: ファイル全体差分・Overview Ruler・新規ファイル全幅表示

差分ビューアはファイル全文の全体表示を標準とし、スクロールバー横の Overview Ruler で差分・コメント位置を示し、新規追加・削除ファイルを Split モード中でも自動的に全幅単一ペインで MUST 表示する。（要件: C3）

#### Scenario: パッチとファイル全文から行番号を保った全体差分を再構成する
- **WHEN** `buildFullFileHunk` にパッチのハンク配列と `head` ファイル全文を渡す
- **THEN** 変更前後の未変更行を含みつつ、全ハンクの旧/新行番号と変更行を正確に保った全体差分を返す
- **検証**: 自動 reconstructs full file diff preserving patch hunks and line numbers

#### Scenario: 差分とコメント位置から Overview Ruler マーカーを算出する
- **WHEN** `computeOverviewMarkers` に追加・削除・変更・コメント付き行配列を渡す
- **THEN** 連続区間をまとめた位置パーセンテージ（`topPct` / `heightPct`）のマーカー配列を返す
- **検証**: 自動 computes overview ruler markers for changes and comments

#### Scenario: 新規追加ファイルは Split モードでも自動的に全幅単一ペインで表示する
- **WHEN** Split モードのまま `status: 'added'` のファイル（例: `tokenRefresh.ts`）を開く
- **THEN** 左右 2 分割のスペーサーを出さず、単一ペイン全幅テーブル（`is-single-pane`）で表示する
- **検証**: 自動 renders added file in full width single pane even in split mode

#### Scenario: ファイル全体表示を既定とし差分のみ表示へ切り替えられる
- **WHEN** 全文データが利用可能なファイルを開き、ヘッダーの「全体表示」ボタンを切り替える
- **THEN** 既定でハンク外の未変更行も含めて表示し、切り替えると差分ハンク周辺のみ表示になる
- **検証**: 自動 renders full file context by default and toggles diff only mode
