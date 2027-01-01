## 1. 実装
- [x] `src/lib/githubApi.ts` に `setPullRequestDraftState`（`markPullRequestReadyForReview` / `convertPullRequestToDraft`）を追加
- [x] `src/lib/prStack.ts` に `resolvePrStack` / `computeStackPositions` を実装
- [x] `src/components/PrOverview.tsx`・`src/components/PrListSidebar.tsx`・`src/App.tsx`・`src/styles/workbench.css` に Draft 切替 UI・Stack Map・`Stack 1/2` バッジ・`Shift+J`/`Shift+K` ナビゲーションを追加
- [x] `src/lib/demoData.ts` に `#142` へスタックする Draft デモ PR `#143` を追加

## 2. 検証
- [x] `tests/prStack.test.ts`・`tests/githubApi.test.ts`・`tests/app.test.tsx` を追加・更新
- [x] `npm run verify` を通過
