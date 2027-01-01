## ADDED Requirements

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
