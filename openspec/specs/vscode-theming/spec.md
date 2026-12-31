# vscode-theming Specification

## Purpose

VS Code 標準内蔵テーマ（Dark+ / Dark Modern / Light+ / High Contrast など 17 種）および Shiki 同梱テーマを網羅し、さらにカスタム VS Code テーマ JSON/JSONC の読み込みと忠実なワークベンチ配色を再現する。

## Requirements

### Requirement: VS Code 標準 17 テーマと Shiki 同梱テーマの網羅

アプリは VS Code 公式内蔵 17 テーマと Shiki 同梱の全テーマ（重複除去後 70 種以上）をカタログ化し、初期テーマを `Dark+` に MUST 設定する。（要件: C8）

#### Scenario: カタログに VS Code 標準 17 テーマと Shiki テーマが含まれる
- **WHEN** テーマカタログを参照する
- **THEN** `dark-plus` が先頭の既定値であり、17 の builtin テーマを含む 70 種以上のテーマが登録されている
- **検証**: 自動 includes all vscode builtin and shiki themes with dark plus default

#### Scenario: Dark+ のワークベンチ chrome 配色が VS Code 本家と一致する
- **WHEN** `dark-plus` のワークベンチ CSS 変数を解決する
- **THEN** エディタ背景 `#1e1e1e`、サイドバー `#252526`、アクティビティバー `#333333`、ステータスバー `#007acc` が出力される
- **検証**: 自動 resolves authentic dark plus workbench chrome colors

#### Scenario: Light+ や外部テーマでも破綻しないワークベンチ色を導出する
- **WHEN** `light-plus` やサイドバー未定義のダークテーマの CSS 変数を解決する
- **THEN** エディタ背景に調和したサイドバー・アクティビティバー・境界線・前景色が生成される
- **検証**: 自動 resolves light plus and derived surfaces for external themes

### Requirement: テーマピッカーによる切替とカスタム JSONC テーマ取込

ユーザーはテーマピッカーで検索・分類・プレビューしながらテーマを切り替えられ、任意の VS Code テーマ JSON/JSONC を MUST 取り込める。（要件: C8）

#### Scenario: JSONC テーマのコメントと末尾カンマを除去しつつ URL 文字列を壊さない
- **WHEN** 行コメント・ブロックコメント・末尾カンマ・`https://example.com` を含むカスタムテーマ JSONC を解析する
- **THEN** URL 文字列を破損せずに正常パースし、テーマとして利用可能になる
- **検証**: 自動 parses custom jsonc theme while preserving urls

#### Scenario: 不正な JSON テーマを明確なエラーで拒否する
- **WHEN** 構文エラーや色定義のない JSON を取込に渡す
- **THEN** 分かりやすいエラーメッセージを返し、既存テーマ設定は壊さない
- **検証**: 自動 rejects invalid custom theme json

#### Scenario: UI のテーマピッカーで Dark+ から Light+ へ切り替える
- **WHEN** ユーザーがテーマピッカーを開いて `Light+` を検索・選択する
- **THEN** ルート要素のテーマ属性と CSS 変数が更新され、ステータスバー表示も `Light+` に変わる
- **検証**: 自動 switches theme from dark plus to light plus via picker
