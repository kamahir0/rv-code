## ADDED Requirements

### Requirement: OAuth ログイン後の Organization アクセス管理導線

アプリは OAuth / Device Flow ログイン中に、GitHub のアプリ認可管理画面から Organization へのアクセス許可を後から追加・変更できる導線を MUST 提供する。（要件: C5）

#### Scenario: /api/auth/config が公開用 oauthClientId のみを返し秘密情報を含まない
- **WHEN** `GET /api/auth/config` を呼び出す
- **THEN** `oauthClientId`（未設定時は `null`）を返し、`clientSecret` や `sessionSecret` は一切含めない
- **検証**: 自動 returns public oauth client id in auth config without secrets

#### Scenario: OAuth ログイン中の Settings サイドバーに Organization アクセス管理リンクを表示する
- **WHEN** OAuth セッションでログイン中に Settings サイドバーを開く
- **THEN** 「アカウント」欄に `https://github.com/settings/connections/applications/<CLIENT_ID>` への外部リンク「Organization アクセスを管理」が表示され、Device Flow 時で `oauthClientId` 未取得の場合は `https://github.com/settings/applications` へフォールバックし、PAT・デモモードでは表示されない
- **検証**: 自動 shows github organization access link in settings for oauth session
