## ADDED Requirements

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

## MODIFIED Requirements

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
