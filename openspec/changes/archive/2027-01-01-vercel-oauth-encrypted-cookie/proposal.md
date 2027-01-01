# Vercel Serverless 対応と AES-256-GCM 暗号化 Cookie セッション

## お願いの原文

> 流石にパスキー認証や二段階認証はできなさそうか
>
> やるならどっちが楽なのかな、初回と運用は
>
> 基本的にaiにお願いして開発しかしないがどっちがオススメか
>
> Ok

## 解釈

- Vercel（Hobby 無料枠）で DiffCode を配信し、GitHub 本体の OAuth Web Flow（および Device Flow）を 1 タップで利用できるようにする。
- これにより、GitHub アカウントに設定されたパスキー（指紋・顔認証）や 2 段階認証をそのまま利用してログインできる。
- ローカルの `server/index.mjs` 運用と GitHub Pages の静的配信（PAT ログイン）は壊さず維持する。
- リモートへの `git push` は人間の了承後に行う。

## 判断

- **メモリ内 `Map` セッションを廃止し、ステートレスな AES-256-GCM 暗号化 `HttpOnly` Cookie（`v1.<iv>.<tag>.<ciphertext>`）へ置換する**（不採用: Redis / Vercel KV などの外部ストア）:
  - 理由: サーバーレスのコールドスタートや複数インスタンス間でも外部 DB なしでセッションが維持でき、無料枠の管理箇所が増えないため。鍵は `SESSION_SECRET || GITHUB_CLIENT_SECRET` からドメイン分離付き SHA-256 で導出する。
- **単一 Vercel Serverless Function（`api/auth.mjs`）＋ `vercel.json` の rewrite で `/api/auth/*` を集約する**（不採用: エンドポイントごとに個別ファイル分割）:
  - 理由: Hobby 無料枠の関数数上限（12 個）のうち 1 個しか消費せず、既存の `server/oauth.mjs` ハンドラをそのまま再利用できるため。
- **`vercel.json` で `BASE_PATH=/ npm run build` を実行し、`sw.js` と `index.html` に `Cache-Control: no-cache` を設定する**:
  - 理由: Vercel はルート `/` 配信であり、SW 更新を取りこぼさないようにするため。

## 仮決め

- 【見える】Vercel 等で OAuth Web Flow が有効なとき、Welcome 画面の「GitHub OAuth でログイン」ボタン下に「GitHub 本体のパスキー・2段階認証でそのままログインできます。」の案内を表示する。変え方: `src/components/AuthPanel.tsx` を編集する。
- 【見える】セッション Cookie の有効期限は 7 日間とし、`SESSION_SECRET` 未設定時は `GITHUB_CLIENT_SECRET` から専用ドメイン分離ハッシュで鍵を導出する（独立ローテーションしたい場合は `SESSION_SECRET` を設定可能）。変え方: `server/oauth.mjs` を編集する。

## 壊してはいけないこと

- AES-256-GCM の認証タグ検証と `exp` 有効期限チェックにより、改ざん・破損・期限切れの `dc_gh_session` Cookie を必ず 401 で拒否すること。
- Vercel ランタイムが `req.body` を事前パースしてストリームを消費済みでも、Device Flow の `/api/auth/device/poll` がハングせず正しく動くこと。
- 既存の CSRF `state` 定時間比較（`initial-pr-reviewer-app`）を壊さないこと。

## 先に確かめること

- [x] Node.js 22+ の `node:crypto` AES-256-GCM でセッション Cookie を暗号化・復号でき、別ハンドラインスタンス間での復元・改ざん拒否・期限切れ拒否が機能する — 結果: 2027-01-01 に `spike/test-aes-cookie.mjs` で確認。暗号化・復号成功（Cookie 長 99 バイト）、1 バイト改ざん時の GCM 認証タグ検証失敗による例外を確認。

## 別の AI のレビュー

独立セキュリティ・仕様レビュー（`research` サブエージェント）の指摘と対応:

1. **[High] 空文字の `SESSION_SECRET=""` 時に固定既知鍵で暗号化され復号時に 401 でログイン不能になる**（`server/oauth.mjs`）→ `.trim() || clientSecret` でフォールバックし、`sealSession` に空鍵ガードを追加。空 `sessionSecret: ''` の回帰テストも追加。
2. **[Medium] `HttpOnly` Cookie であっても `/api/auth/session` が平文トークンを JSON 返却し `localStorage` に保存するため XSS 耐性は限定的・リロード復元も `localStorage` 経由** → GitHub API をブラウザから直接叩く現行設計上のトレードオフとして「確かめていないこと」に明記し、M4 の記載を正確に修正（将来 `/api/github` プロキシ化する場合はトークンをブラウザに返さない構成へ移行可能）。
3. **[Medium] 上流 GitHub が非 JSON（502/503 HTML）を返した場合の未捕捉例外、`err.message` の直接返却、`res.headersSent` 未確認**（`server/oauth.mjs`）→ `parseUpstreamJson` ヘルパーで 502 JSON 返しに変更し、`createVercelAuthHandler` の catch に `res.headersSent` ガードと汎用 500 応答を実装。
4. **[Medium] `README.md` の Device Flow 任意記載とボタン常時表示の食い違い・OAuth App 作成順序・Preview URL 制約** → Vercel 先行 Deploy 後に本番 URL を Callback URL へ登録→環境変数設定→Redeploy の順に直し、Enable Device Flow と Preview URL 制約を明記。
5. **[Low] `vercel.json` の `/index.html` ヘッダー規則・`x-forwarded-proto` 大文字小文字・`/?auth=ok` 失敗時のサイレント無視** → `vercel.json` を `/` 規則へ修正、`isSecureRequest` で `.toLowerCase()`、`src/App.tsx` で `authError` を表示するよう修正。

## 確かめていないこと

- **M4 Vercel 本番デプロイでの GitHub OAuth（パスキー / 2FA）ログイン往復**: まだ Vercel プロジェクト連携・環境変数設定・実デプロイ前のため未確認。実デプロイ時に `__route` rewrite でのクエリ引き継ぎ、`engines.node`（`>=22.20.0`）互換性、Android Chrome WebAPK での認可戻り遷移を確認する必要があり、問題があれば `vercel.json` や `api/auth.mjs` の調整が要る。
- **XSS に対するトークン保護範囲**: ブラウザから `api.github.com` へ直接アクセスする現行設計上、`/api/auth/session` が JSON でアクセストークンを返して `localStorage` に保持する。`HttpOnly` Cookie はサーバーレス間の暗号化保持には効くが、XSS からトークンを完全隔離したい場合は GitHub API もサーバー経由プロキシ化する必要がある。
- **`REQUIREMENTS.md` 変更なし**。

## Capabilities

### Modified Capabilities

- `github-auth`: Vercel Serverless 対応（ステートレス AES-256-GCM 暗号化 Cookie セッション、単一 API ルートアダプタ、事前パース済み `req.body` 対応）
