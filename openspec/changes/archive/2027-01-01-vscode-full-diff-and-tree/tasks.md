# タスク

- [x] `marked` を導入し OpenSpec 変更記録 `vscode-full-diff-and-tree` を作成する
- [x] `src/lib/diffParser.ts` に `buildFullFileHunk` と `computeOverviewMarkers` を実装する
- [x] `src/lib/fileTree.ts` に拡張子集計・除外・圧縮階層ツリーを実装する
- [x] `src/components/OverviewRuler.tsx` と `src/components/MarkdownView.tsx` を作成する
- [x] `DiffViewer`, `FileTreeSidebar`, `PrOverview`, `InlineCommentThread`, `App`, `demoData`, CSS を統合する
- [x] 自動テストと `breaks.json` を追加し、`npm run verify` と `npm run break` を通す
- [x] 隔離ヘッドレス Chrome で全画面・Light+・スマホ幅を撮影確認する
- [x] 独立レビューを実施し、指摘 9 件の修正・再検証まで完了する（アーカイブ・コミット・push・Vercel 確認を実行）
