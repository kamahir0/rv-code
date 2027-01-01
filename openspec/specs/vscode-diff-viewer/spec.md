# vscode-diff-viewer Specification

## Purpose

PC 大画面の VS Code レビュー画面を基準とした見やすい差分ビューア（Side-by-Side / Unified 切替、行内ワード差分、正確な行番号、TextMate シンタックスハイライト）を提供する。

## Requirements

### Requirement: 統一差分パースと Side-by-Side 整列・行内ワード差分

差分パーサーは git unified patch をハンク構造に変換し、Side-by-Side の連続削除・追加ペアリングと spacer 整列、および行内トークン単位の差分強調を MUST 行う。（要件: C3）

#### Scenario: ハンクヘッダーと旧新行番号を正確に解析する
- **WHEN** `@@ -10,4 +10,5 @@ function demo()` を含む patch を解析する
- **THEN** 関数コンテキスト、各行の種別、oldLine / newLine 番号が正しく付与される
- **検証**: 自動 parses hunks with exact line numbers and context

#### Scenario: 非対称な削除と追加を spacer で揃える
- **WHEN** 削除 1 行に続いて追加 3 行が並ぶパッチを Side-by-Side 行に変換する
- **THEN** 1 行目は左右ペア＋行内差分になり、残り 2 行は左側が `spacer` 行として整列される
- **検証**: 自動 aligns side by side rows with spacers for unmatched lines

#### Scenario: バイナリやパッチなしファイルも安全に扱う
- **WHEN** `patch` が空のファイルやバイナリ差分が渡される
- **THEN** 例外を投げず空のハンク配列を返し、UI 上で適切な案内を表示する
- **検証**: 自動 handles empty and binary patches without throwing

### Requirement: Shiki による複数行状態を保ったシンタックスハイライト

差分ビューアは旧側・新側の連続ソースとして Shiki v4 でトークン化し、TypeScript / Python / Rust などの主要言語を MUST 正確にハイライトする。（要件: C7）

#### Scenario: 複数行ブロックコメントや文字列の色付け状態を維持する
- **WHEN** `extractSideSources` で旧側・新側の行を結合して Shiki でハイライトする
- **THEN** TypeScript / Python / Rust のトークン色が返り、複数行コメントの 2 行目以降もコメント色で維持される
- **検証**: 自動 preserves multiline syntax state across diff lines

#### Scenario: 未知の拡張子や言語でもフォールバックする
- **WHEN** 未登録のファイル拡張子が渡される
- **THEN** `text` として安全にフォールバックし、描画が失敗しない
- **検証**: 自動 falls back cleanly for unknown languages

#### Scenario: UI 上で Split と Unified 表示を切り替えられる
- **WHEN** ユーザーが Split / Unified 切替ボタンまたは `s` キーを押す
- **THEN** 差分レイアウトが即座に切り替わる
- **検証**: 自動 toggles split and unified diff modes

### Requirement: 差分表示の折り返し既定とインラインコメント幅保護

差分ビューアはファイル差分タブ表示時にのみ `Split / Unified` 切替を `EditorTabBar` 右端に表示し（`added` / `removed` の単一ペイン表示時を除く）、フッター（`StatusBar`）を持たず、コード領域の縦幅を MUST 最大化する。（要件: C2, C3）

#### Scenario: Overview 表示中は Split / Unified 切替を隠し、差分ファイル表示時にのみ出す
- **WHEN** ユーザーが PR を開いて `Overview` タブを表示し、その後ファイル差分タブへ切り替える
- **THEN** `Overview` では `Split / Unified` 切替が表示されず、差分タブで `EditorTabBar` 右端に表示される
- **検証**: 自動 hides split unified toggle on overview and shows on diff file

#### Scenario: フッターを表示せず、差分操作を EditorTabBar に統合する
- **WHEN** ユーザーが PR の差分ファイルを開く
- **THEN** 重複情報だけのステータスバー（フッター）は表示されず、差分表示切替（Split/Unified・全体表示・Wrap・空白無視）は `EditorTabBar` 右端に配置され、ファイルパス行は非固定でコード領域を圧迫しない
- **検証**: 自動 hides statusbar footer and places diff controls in tabbar

#### Scenario: 行を切り替えてもインラインコメント入力が保持され、同じ行の再タップで閉じる
- **WHEN** 行 10 のコメント入力欄にテキストを入力し、別行へ切り替えてから再び行 10 を開き、さらに同じ行番号を再タップする
- **THEN** 入力中のテキストが保持され、同じ行番号の再タップで入力欄が閉じる
- **検証**: 自動 preserves inline comment draft across line switches and toggles same line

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
- **WHEN** 全文データが利用可能なファイルを開き、`EditorTabBar` の「全体表示」ボタンを切り替える
- **THEN** 既定でハンク外の未変更行も含めて表示し、切り替えると差分ハンク周辺のみ表示になる
- **検証**: 自動 renders full file context by default and toggles diff only mode

### Requirement: 新規・削除ファイルの全幅表示に余計な説明を出さない

新規・削除ファイルの全幅差分はその表示方式を示す説明ラベルなしで MUST 描画する。（要件: C3）

#### Scenario: 新規ファイルの全幅表示
- **WHEN** 新規追加ファイルを開く
- **THEN** 全幅単一ペインで表示し、「新規・全幅」「削除・全幅」の説明ラベルは表示しない
- **検証**: 自動 renders added file in full width single pane even in split mode
