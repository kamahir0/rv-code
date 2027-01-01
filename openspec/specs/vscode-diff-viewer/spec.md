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

差分ビューアはファイル差分タブ表示時にのみ `Split / Unified` 切替を表示し、インラインコメント入力の下書き保持・同一行再タップトグルを MUST 提供する。（要件: C2, C3）

#### Scenario: Overview 表示中は Split / Unified 切替を隠し、差分ファイル表示時にのみ出す
- **WHEN** ユーザーが PR を開いて `Overview` タブを表示し、その後ファイル差分タブへ切り替える
- **THEN** `Overview` では `Split / Unified` 切替が表示されず、差分タブで表示される
- **検証**: 自動 hides split unified toggle on overview and shows on diff file

#### Scenario: 行を切り替えてもインラインコメント入力が保持され、同じ行の再タップで閉じる
- **WHEN** 行 10 のコメント入力欄にテキストを入力し、別行へ切り替えてから再び行 10 を開き、さらに同じ行番号を再タップする
- **THEN** 入力中のテキストが保持され、同じ行番号の再タップで入力欄が閉じる
- **検証**: 自動 preserves inline comment draft across line switches and toggles same line
