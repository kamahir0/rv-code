# OAuth ログイン後の Organization アクセス管理導線

## お願いの原文

> 最初にoauthログインするときにオーガニゼーションを追加し損ねると追加する方法が無さそう？
>
> ok

## 解釈

- GitHub OAuth の仕様上、初回認可時に Organization へのアクセスを許可し損ねた場合、ログアウト→再ログインしても認可画面は再表示されない。
- 外出先のタブレットからでも後から Organization のアクセス許可を追加・見直しできるよう、Settings サイドバーの「アカウント」欄に GitHub のアプリ認可管理画面への直接リンクを追加する。

## 判断

- **`/api/auth/config` に公開情報である `oauthClientId`（未設定時は `null`）を含め、シークレットは一切含めない**:
  - 理由: `https://github.com/settings/connections/applications/<CLIENT_ID>` の直接リンクをクライアントで組み立てるため（Client ID は `/api/auth/github/login` のリダイレクト先 URL にも含まれる公開値）。
- **`oauthClientId` が未取得のときは `https://github.com/settings/applications` へフォールバックする**:
  - 理由: オフライン起動や旧設定キャッシュ時でもリンク切れにならないようにするため。
- **表示対象は `session.mode === 'oauth' || session.mode === 'device'` のみとする**:
  - 理由: PAT やデモモードでは GitHub OAuth App 認可管理画面と無関係なため。

## 仮決め

- 【見える】OAuth / Device Flow ログイン中の Settings サイドバー「アカウント」欄に「Organization アクセスを管理」外部リンクボタンと「GitHub 側で Organization の許可を追加・変更したあと、PR 一覧の更新ボタン（↻）で反映されます。」の補足を表示する。変え方: `src/components/SettingsSidebar.tsx` を編集する。

## 壊してはいけないこと

- `/api/auth/config` のレスポンスに `GITHUB_CLIENT_SECRET` や `SESSION_SECRET` などの秘密情報が絶対に漏れないこと。
- 既存の OAuth / Device Flow / PAT / デモモードの認証動作が壊れないこと。

## 先に確かめること

なし

## 別の AI のレビュー

独立レビュー（`research` サブエージェント）の指摘と対応（High 指摘なし・シークレット漏洩なし）:

1. **[Medium] `device` / `pat` / `oauthClientId: null` フォールバックのテスト・シナリオ不足** → `tests/app.test.tsx` に Device Flow（フォールバック URL）と PAT（非表示）の検証を追加し、`specs/github-auth/spec.md` にも反映。
2. **[Low] `clientId` の前後空白が trim されていない**（`server/oauth.mjs`, `src/components/SettingsSidebar.tsx`）→ サーバー側で `.trim()` し、クライアント側でも `typeof oauthClientId === 'string' ? oauthClientId.trim() : ''` で正規化。`tests/oauthServer.test.mjs` でも空白のみ `clientId: '   '` が `null` になることを検証。
3. **[Low] 補足文言に「いつ使うか」と承認制 Org の案内が不足** → `Organization の PR が表示されないときに許可を追加・変更できます。変更後、PR 一覧の更新（↻）で反映されます（承認制の Org はオーナー承認後）。` に改善。
4. **[Nit] `rel="noreferrer"` アサーション追加** → `tests/app.test.tsx` に追加。

## 確かめていないこと

- **Xiaomi Pad 7 実機 PWA から GitHub 認可設定ページへの往復遷移**: `target="_blank" rel="noreferrer"` で外部ブラウザ/タブが開き、`rv-code.vercel.app` へ戻って `↻` で Org の PR が反映される動作は実機で確認する必要がある（M4 とあわせて確認）。
- **`REQUIREMENTS.md` 変更なし**。

## Capabilities

### Modified Capabilities

- `github-auth`: `/api/auth/config` での公開 `oauthClientId` 返却と Settings からの Organization アクセス管理導線
