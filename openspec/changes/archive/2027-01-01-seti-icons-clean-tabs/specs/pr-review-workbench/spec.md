## MODIFIED Requirements

### Requirement: 拡張子ごとのファイルアイコン表示

アプリは VS Code 標準の Seti ファイルアイコンテーマ（`seti.woff` + `vs-seti-icon-theme.json`）を用いて拡張子・代表ファイル名を識別表示し、Seti に専用アイコンがない Unity 固有拡張子（`.unity`, `.prefab`, `.mat`, `.meta`, `.asset`, `.shader` 等）は軽量 SVG で補完し、未知拡張子は Seti の既定アイコン（`_default`）へ MUST フォールバックする。ファイルツリー・タブバー・クイックオープンに `A`/`M`/`D`/`R` のステータス文字は表示しない。（要件: C3）

#### Scenario: 既知拡張子と Unity 拡張子・未知拡張子を識別する
- **WHEN** `FileIcon` に `.ts`・`.tsx`・`.cs`・`.json`・`.md`・`package-lock.json`・`Dockerfile`・`.unity`・`.prefab`・`.mat`・`.meta`・`.asset`・`.shader`・`.unknownext` を渡す
- **THEN** 定番言語・代表ファイルは Seti グリフ（`.dc-seti-icon`）、Unity 固有拡張子は軽量 SVG、未知拡張子は `_default`（`generic`）へフォールバックする
- **検証**: 自動 maps unity common and fallback file icons

#### Scenario: ファイル行とタブに A/M/D/R ステータス文字を出さない
- **WHEN** PR を開いて変更ファイル一覧と開いたタブを確認する
- **THEN** `.dc-status-letter` が存在せず、拡張子アイコンとファイル名が近接して表示される
- **検証**: 自動 hides status letters and shows clean file icons

## ADDED Requirements

### Requirement: PR 開封時に特定ファイルのタブを自動で開かない

アプリは PR を開いた直後（およびコミット閲覧から PR 全体に戻った直後）、`Overview` タブのみを表示し、特定の 1 ファイルのタブを自動で開いてはならない（MUST NOT）。（要件: C1, C3）

#### Scenario: PR 開封直後は Overview タブのみが開いている
- **WHEN** ユーザーがデモ PR または別 PR を開く
- **THEN** タブバーには `Overview` タブのみが表示され、ファイルタブは 0 個である
- **検証**: 自動 does not pre-open a file tab when opening a pull request
