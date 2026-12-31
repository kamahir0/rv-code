# Tasks

## 1. テーマ資産とコアライブラリ

- [x] 1.1 `tools/fetch-vscode-themes.mjs` で VS Code 標準 11 テーマを取得・解決し `src/themes/builtin/` に保存する
- [x] 1.2 型定義 (`src/types/github.ts`, `src/types/theme.ts`)、言語マップ (`src/lib/langMap.ts`)、差分パーサー (`src/lib/diffParser.ts`)、AI リスク解析 (`src/lib/aiRiskAnalyzer.ts`) を実装する
- [x] 1.3 テーマカタログ (`src/lib/themeCatalog.ts`)、ワークベンチ配色解決 (`src/lib/workbenchColors.ts`)、Shiki ハイライター (`src/lib/highlighter.ts`) を実装する
- [x] 1.4 GitHub API クライアント (`src/lib/githubApi.ts`)、デモ PR データ (`src/lib/demoData.ts`)、ローカル/オフライン保存 (`src/lib/storage.ts`) を実装する
- [x] 1.5 軽量 Node OAuth / 静的配信サーバー (`server/oauth.mjs`, `server/index.mjs`) を実装する

## 2. VS Code 互換 UI と PWA

- [x] 2.1 デザイントークン・ワークベンチ・差分 CSS (`src/styles/*.css`) と Codicon 風 SVG アイコン (`src/components/Icons.tsx`) を作成する
- [x] 2.2 認証・PR 一覧・ファイルツリー・概要・設定・ステータスバー・タイトルバー・アクティビティバー・通勤ナビの各コンポーネントを実装する
- [x] 2.3 `DiffViewer`、`InlineCommentThread`、`ReviewSubmitModal`、`ThemePickerModal` と `App.tsx` 統合、キーボードショートカットを実装する
- [x] 2.4 PWA マニフェスト・Service Worker・192/512 PNG アイコンおよび `README.md`・`DESIGN.md` を整備する

## 3. テスト・ブラウザ検証・独立レビュー・完了

- [x] 3.1 全仕様シナリオに対応するユニット/結合テスト (`tests/*.test.ts`, `tests/*.test.tsx`) を作成し `npm run verify` を通す
- [x] 3.2 ビルド済みサーバーを起動し、ブラウザ（分離ヘッドレス Chrome）で Xiaomi Pad 7 横向き/縦向き・Android スマホの 3 画面幅を実操作検証して不具合を修正する
- [x] 3.3 独立 AI コード/仕様レビューとブラインド UX 評価を実施し、指摘を修正して `proposal.md` に記録する
- [x] 3.4 `breaks.json` を作成して `npm run break` を通し、`npm run verify` 合格後にアーカイブしてコミットする
