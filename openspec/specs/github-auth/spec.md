# github-auth Specification

## Purpose

GitHub アカウントでのログイン（OAuth Web Flow、Device Flow、Personal Access Token）および初回体験用のデモモードを安全に提供し、トークンや認証状態を適切に保護・管理する。

## Requirements

### Requirement: GitHub 認証方式の提供とトークン検証

アプリは GitHub Personal Access Token（PAT）による直接ログイン、Node サーバー経由の OAuth Web Flow および Device Flow、ならびに認証不要のデモモードを MUST 提供する。（要件: C5）

#### Scenario: 有効な PAT でログインする
- **WHEN** ユーザーが有効な GitHub PAT を入力してログインを実行する
- **THEN** Authorization Bearer ヘッダー付きでユーザー情報を取得し、認証済みセッションを保存して PR 一覧へ遷移する
- **検証**: 自動 authenticates with bearer token and loads current user

#### Scenario: 無効な PAT やレート制限時に分かりやすいエラーを返す
- **WHEN** GitHub API が 401 または 403 レート制限応答を返す
- **THEN** 認証エラーまたはリセット時刻付きのレート制限エラーとして分類し、再入力や再試行ができる
- **検証**: 自動 classifies 401 and rate limit responses clearly

#### Scenario: OAuth コールバックの CSRF state を検証する
- **WHEN** `/api/auth/github/callback` が Cookie の `state` と一致しないクエリ `state` を受け取る
- **THEN** トークン交換を行わず 400 エラーを返し、セッションを発行しない
- **検証**: 自動 rejects oauth callback when state cookie mismatches

#### Scenario: OAuth ログイン開始で安全な state Cookie と認可 URL を生成する
- **WHEN** クライアントが `/api/auth/github/login` にアクセスする
- **THEN** ランダムな `state` を HttpOnly Cookie に設定し、`github.com/login/oauth/authorize` へリダイレクトする
- **検証**: 自動 redirects to github authorize with state cookie

#### Scenario: デモモードでログインせずに PR レビュー画面を開く
- **WHEN** ユーザーが Welcome 画面の「デモ PR で試す」を選択する
- **THEN** サンプルの AI 作成 PR 3 件を読み込み、全レビュー機能を即座に利用できる
- **検証**: 自動 opens demo workspace with sample pull requests

#### Scenario: 実 GitHub OAuth App を使ったログイン往復
- **WHEN** 環境変数に実 OAuth App の認証情報を設定してサーバーを起動し、実アカウントでログインからログアウトまで行う
- **THEN** セッション確立・PR 取得・ログアウトが完了する
- **検証**: 手動 M2

### Requirement: ログアウト時の認証情報と非公開データの消去

ログアウト操作時には、保持中のトークンとキャッシュされた認証情報を MUST 確実に消去する。（要件: C5）

#### Scenario: ログアウトで保存済みセッションが削除される
- **WHEN** ログアウトを実行する
- **THEN** 保存済み認証セッションとオフライン PR キャッシュが消去され、Welcome 画面に戻る
- **検証**: 自動 clears session and cached prs on logout

### Requirement: ステートレス暗号化 Cookie によるサーバーレス OAuth セッション管理

OAuth ハンドラはメモリ内状態に依存せず、AES-256-GCM で暗号化した `HttpOnly` Cookie によって複数インスタンス間でセッションを復元でき、改ざん・期限切れ Cookie および Vercel 事前パース済みボディ・rewrite ルートを MUST 正しく処理する。（要件: C5）

#### Scenario: 暗号化 Cookie により別インスタンス間でも OAuth セッションを復元できる
- **WHEN** `handlerA` の `/api/auth/github/callback` で発行された `dc_gh_session` Cookie を、別インスタンスの `handlerB` の `/api/auth/session` へ送信する
- **THEN** `handlerB` が 200 を返し、元の GitHub アクセストークンを復元できる
- **検証**: 自動 restores oauth session across separate handler instances via encrypted cookie

#### Scenario: 改ざんまたは期限切れのセッション Cookie を 401 で拒否する
- **WHEN** 暗号文・認証タグが改ざんされた Cookie、異なる鍵の Cookie、または有効期限切れの Cookie を `/api/auth/session` へ送信する
- **THEN** 401 `{ authenticated: false }` を返し、トークンを返さない
- **検証**: 自動 rejects tampered or expired encrypted session cookie

#### Scenario: Vercel の rewrite ルートおよび事前パース済み req.body を正しく処理する
- **WHEN** `createVercelAuthHandler` に `/api/auth?__route=github/callback&code=...&state=...` や事前パース済み `req.body` を持つ `POST /api/auth?__route=device/poll` を渡す
- **THEN** 元の `/api/auth/<route>` パスとクエリを復元し、ストリームを待たずに応答を返す
- **検証**: 自動 handles vercel rewritten auth route and preparsed body

#### Scenario: Vercel 本番環境で GitHub OAuth（パスキー / 2FA）ログインを完了する
- **WHEN** Vercel にデプロイして GitHub OAuth App の環境変数を設定し、Xiaomi Pad 7 で「GitHub でログイン」から認可を完了する
- **THEN** GitHub 本体のパスキーまたは 2 段階認証でログインでき、PR 閲覧とログアウトが完了する
- **検証**: 手動 M4

### Requirement: 認証環境に応じたログイン UI の段階的開示

Welcome 画面は `/api/auth/config` が示す認証機能に応じて主操作 1 つを強調し、副次的な認証方式は段階的開示（折りたたみ）へ収め、静的環境では PAT フォームを直接表示 MUST する。（要件: C5）

#### Scenario: OAuth Web Flow 有効時は PAT と Device Flow を折りたたむ
- **WHEN** `/api/auth/config` が `oauthWebEnabled: true` かつ `deviceFlowEnabled: true` を返す
- **THEN** 主ボタン「GitHub でログイン」のみを前面に表示し、PAT 入力欄とデバイスコードボタンは「その他のログイン方法」を展開するまで非表示とする
- **検証**: 自動 collapses pat and device flow behind disclosure when oauth web is enabled

#### Scenario: OAuth 非対応の静的環境では PAT フォームを直接表示する
- **WHEN** `/api/auth/config` が `oauthWebEnabled: false` かつ `deviceFlowEnabled: false` を返す
- **THEN** 折りたたみを挟まずに PAT 入力欄と「PAT でログイン」ボタン、PAT 作成リンクを即座に表示する
- **検証**: 自動 shows pat form immediately without disclosure when oauth is disabled

#### Scenario: Device Flow のみ有効時はデバイスコードを前面に出し PAT を折りたたむ
- **WHEN** `/api/auth/config` が `oauthWebEnabled: false` かつ `deviceFlowEnabled: true` を返す
- **THEN** デバイスコードログインボタンを主操作として前面に表示し、PAT 入力欄は「その他のログイン方法」を展開するまで非表示とする
- **検証**: 自動 shows device flow upfront and collapses pat when only device flow is enabled

#### Scenario: 認証設定プローブ中は PAT フォームをフラッシュ表示しない
- **WHEN** 非 GitHub Pages ホストで `/api/auth/config` の応答を待っている
- **THEN** 読み込み中のスケルトンを表示して PAT 入力欄を出さず、応答到着後に適切なログイン UI を表示する
- **検証**: 自動 avoids flashing pat form while auth config probe is pending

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
