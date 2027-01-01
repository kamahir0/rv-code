## 1. 実装
- [x] `src/lib/githubApi.ts` に `updatePullRequestState` を追加
- [x] `src/components/PrOverview.tsx` と `src/App.tsx` に Close / Reopen ボタンとコミット省略表示（6 件以上で中間省略・展開）を追加し、「古い順 → 最新」注記を削除
- [x] `src/styles/tokens.css`・`src/styles/workbench.css`・`src/styles/diff.css` から iOS スタンドアロン PWA 専用ハックを撤去

## 2. 検証
- [x] `tests/app.test.tsx`・`tests/githubApi.test.ts`・`tests/prOverview.test.tsx` のテストを追加・更新
- [x] `npm run verify` を通過
