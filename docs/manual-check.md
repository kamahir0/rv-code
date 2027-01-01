# 人間が実物で確かめる項目

自動テストで確かめられないものだけを置く。番号は使い回さない。

## M1 Xiaomi Pad 7 実機での視認性とタッチ操作

Xiaomi Pad 7（横向き 3:2・縦向き 2:3）の Chrome でアプリを開き、ホーム画面に追加してスタンドアロン PWA として起動する。デモ PR の差分閲覧、サイドバー開閉、Viewed 切り替え、インラインコメント下書き、テーマ切り替え（Dark+ / Light+ / 任意テーマ）を試す。コンパクトなツリー行のタップ操作と、テーマ選択を開いただけでは仮想キーボードが表示されず検索欄をタップすると表示されることも確認する。
→ 文字の読みやすさ・行間・シンタックスハイライト・タップ領域・画面回転・戻るジェスチャーにストレスがなく、見切れや重なりがない。

## M2 実 GitHub OAuth App を設定したログイン往復

`GITHUB_CLIENT_ID` と `GITHUB_CLIENT_SECRET`（または Device Flow 用 `GITHUB_CLIENT_ID`）を環境変数に設定して `npm run build && npm start` で起動し、実際の GitHub アカウントでログイン → PR 一覧取得 → 差分表示 → ログアウトまで操作する。
→ OAuth 認可後に安全にセッションが確立し、プライベート/パブリック PR の閲覧とログアウトが問題なく動作する。

## M3 GitHub Pages 公開 URL からの実機 PWA インストール

リポジトリを GitHub（Public）へ push し、Settings → Pages で Source を `GitHub Actions` に切り替え、Actions タブから `Deploy PWA to GitHub Pages` を実行（初回 push で失敗した場合は Re-run）する。完了後、`https://<user>.github.io/<repo>/` を Xiaomi Pad 7 の Chrome で開き、ホーム画面に追加して起動し、作成した PAT を貼り付けて PR 一覧・差分・テーマ切替を確認する。
→ サブパス配信でアイコン・マニフェスト・Service Worker・シンタックスハイライトに 404 がなく、スタンドアロン PWA として快適に利用できる。

## M4 Vercel 本番デプロイでの GitHub OAuth（パスキー / 2FA）ログイン往復

Vercel にリポジトリを連携して一度 Deploy して本番 URL を確定させた後、GitHub OAuth App の Callback URL に `https://<your-app>.vercel.app/api/auth/github/callback` を登録し、Vercel の `GITHUB_CLIENT_ID`・`GITHUB_CLIENT_SECRET`（任意で `SESSION_SECRET`）を設定して Redeploy する。Xiaomi Pad 7 の Chrome で本番 URL を開き、「GitHub でログイン」からパスキーまたは 2 段階認証で認可・PR 閲覧・ログアウトを確認する。
→ 認可後に安全にセッションが確立・維持され、PR 閲覧とログアウトが問題なく動作する。
