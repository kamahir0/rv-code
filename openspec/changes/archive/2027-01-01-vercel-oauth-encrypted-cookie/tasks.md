# Tasks

## 1. 事前確認と仕様整備

- [x] 1.1 `spike/test-aes-cookie.mjs` で AES-256-GCM 暗号化・復号・改ざん拒否・期限切れ拒否を確認する

## 2. 実装

- [x] 2.1 `server/oauth.mjs` を AES-256-GCM ステートレス Cookie セッション・事前パース済み `req.body`・`createVercelAuthHandler` 対応に更新する
- [x] 2.2 `api/auth.mjs` と `vercel.json` を追加する
- [x] 2.3 `src/components/AuthPanel.tsx` と `README.md` にパスキー / 2FA 案内と Vercel 3 ステップ導入手順を追加する

## 3. テスト・レビュー・完了

- [x] 3.1 `tests/oauthServer.test.mjs` に 3 つの新規テストを追加し `npm run verify` を通す
- [x] 3.2 独立レビューを受け、`breaks.json` を作成して `npm run break`（アーカイブ済み CSRF 含む）を通し、アーカイブしてコミットする
