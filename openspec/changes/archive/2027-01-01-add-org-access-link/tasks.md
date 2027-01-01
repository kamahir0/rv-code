# タスク

- [x] OpenSpec 変更記録 `add-org-access-link` を作成する
- [x] `server/oauth.mjs` の `/api/auth/config` に公開用 `oauthClientId` を追加する
- [x] `src/types/github.ts` と `src/App.tsx` で `oauthClientId` を `SettingsSidebar` へ受け渡す
- [x] `src/components/SettingsSidebar.tsx` の「アカウント」欄に Organization アクセス管理リンクと補足を追加する
- [x] `tests/oauthServer.test.mjs` と `tests/app.test.tsx` に自動テストを追加し、`npm run verify` を通す
- [x] 独立レビューを実施して指摘を修正し、アーカイブ・コミット・push・Vercel 本番確認を行う
