# 開発・セルフホスティング

通常の利用は、[公開版 RVCode](https://rv-code.vercel.app/) から開始できます。このページは開発者や独自のアプリを公開・運用したい人のためのガイドです。

本プロジェクトは [お願い駆動開発（onegai-driven-development）](https://github.com/kamahir0/onegai-driven-development) で開発しています。変更前に [要件](../REQUIREMENTS.md) と [開発の進め方](workflow.md) を確認してください。

## ローカル開発

Node.js 22.20.0 以上が必要です。

```bash
npm install
npm run dev
```

Vite の開発サーバーは既定で `http://localhost:5173` を使用します。デモモードや PAT ログインを利用できます。

本番ビルド・Node サーバーでの起動（OAuth / Device Flow プロキシ対応）は次のとおりです。

```bash
npm run build
PORT=8787 npm start
```

ブラウザで `http://localhost:8787` を開きます。ローカルのOAuth設定をする場合は、GitHub OAuth App の Authorization callback URL を `http://localhost:8787/api/auth/github/callback` に設定します。

```bash
export GITHUB_CLIENT_ID="your_oauth_app_client_id"
export GITHUB_CLIENT_SECRET="your_oauth_app_client_secret"
export GITHUB_OAUTH_CALLBACK_URL="http://localhost:8787/api/auth/github/callback"
npm start
```

`GITHUB_CLIENT_ID` のみ設定した場合は Device Flow が有効になります。未設定でも PAT ログインとデモモードは利用できます。

## Vercel に公開する

GitHub OAuth（パスキー・2段階認証を含む）を利用する構成です。

1. [Vercel](https://vercel.com/) でリポジトリを Import して Deploy し、本番 URL を確認する。
2. GitHub の Settings → Developer settings → OAuth Apps → New OAuth App でアプリを作成する。
   - Homepage URL: `https://<your-app>.vercel.app`
   - Authorization callback URL: `https://<your-app>.vercel.app/api/auth/github/callback`
   - Device Flow も使用する場合は Enable Device Flow を選択する。
3. Vercel の Settings → Environment Variables に `GITHUB_CLIENT_ID` と `GITHUB_CLIENT_SECRET` を設定する。セッション暗号化には任意の `SESSION_SECRET` を設定できる。未設定時はクライアントシークレットから鍵を導出する。
4. Redeploy し、本番 URL から OAuth ログイン・PR 閲覧・ログアウトを確認する。

Preview URL では GitHub 側に登録したコールバック URL と一致しない場合があります。

## GitHub Pages に公開する

静的サイトとして公開する場合は PAT ログインとデモモードを使用できます。

1. Public リポジトリとして GitHub に push する。
2. Settings → Pages → Source で GitHub Actions を選ぶ。
3. Actions タブの Deploy PWA to GitHub Pages を実行する。初回失敗時は Re-run する。
4. 公開 URL をブラウザで開き、必要に応じてホーム画面に追加する。
5. ログイン画面のリンクから GitHub PAT を作成してログインする。

現在の静的公開版は [GitHub Pages](https://kamahir0.github.io/rv-code/) です。

## 独自サーバーをスマートフォンやタブレットから利用する

開発端末と別の端末からアクセスする場合は、ネットワーク経由で到達可能な URL を使用してください。PWA のインストールと Service Worker には HTTPS などの安全なコンテキストが必要です。独自サーバーを HTTPS で公開し、各端末で README のホーム画面追加手順に従ってください。ローカル開発時の localhost は例外として使用できます。

## 検証・メンテナンス

```bash
npm run check       # 要件・仕様・変更記録・テスト対応の検査
npm run verify      # workflow test / typecheck / vitest / build
npm run break       # 回帰テストが指定した故障を検出できるか確認
npm run themes:sync # microsoft/vscode から標準テーマを再取得
```

- [画面設計とアクセシビリティ](../DESIGN.md)
- [実機確認項目](manual-check.md)
- [仕様と変更記録](../openspec/)
